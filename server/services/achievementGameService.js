/**
 * Achievement Game Service
 * Hooks into game events (kills, deaths, travel, item pickup, crafting),
 * increments per-character progress, and awards rewards when an achievement completes.
 *
 * All state is DB-backed via character_achievements. An in-memory cache reduces
 * per-event DB reads after the first load for each character.
 *
 * requirements_json format: { type, target_name, count }
 * rewards_json format:      { xp, copper, sp }
 */

const db = require('../database');

// ── Cache ─────────────────────────────────────────────────────────────────────
// achievementCache: array of achievement rows loaded from DB, refreshed periodically.
let _cache = null;
let _cacheLoadedAt = 0;
const CACHE_TTL_MS = 60_000; // reload achievement definitions every 60 s

async function _loadAchievements() {
  const now = Date.now();
  if (_cache && now - _cacheLoadedAt < CACHE_TTL_MS) return _cache;
  const rows = await db.query(
    'SELECT id, name, description, requirements_json, rewards_json FROM achievements',
    []
  );
  _cache = rows.map(r => ({
    id: r.id,
    name: r.name,
    description: r.description,
    req: typeof r.requirements_json === 'string' ? JSON.parse(r.requirements_json || '{}') : (r.requirements_json || {}),
    rew: typeof r.rewards_json === 'string' ? JSON.parse(r.rewards_json || '{}') : (r.rewards_json || {})
  }));
  _cacheLoadedAt = now;
  return _cache;
}

/** Force a cache refresh (call after admin creates/updates/deletes an achievement). */
function invalidateCache() { _cache = null; }

// ── Per-character state (reduces DB reads within a session) ────────────────────
// charStateCache: charId → Map<achievementId, { count, unlocked }>
const _charState = new Map();

async function _loadCharState(charId) {
  if (_charState.has(charId)) return _charState.get(charId);
  const rows = await db.query(
    'SELECT achievement_id, progress_json, unlocked_at FROM character_achievements WHERE character_id = ?',
    [charId]
  );
  const m = new Map();
  for (const r of rows) {
    const progress = typeof r.progress_json === 'string'
      ? JSON.parse(r.progress_json || '{}')
      : (r.progress_json || {});
    m.set(r.achievement_id, { count: progress.count || 0, unlocked: !!r.unlocked_at });
  }
  _charState.set(charId, m);
  return m;
}

function _invalidateCharState(charId) { _charState.delete(charId); }

// ── Core event handler ─────────────────────────────────────────────────────────

/**
 * Process a game event and update achievement progress for the character.
 * @param {number} charId
 * @param {'kill'|'death'|'travel'|'gather'|'craft'} eventType
 * @param {{ targetName?: string, count?: number }} eventData
 * @param {WebSocket|null} ws - open WebSocket to send notifications on
 */
async function handleEvent(charId, eventType, eventData, ws) {
  if (!charId) return;
  try {
    const achievements = await _loadAchievements();
    const state = await _loadCharState(charId);

    const candidates = achievements.filter(a => {
      const r = a.req;
      if (r.type !== eventType) return false;
      if (r.target_name && eventData.targetName) {
        return r.target_name.toLowerCase() === eventData.targetName.toLowerCase();
      }
      return true; // travel / death have no target
    });

    for (const a of candidates) {
      const s = state.get(a.id) || { count: 0, unlocked: false };
      if (s.unlocked) continue;

      const increment = eventData.count || 1;
      const newCount = s.count + increment;
      const required = parseInt(a.req.count) || 1;
      const nowUnlocked = newCount >= required;

      // Upsert into DB
      await db.query(
        `INSERT INTO character_achievements (character_id, achievement_id, progress_json, unlocked_at)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           progress_json = VALUES(progress_json),
           unlocked_at   = COALESCE(unlocked_at, VALUES(unlocked_at))`,
        [
          charId,
          a.id,
          JSON.stringify({ count: newCount }),
          nowUnlocked ? new Date() : null
        ]
      );

      // Update in-memory state
      state.set(a.id, { count: newCount, unlocked: nowUnlocked });

      if (ws) {
        ws.send(JSON.stringify({
          type: 'achievement_progress',
          achievementId: a.id,
          current: newCount,
          required
        }));
      }

      if (nowUnlocked) {
        await _awardRewards(charId, a);
        if (ws) {
          ws.send(JSON.stringify({
            type: 'achievement_unlocked',
            achievementName: a.name,
            achievementId: a.id,
            description: a.description
          }));
        }
      }
    }
  } catch (e) {
    console.error('[achievement] handleEvent error:', e.message);
  }
}

async function _awardRewards(charId, achievement) {
  const rew = achievement.rew || {};
  const xp     = parseInt(rew.xp)     || 0;
  const copper  = parseInt(rew.copper) || 0;
  const sp      = parseInt(rew.sp)     || 0;

  try {
    if (xp > 0) {
      await db.query('UPDATE characters SET exp = exp + ? WHERE id = ?', [xp, charId]);
    }
    if (copper > 0) {
      const bankService = require('./bankService');
      await bankService.addCopperToWallet(charId, copper);
    }
    if (sp > 0) {
      await db.query('UPDATE characters SET stat_points = stat_points + ? WHERE id = ?', [sp, charId]);
    }
  } catch (e) {
    console.error('[achievement] _awardRewards error:', e.message);
  }
}

// ── Convenience wrappers ───────────────────────────────────────────────────────

function onKill(charId, mobName, ws) {
  return handleEvent(charId, 'kill', { targetName: mobName }, ws);
}

function onDeath(charId, ws) {
  return handleEvent(charId, 'death', {}, ws);
}

function onTravel(charId, ws) {
  return handleEvent(charId, 'travel', { count: 1 }, ws);
}

function onGather(charId, itemName, ws) {
  return handleEvent(charId, 'gather', { targetName: itemName }, ws);
}

function onCraft(charId, itemName, ws) {
  return handleEvent(charId, 'craft', { targetName: itemName }, ws);
}

/**
 * Get all achievement progress for a character (for a player-facing view).
 * Returns { achievements: [{ id, name, description, req, current, required, unlocked, unlocked_at }] }
 */
async function getCharacterAchievements(charId) {
  const rows = await db.query(
    `SELECT a.id, a.name, a.description, a.requirements_json, a.rewards_json,
            ca.progress_json, ca.unlocked_at
     FROM achievements a
     LEFT JOIN character_achievements ca ON ca.achievement_id = a.id AND ca.character_id = ?
     ORDER BY a.name ASC`,
    [charId]
  );

  return rows.map(r => {
    const req      = typeof r.requirements_json === 'string' ? JSON.parse(r.requirements_json || '{}') : (r.requirements_json || {});
    const progress = typeof r.progress_json === 'string' ? JSON.parse(r.progress_json || '{}') : (r.progress_json || {});
    const rew      = typeof r.rewards_json === 'string' ? JSON.parse(r.rewards_json || '{}') : (r.rewards_json || {});
    return {
      id:          r.id,
      name:        r.name,
      description: r.description,
      type:        req.type || 'kill',
      target_name: req.target_name || null,
      required:    parseInt(req.count) || 1,
      current:     progress.count || 0,
      unlocked:    !!r.unlocked_at,
      unlocked_at: r.unlocked_at || null,
      rewards:     rew
    };
  });
}

module.exports = {
  invalidateCache,
  invalidateCharState: _invalidateCharState,
  handleEvent,
  onKill,
  onDeath,
  onTravel,
  onGather,
  onCraft,
  getCharacterAchievements
};
