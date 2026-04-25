'use strict';

/**
 * Admin Spawner Service
 *
 * Each spawner references a mob template (mob_id) for stats/loot/appearance and
 * maintains its own spawn location + movement config. When a spawner is created,
 * a new row is cloned into the mobs table (the "instance") so the existing
 * mob movement service picks it up without any changes.
 *
 * DB note: db.query() returns rows directly (not [rows, fields]).
 */

const db = require('../database');

// ── Helpers ──────────────────────────────────────────────────────────────────

function safeJson(val) {
  if (val == null) return null;
  if (typeof val === 'string') { try { JSON.parse(val); return val; } catch (e) { return null; } }
  return JSON.stringify(val);
}

/**
 * Clone a mob template into a new mobs row with spawner-specific config.
 * Returns the new mob row's id.
 */
async function _createInstance(template, spawner, spawnerId) {
  const result = await db.query(
    `INSERT INTO mobs
       (name, display_name, description, mob_type, level, max_health, behavior,
        stats_json, loot_json, image_filename,
        location_id, home_location_id, current_location_id,
        wander_w, wander_h, move_delay_ms, respawn_delay_ms, spawner_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      spawner.label,
      template.name,        // display_name = template's real name
      template.description || '',
      template.mob_type    || 'monster',
      template.level       || 1,
      template.max_health  || 100,
      template.behavior    || 'aggressive',
      safeJson(template.stats_json),
      safeJson(template.loot_json),
      template.image_filename || null,
      spawner.location_id,
      spawner.location_id,
      spawner.location_id,
      spawner.wander_w      || 0,
      spawner.wander_h      || 0,
      spawner.move_delay_ms || 2500,
      template.respawn_delay_ms > 0 ? template.respawn_delay_ms : 30_000,  // min 30s respawn for spawner instances
      spawnerId,
    ]
  );
  return result.insertId;
}

// ── Public API ────────────────────────────────────────────────────────────────

async function listSpawners() {
  return await db.query(
    `SELECT s.id, s.label, s.mob_id, s.map_id, s.location_id,
            s.wander_w, s.wander_h, s.move_delay_ms,
            s.is_active, s.instance_mob_id, s.created_at,
            m.name   AS mob_name,  m.mob_type, m.level AS mob_level,
            l.title  AS location_name, l.x_coord, l.y_coord,
            mp.name  AS map_name
     FROM mob_spawners s
     JOIN mobs      m  ON m.id  = s.mob_id
     JOIN locations l  ON l.id  = s.location_id
     JOIN maps      mp ON mp.id = s.map_id
     ORDER BY mp.name, l.y_coord, l.x_coord, s.label`
  );
}

async function getSpawner(id) {
  return await db.queryOne(
    `SELECT s.*, m.name AS mob_name, l.title AS location_name,
            l.x_coord, l.y_coord, mp.name AS map_name
     FROM mob_spawners s
     JOIN mobs      m  ON m.id  = s.mob_id
     JOIN locations l  ON l.id  = s.location_id
     JOIN maps      mp ON mp.id = s.map_id
     WHERE s.id = ?`,
    [id]
  );
}

async function createSpawner(data) {
  const label      = (data.label || '').trim();
  const mobId      = parseInt(data.mob_id);
  const mapId      = parseInt(data.map_id);
  const locationId = parseInt(data.location_id);

  if (!label)      return { success: false, error: 'label_required' };
  if (!mobId)      return { success: false, error: 'mob_required' };
  if (!locationId) return { success: false, error: 'location_required' };

  // Validate mob template exists
  const template = await db.queryOne('SELECT * FROM mobs WHERE id = ?', [mobId]);
  if (!template) return { success: false, error: 'mob_not_found' };

  // Validate location
  const loc = await db.queryOne('SELECT id FROM locations WHERE id = ?', [locationId]);
  if (!loc) return { success: false, error: 'location_not_found' };

  // Auto-generate a unique label — instance name must be unique across ALL mobs
  // (mobs.name has a UNIQUE constraint, including template mobs)
  let uniqueLabel = label;
  const baseTaken = await db.queryOne('SELECT id FROM mobs WHERE name = ?', [label]);
  if (baseTaken) {
    // Strip any existing #N suffix so re-runs stay clean (e.g. "Wolf #1" → base "Wolf")
    const baseLabel = label.replace(/ #\d+$/, '');
    let n = 2;
    while (n <= 999) {
      const candidate = `${baseLabel} #${n}`;
      const conflict = await db.queryOne('SELECT id FROM mobs WHERE name = ?', [candidate]);
      if (!conflict) { uniqueLabel = candidate; break; }
      n++;
    }
  }

  const spawnerData = {
    label: uniqueLabel,
    location_id:   locationId,
    wander_w:      parseInt(data.wander_w)      || 0,
    wander_h:      parseInt(data.wander_h)      || 0,
    move_delay_ms: parseInt(data.move_delay_ms) || 2500,
  };

  // Insert spawner row first
  const spawnerResult = await db.query(
    `INSERT INTO mob_spawners (label, mob_id, map_id, location_id, wander_w, wander_h, move_delay_ms, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [uniqueLabel, mobId, mapId, locationId,
     spawnerData.wander_w, spawnerData.wander_h, spawnerData.move_delay_ms]
  );
  const spawnerId = spawnerResult.insertId;

  // Create mob instance (respawn_delay_ms comes from the template mob)
  const instanceId = await _createInstance(template, spawnerData, spawnerId);

  // Link instance back to spawner
  await db.query('UPDATE mob_spawners SET instance_mob_id = ? WHERE id = ?', [instanceId, spawnerId]);

  const spawner = await getSpawner(spawnerId);
  return { success: true, spawner };
}

async function updateSpawner(id, data) {
  const existing = await db.queryOne('SELECT * FROM mob_spawners WHERE id = ?', [id]);
  if (!existing) return { success: false, error: 'spawner_not_found' };

  const label      = data.label       !== undefined ? data.label.trim()           : existing.label;
  const locationId = data.location_id !== undefined ? parseInt(data.location_id) : existing.location_id;
  const mapId      = data.map_id      !== undefined ? parseInt(data.map_id)      : existing.map_id;
  const wanderW    = data.wander_w    !== undefined ? parseInt(data.wander_w) || 0 : existing.wander_w;
  const wanderH    = data.wander_h    !== undefined ? parseInt(data.wander_h) || 0 : existing.wander_h;
  const moveDelay  = data.move_delay_ms !== undefined ? parseInt(data.move_delay_ms) || 2500 : existing.move_delay_ms;
  const isActive   = data.is_active   !== undefined ? (data.is_active ? 1 : 0) : existing.is_active;

  if (!label) return { success: false, error: 'label_required' };

  // If label changed, check new name isn't taken in mobs by another mob
  if (label !== existing.label) {
    const conflict = await db.queryOne(
      'SELECT id FROM mobs WHERE name = ? AND id != ?',
      [label, existing.instance_mob_id || 0]
    );
    if (conflict) return { success: false, error: 'label_taken', message: `A mob named "${label}" already exists.` };
  }

  // Update spawner row
  await db.query(
    `UPDATE mob_spawners
     SET label=?, map_id=?, location_id=?, wander_w=?, wander_h=?, move_delay_ms=?, is_active=?
     WHERE id=?`,
    [label, mapId, locationId, wanderW, wanderH, moveDelay, isActive, id]
  );

  // Update the managed mob instance row
  if (existing.instance_mob_id) {
    const template = await db.queryOne('SELECT respawn_delay_ms FROM mobs WHERE id = ?', [existing.mob_id]);
    const respawnMs = template && template.respawn_delay_ms > 0 ? template.respawn_delay_ms : 30_000;
    // When deactivating, pull mob out of the world; when activating, restore to home
    const newCurrentLocId = isActive ? locationId : null;
    await db.query(
      `UPDATE mobs
       SET name=?, location_id=?, home_location_id=?, current_location_id=?,
           wander_w=?, wander_h=?, move_delay_ms=?, respawn_delay_ms=?
       WHERE id=?`,
      [label, locationId, locationId, newCurrentLocId, wanderW, wanderH, moveDelay, respawnMs, existing.instance_mob_id]
    );
  }

  const updated = await getSpawner(id);
  return { success: true, spawner: updated, wasActive: !!existing.is_active, isActive: !!isActive };
}

async function deleteSpawner(id) {
  const spawner = await db.queryOne('SELECT * FROM mob_spawners WHERE id = ?', [id]);
  if (!spawner) return { success: false, error: 'spawner_not_found' };

  // Delete the managed mob instance first (FK constraint)
  if (spawner.instance_mob_id) {
    await db.query('DELETE FROM mobs WHERE id = ?', [spawner.instance_mob_id]);
  }

  await db.query('DELETE FROM mob_spawners WHERE id = ?', [id]);
  return { success: true };
}

/**
 * Called on server startup — recreates any missing mob instances for active spawners.
 * Handles cases where the DB was restored or instance rows were deleted externally.
 */
async function ensureInstances() {
  const spawners = await db.query('SELECT * FROM mob_spawners WHERE is_active = 1');
  for (const s of spawners) {
    try {
      // Check if instance still exists and has a valid respawn delay
      if (s.instance_mob_id) {
        const inst = await db.queryOne('SELECT id, respawn_delay_ms FROM mobs WHERE id = ?', [s.instance_mob_id]);
        if (inst) {
          // Fix respawn_delay_ms if it's 0 (template default — spawner instances always respawn)
          if (!inst.respawn_delay_ms || inst.respawn_delay_ms <= 0) {
            const tmpl = await db.queryOne('SELECT respawn_delay_ms FROM mobs WHERE id = ?', [s.mob_id]);
            const fixedDelay = tmpl && tmpl.respawn_delay_ms > 0 ? tmpl.respawn_delay_ms : 30_000;
            await db.query('UPDATE mobs SET respawn_delay_ms = ? WHERE id = ?', [fixedDelay, inst.id]);
            console.log(`[Spawners] Fixed respawn_delay_ms=${fixedDelay} for instance mob ${inst.id} (spawner ${s.id})`);
          }
          continue; // OK
        }
      }
      // Instance missing — recreate it
      const template = await db.queryOne('SELECT * FROM mobs WHERE id = ?', [s.mob_id]);
      if (!template) {
        console.warn(`[Spawners] Spawner ${s.id} "${s.label}": template mob ${s.mob_id} not found, skipping`);
        continue;
      }

      // Find a unique name for the instance (template mob occupies same name)
      let instanceLabel = s.label;
      const nameTaken = await db.queryOne('SELECT id FROM mobs WHERE name = ?', [s.label]);
      if (nameTaken) {
        const baseLabel = s.label.replace(/ #\d+$/, '');
        let n = 2;
        while (n <= 999) {
          const candidate = `${baseLabel} #${n}`;
          const conflict = await db.queryOne('SELECT id FROM mobs WHERE name = ?', [candidate]);
          if (!conflict) { instanceLabel = candidate; break; }
          n++;
        }
        await db.query('UPDATE mob_spawners SET label = ? WHERE id = ?', [instanceLabel, s.id]);
      }

      const instanceId = await _createInstance(template, { ...s, label: instanceLabel }, s.id);
      await db.query('UPDATE mob_spawners SET instance_mob_id = ? WHERE id = ?', [instanceId, s.id]);
      console.log(`[Spawners] Recreated instance mob ${instanceId} for spawner ${s.id} "${instanceLabel}"`);
    } catch (err) {
      console.error(`[Spawners] Failed to ensure instance for spawner ${s.id} "${s.label}":`, err.message);
    }
  }
}

module.exports = { listSpawners, getSpawner, createSpawner, updateSpawner, deleteSpawner, ensureInstances };
