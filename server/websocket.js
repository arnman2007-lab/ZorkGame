/**
 * WebSocket Server Module
 * Handles real-time connections for the Zork MMORPG
 */

const WebSocket = require('ws');
const db = require('./database');
const { verifyToken } = require('./utils/jwtHelper');
const wsAdmin = require('./wsAdmin');
const courierService = require('./services/courierService');
const mobMovement = require('./services/mobMovementService');
const npcMovement = require('./services/npcMovementService');
const adminNpcService = require('./services/adminNpcService');
const mobCombat = require('./services/mobCombatService');
const itemUseService = require('./services/itemUseService');
const serverSettings = require('./services/serverSettingsService');
const timeOfDay = require('./services/timeOfDayService');
const lootCrateService = require('./services/lootCrateService');
const imageLib = require('./services/imageLibraryService');
const spawnerMgmt = require('./services/adminSpawnerService');
const statAlloc = require('./services/statPointAllocationService');
const characterStatService = require('./services/characterStatService');
const adminAlertService = require('./services/adminAlertService');
const contactCategoryService = require('./services/contactCategoryService');
const itemHistoryService = require('./services/itemHistoryService');
const supportTicketService = require('./services/supportTicketService');
const adminEvents = require('./adminEvents');
const achievementGame = require('./services/achievementGameService');
const bankService = require('./services/bankService');

/**
 * Create and configure a WebSocket server
 * @param {http.Server} server - HTTP server to attach WebSocket to
 * @param {object} options - Configuration options
 * @param {boolean} options.silent - Disable console logging (useful for tests)
 * @returns {WebSocket.Server} - Configured WebSocket server instance
 */
function createWebSocketServer(server, options = {}) {
  const { silent = false } = options;
  const log = silent ? () => {} : console.log.bind(console);

  const wss = new WebSocket.Server({ server });

  // Track connected clients
  const clients = new Map();

  // Batch broadcast queue: array of { message, excludeClientId }
  const broadcastQueue = [];
  let flushScheduled = false;

  /**
   * Flush the broadcast queue: send all queued messages to each client in one pass
   */
  function flushBroadcastQueue() {
    flushScheduled = false;
    if (broadcastQueue.length === 0) return;

    const queued = broadcastQueue.splice(0);

    clients.forEach((client, clientId) => {
      if (client.ws.readyState !== WebSocket.OPEN) return;

      // Collect messages intended for this client
      const messages = queued
        .filter(item => item.excludeClientId !== clientId)
        .map(item => item.message);

      if (messages.length === 0) return;

      if (messages.length === 1) {
        client.ws.send(JSON.stringify(messages[0]));
      } else {
        client.ws.send(JSON.stringify({ type: 'batch', messages }));
      }
    });
  }

  wss.on('connection', (ws, req) => {
    const clientId = generateClientId();
    clients.set(clientId, {
      ws,
      connectedAt: new Date(),
      ip: req.socket.remoteAddress
    });

    log(`WebSocket client connected: ${clientId}`);

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'connected',
      clientId: clientId,
      message: 'Connected to Zork MMORPG server'
    }));

    // Handle incoming messages
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        handleMessage(ws, clientId, message, wss, clients);
      } catch (err) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Invalid message format'
        }));
      }
    });

    // Handle client disconnect
    ws.on('close', () => {
      log(`WebSocket client disconnected: ${clientId}`);
      const leaving = clients.get(clientId);
      clients.delete(clientId);
      if (leaving && leaving.characterId) {
        wsAdmin.unregisterCharacter(leaving.characterId);
        // Clear any active mob combat so the character isn't stuck on reconnect
        if (mobCombat.isInCombat(leaving.characterId)) {
          const c = mobCombat.getMobCombat(leaving.characterId);
          if (c) mobCombat.savePlayerHealth(leaving.characterId, c.playerHp).catch(() => {});
          mobCombat.endCombat(leaving.characterId);
        }
      }
      if (leaving && leaving.locationId && leaving.characterName) {
        broadcastToLocation(leaving.locationId,
          { type: 'chat', data: { type: 'system', text: leaving.characterName + ' has disconnected.' } },
          clients, null);
        const remaining = getPlayersAtLocation(leaving.locationId, clients);
        broadcastToLocation(leaving.locationId, { type: 'players_update', players: remaining }, clients, null);
      }
    });

    // Handle errors
    ws.on('error', (err) => {
      if (!silent) {
        console.error(`WebSocket error for client ${clientId}:`, err.message);
      }
      const leaving = clients.get(clientId);
      clients.delete(clientId);
      if (leaving && leaving.characterId && mobCombat.isInCombat(leaving.characterId)) {
        mobCombat.endCombat(leaving.characterId);
      }
      if (leaving && leaving.locationId && leaving.characterName) {
        broadcastToLocation(leaving.locationId,
          { type: 'chat', data: { type: 'system', text: leaving.characterName + ' has disconnected.' } },
          clients, null);
        const remaining = getPlayersAtLocation(leaving.locationId, clients);
        broadcastToLocation(leaving.locationId, { type: 'players_update', players: remaining }, clients, null);
      }
    });
  });

  // Attach utility methods to the server instance
  wss.getClients = () => clients;
  wss.getClientCount = () => clients.size;

  /**
   * Broadcast message to all connected clients (immediate, unbatched)
   * @param {object} message - Message to broadcast
   * @param {string|null} excludeClientId - Optional client ID to exclude from broadcast
   */
  wss.broadcast = (message, excludeClientId = null) => {
    const messageStr = JSON.stringify(message);
    clients.forEach((client, id) => {
      if (id !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageStr);
      }
    });
  };

  /**
   * Queue a broadcast message for batched delivery on the next event loop tick.
   * Multiple calls within the same tick are coalesced into a single batch send.
   * @param {object} message - Message to broadcast
   * @param {string|null} excludeClientId - Optional client ID to exclude
   */
  wss.queueBroadcast = (message, excludeClientId = null) => {
    broadcastQueue.push({ message, excludeClientId });
    if (!flushScheduled) {
      flushScheduled = true;
      setImmediate(flushBroadcastQueue);
    }
  };

  // Expose flush function for testing
  wss._flushBroadcastQueue = flushBroadcastQueue;

  /**
   * Send message to a specific client
   * @param {string} clientId - Target client ID
   * @param {object} message - Message to send
   * @returns {boolean} - True if message was sent successfully
   */
  wss.sendToClient = (clientId, message) => {
    const client = clients.get(clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(message));
      return true;
    }
    return false;
  };

  // scheduleMobRespawn is defined below createWebSocketServer (needs clients passed in)

  // ── Courier text events → broadcast to room ─────────────────────────────
  courierService.on('room_text', ({ locationId, text }) => {
    broadcastToLocation(locationId, {
      type: 'output',
      data: { text: `<span class="text-amber-300 italic">${text}</span>` }
    }, clients, null);
  });

  // ── Mob movement events → notify players in affected rooms ───────────────
  mobMovement.on(mobMovement.EVENTS.MOB_MOVED, async ({ mobId, fromLocationId, toLocationId, mapId }) => {
    // If the mob moved into a location where players are present, pause it
    if (toLocationId) {
      const playersAtDest = [...clients.values()].filter(c => c.locationId === toLocationId);
      if (playersAtDest.length > 0) {
        mobMovement.pauseMob(mobId);
      }
    }

    const getLocData = async (locId) => {
      if (!locId) return null;
      const [mobs, loc] = await Promise.all([
        db.query('SELECT id, COALESCE(display_name, name) AS name, mob_type, level, max_health, behavior, description, image_filename FROM mobs WHERE current_location_id = ?', [locId]),
        db.queryOne('SELECT x_coord, y_coord FROM locations WHERE id = ?', [locId])
      ]);
      const mobList = (mobs || []).map(m => ({ ...m, image_url: m.image_filename ? `/img/mobs/${m.image_filename}` : null }));
      return { locationId: locId, x: loc ? loc.x_coord : null, y: loc ? loc.y_coord : null, mobs: mobList };
    };
    const [fromData, toData] = await Promise.all([getLocData(fromLocationId), getLocData(toLocationId)]);
    const msg = { type: 'mob_moved', from: fromData, to: toData };
    if (!toLocationId || !fromLocationId) {
      // Mob appearing or disappearing (spawn, respawn, activate, deactivate, delete) —
      // broadcast to all players on the map so minimap updates regardless of distance
      const str = JSON.stringify(msg);
      clients.forEach((c) => {
        if (c.mapId === mapId && c.ws.readyState === WebSocket.OPEN) c.ws.send(str);
      });
    } else {
      // Normal movement — only notify players within minimap range
      broadcastNearby(mapId, [fromData, toData], msg, clients, null);
    }
  });

  // ── NPC movement events → notify players in affected rooms ──────────────
  npcMovement.on(npcMovement.EVENTS.NPC_MOVED, async ({ npcId, fromLocationId, toLocationId, mapId }) => {
    // If the NPC moved into a location where players are present, pause it (30s grace)
    if (toLocationId) {
      const playersAtDest = [...clients.values()].filter(c => c.locationId === toLocationId);
      if (playersAtDest.length > 0) {
        npcMovement.pauseNpc(npcId);
      }
    }

    // Build NPC list for each affected location and push updates to players there
    const getLocNpcs = async (locId) => {
      if (!locId) return { locationId: locId, npcs: [] };
      const npcs = await db.query(
        'SELECT id, name, npc_type, description, dialogue_json FROM npcs WHERE COALESCE(current_location_id, location_id) = ?',
        [locId]
      );
      return { locationId: locId, npcs: npcs || [] };
    };

    const [fromData, toData] = await Promise.all([getLocNpcs(fromLocationId), getLocNpcs(toLocationId)]);

    // Send npc_moved to any player in either affected location so their NPC list updates
    clients.forEach(client => {
      if (!client.ws || client.ws.readyState !== 1) return;
      if (client.locationId === fromLocationId) {
        client.ws.send(JSON.stringify({ type: 'npc_moved', locationId: fromLocationId, npcs: fromData.npcs }));
      } else if (client.locationId === toLocationId) {
        client.ws.send(JSON.stringify({ type: 'npc_moved', locationId: toLocationId, npcs: toData.npcs }));
      }
    });
  });

  // When admin saves NPC changes, reload it in the movement service
  adminNpcService.on(adminNpcService.EVENTS.NPC_UPDATED, ({ id }) => {
    npcMovement.reloadNpc(id).catch(err => console.error('[NpcMovement] reloadNpc error:', err));
  });
  adminNpcService.on(adminNpcService.EVENTS.NPC_DELETED, ({ id }) => {
    npcMovement.removeNpc(id);
  });

  // Ensure spawner mob instances exist before starting movement
  spawnerMgmt.ensureInstances().catch(err => console.error('[Spawners] ensureInstances error:', err));

  // Start mob and NPC movement tickers
  mobMovement.start().catch(err => console.error('[MobMovement] start error:', err));
  npcMovement.start().catch(err => console.error('[NpcMovement] start error:', err));

  // ── Server settings changes → push game_settings to all connected clients ──
  serverSettings.emitter.on('changed', (settings) => {
    const msg = JSON.stringify({ type: 'game_settings', data: _buildGameSettings(settings) });
    clients.forEach((c) => { if (c.ws.readyState === WebSocket.OPEN) c.ws.send(msg); });
  });

  // ── Clean up old item history records on startup ──────────────────────────
  serverSettings.getAll().then(s => {
    const days = parseInt(s.item_history_retention_days || '30') || 30;
    itemHistoryService.cleanup(days).then(n => {
      if (n > 0) console.log(`[ItemHistory] Cleaned up ${n} record(s) older than ${days} days.`);
    });
  }).catch(() => {});

  // ── Clean up any loot crates that expired while server was down ────────────
  lootCrateService.deleteExpiredCrates().then(expired => {
    if (expired.length > 0) {
      console.log(`[LootCrates] Cleaned up ${expired.length} expired crate(s) on startup.`);
      expired.forEach(({ id, location_id }) => {
        broadcastToLocation(location_id, { type: 'loot_crate_removed', data: { crateId: id, locationId: location_id } }, clients, null);
      });
    }
  }).catch(e => console.error('[LootCrates] startup cleanup error:', e.message));

  // Periodic sweep every minute for any crates that slip through
  setInterval(async () => {
    try {
      const expired = await lootCrateService.deleteExpiredCrates();
      expired.forEach(({ id, location_id }) => {
        broadcastToLocation(location_id, { type: 'loot_crate_removed', data: { crateId: id, locationId: location_id } }, clients, null);
      });
    } catch (e) { /* non-critical */ }
  }, 60 * 1000);

  // ── Game clock ─────────────────────────────────────────────────────────────
  // Broadcast time to all clients every game hour and on period changes.
  function _broadcastTime() {
    const t = timeOfDay.getCurrentTime();
    const msg = JSON.stringify({ type: 'time_update', data: t });
    clients.forEach(c => { if (c.ws.readyState === WebSocket.OPEN) c.ws.send(msg); });
  }
  timeOfDay.on(timeOfDay.TIME_EVENTS.TICK, _broadcastTime);

  // Load time config + persisted game time from server_settings then start the clock
  serverSettings.getAll().then(s => {
    const secsPerHour = parseFloat(s.time_real_seconds_per_game_hour || '60');
    const startHour   = parseInt(s.time_start_hour || '8', 10);
    timeOfDay.setConfig({ realSecondsPerGameHour: secsPerHour, startHour });
    // Restore persisted day/hour/minute so restarts don't reset the calendar
    const day    = parseInt(s.time_current_day    || '1', 10);
    const hour   = parseInt(s.time_current_hour   || String(startHour), 10);
    const minute = parseInt(s.time_current_minute || '0', 10);
    timeOfDay.setTime(hour, minute, day);
    timeOfDay.start();
  }).catch(() => timeOfDay.start());

  // Save current game time to DB on every tick so restarts resume from the right point
  timeOfDay.on(timeOfDay.TIME_EVENTS.TICK, (t) => {
    serverSettings.setMany({
      time_current_day:    String(t.day),
      time_current_hour:   String(t.hour),
      time_current_minute: String(t.minute)
    }).catch(() => {});
  });

  // ── Passive health regeneration ────────────────────────────────────────────
  // Self-rescheduling so interval can be changed live via admin settings.
  let _regenTimeoutId = null;
  async function _regenTick() {
    const s = await serverSettings.getAll().catch(() => ({}));
    const intervalMs = Math.max(5000, parseFloat(s.hp_regen_interval_seconds || '30') * 1000);
    const baseAmt    = Math.max(1, parseInt(s.hp_regen_base_amount || '1', 10));

    for (const [, client] of clients) {
      if (!client.characterId || !client.ws || client.ws.readyState !== WebSocket.OPEN) continue;
      if (mobCombat.isInCombat(client.characterId)) continue;
      try {
        const char = await db.queryOne(
          'SELECT health, max_health, constitution FROM characters WHERE id = ?',
          [client.characterId]
        );
        if (!char || char.health >= char.max_health) continue;
        const regenAmt = baseAmt + Math.max(0, Math.floor(((char.constitution || 10) - 10) / 10));
        const newHp = Math.min(char.health + regenAmt, char.max_health);
        await db.query('UPDATE characters SET health = ? WHERE id = ?', [newHp, client.characterId]);
        client.ws.send(JSON.stringify({ type: 'stat_update', data: { health: newHp, maxHealth: char.max_health } }));
      } catch (e) { /* non-critical */ }
    }
    _regenTimeoutId = setTimeout(_regenTick, intervalMs);
  }
  serverSettings.getAll().then(s => {
    const intervalMs = Math.max(5000, parseFloat(s.hp_regen_interval_seconds || '30') * 1000);
    _regenTimeoutId = setTimeout(_regenTick, intervalMs);
  }).catch(() => { _regenTimeoutId = setTimeout(_regenTick, 30000); });

  return wss;
}

/**
 * Generate a unique client ID
 * @returns {string} - Unique client identifier
 */
function generateClientId() {
  return `client_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/** Build the game_settings payload sent to clients on join and on settings change. */
function _buildGameSettings(settings) {
  return {
    fowRevealRadius: parseInt(settings.fow_reveal_radius || '2', 10),
  };
}

/**
 * Handle incoming WebSocket messages
 * @param {WebSocket} ws - WebSocket connection
 * @param {string} clientId - Client identifier
 * @param {object} message - Parsed message object
 * @param {WebSocket.Server} wss - WebSocket server instance
 * @param {Map} clients - Connected clients map
 */
// ── Loot crate despawn scheduler ──────────────────────────────────────────────
function scheduleLootCrateDespawn(crateId, locationId, delayMs, clients) {
  if (!delayMs || delayMs <= 0) return;
  setTimeout(async () => {
    try {
      // Only delete if the crate still exists (player may have already looted it)
      const crate = await lootCrateService.getCrate(crateId);
      if (!crate) return;
      await require('./database').query('DELETE FROM loot_crates WHERE id = ?', [crateId]);
      broadcastToLocation(locationId, { type: 'loot_crate_removed', data: { crateId, locationId } }, clients, null);
    } catch (e) {
      console.error('[loot crate despawn]', e.message);
    }
  }, delayMs);
}

// ── Mob respawn scheduler (standalone so handleMessage can call it) ───────────
function scheduleMobRespawn(mobId, homeLocationId, respawnDelayMs, clients) {
  if (!respawnDelayMs || respawnDelayMs <= 0 || !homeLocationId) return;
  setTimeout(async () => {
    try {
      // Re-read home_location_id at respawn time so admin location changes take effect
      const mobRow = await db.queryOne('SELECT home_location_id FROM mobs WHERE id = ?', [mobId]);
      const spawnLocId = (mobRow && mobRow.home_location_id) ? mobRow.home_location_id : homeLocationId;
      await db.query(
        'UPDATE mobs SET current_location_id = ? WHERE id = ?',
        [spawnLocId, mobId]
      );
      await mobMovement.reloadMob(mobId);
      // Notify players at the respawn location that a new mob has appeared
      for (const [, c] of clients) {
        if (c.locationId === spawnLocId && c.characterId && c.ws.readyState === WebSocket.OPEN) {
          const loc = await getCharacterLocation(c.characterId);
          if (loc) c.ws.send(JSON.stringify({ type: 'location_update', data: loc }));
        }
      }
    } catch (e) {
      console.error('[respawn] Failed to respawn mob', mobId, e.message);
    }
  }, respawnDelayMs);
}

const MOVE_DIRS = {
  n: 'n', north: 'n',
  s: 's', south: 's',
  e: 'e', east:  'e',
  w: 'w', west:  'w'
};

const OPPOSITE_DIR = { n: 's', s: 'n', e: 'w', w: 'e' };
const DIR_NAMES    = { n: 'North', s: 'South', e: 'East', w: 'West' };

function getPlayersAtLocation(locationId, clients) {
  const players = [];
  clients.forEach(c => {
    if (c.locationId === locationId && c.characterName) {
      players.push({ name: c.characterName });
    }
  });
  return players;
}

function broadcastToLocation(locationId, message, clients, excludeClientId) {
  const str = JSON.stringify(message);
  clients.forEach((c, cId) => {
    if (c.locationId === locationId && cId !== excludeClientId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(str);
    }
  });
}

function broadcastToMap(mapId, message, clients, excludeClientId) {
  const str = JSON.stringify(message);
  clients.forEach((c, cId) => {
    if (c.mapId === mapId && cId !== excludeClientId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(str);
    }
  });
}

// Send only to players on the same map whose position is within `radius` tiles
// of at least one of the provided {x, y} points (Chebyshev distance).
// Keeps mob movement messages local — players far away don't receive them.
const MOB_BROADCAST_RADIUS = 10; // slightly larger than max minimap half-width (7)
function broadcastNearby(mapId, points, message, clients, excludeClientId) {
  const str = JSON.stringify(message);
  clients.forEach((c, cId) => {
    if (c.mapId !== mapId || cId === excludeClientId || c.ws.readyState !== WebSocket.OPEN) return;
    if (c.x == null || c.y == null) { c.ws.send(str); return; } // no position yet — send to be safe
    for (const pt of points) {
      if (pt && pt.x != null && pt.y != null) {
        if (Math.abs(c.x - pt.x) <= MOB_BROADCAST_RADIUS && Math.abs(c.y - pt.y) <= MOB_BROADCAST_RADIUS) {
          c.ws.send(str);
          return;
        }
      }
    }
  });
}

/**
 * Handle player death: apply XP penalty, restore HP, move to respawn location,
 * end combat, and send combat_ended + respawn messages to the client.
 * Respawn behavior is driven by server_settings (death_mode testing|live).
 */
async function handlePlayerDeath(ws, charId, playerMaxHp, combatLog) {
  try {
    const settings = await serverSettings.getAll();
    const mode = settings.death_mode || 'testing';
    const xpPenaltyPct = parseFloat(settings.death_xp_penalty_percent || '5') / 100;
    const hpRestorePct = parseFloat(settings.death_hp_restore_percent || '25') / 100;
    const testingRespawnLocId = parseInt(settings.death_respawn_location_id || '1', 10);

    // Determine respawn location ID
    let respawnLocId = testingRespawnLocId;
    if (mode === 'live') {
      const char = await db.queryOne('SELECT bind_location_id FROM characters WHERE id = ?', [charId]);
      respawnLocId = (char && char.bind_location_id) ? char.bind_location_id : testingRespawnLocId;
    }

    // Fetch respawn location coords and name
    const respawnLoc = await db.queryOne(
      'SELECT id, title AS name, x_coord, y_coord, map_id FROM locations WHERE id = ?',
      [respawnLocId]
    );
    const safeLocId = respawnLoc ? respawnLoc.id : testingRespawnLocId;
    const x = respawnLoc ? respawnLoc.x_coord : 0;
    const y = respawnLoc ? respawnLoc.y_coord : 0;
    const mapId = respawnLoc ? respawnLoc.map_id : null;
    const locName = respawnLoc ? respawnLoc.name : 'the forest';

    // Calculate XP penalty (% of current XP, floored at 0)
    const charStats = await db.queryOne('SELECT exp FROM characters WHERE id = ?', [charId]);
    const currentXp = charStats ? parseInt(charStats.exp || '0', 10) : 0;
    const xpLost = Math.floor(currentXp * xpPenaltyPct);
    const newXp = Math.max(0, currentXp - xpLost);

    // Restore HP to % of max
    const newHp = Math.max(1, Math.floor((playerMaxHp || 1) * hpRestorePct));

    // Update DB: HP, XP, location (characters uses x_coord/y_coord + current_map)
    const updateFields = ['health = ?', 'exp = ?'];
    const updateVals = [newHp, newXp];
    if (mapId) { updateFields.push('current_map = ?'); updateVals.push(mapId); }
    if (x != null) { updateFields.push('x_coord = ?'); updateVals.push(x); }
    if (y != null) { updateFields.push('y_coord = ?'); updateVals.push(y); }
    updateVals.push(charId);
    await db.query(`UPDATE characters SET ${updateFields.join(', ')} WHERE id = ?`, updateVals);

    // End combat state
    mobCombat.endCombat(charId);
    achievementGame.onDeath(charId, ws).catch(() => {});

    const deathMessages = [
      ...(Array.isArray(combatLog) ? combatLog : []),
      'You have been defeated!'
    ];
    const xpMsg = xpLost > 0 ? `You lost ${xpLost} XP.` : '';
    const respawnMsg = `You wake up at ${locName}.`;

    ws.send(JSON.stringify({
      type: 'combat_ended',
      data: {
        result: 'defeat',
        xpGained: -xpLost,
        playerHp: newHp,
        playerMaxHp,
        log: deathMessages
      }
    }));

    // Small delay so client can show defeat screen before forcing location change
    setTimeout(() => {
      ws.send(JSON.stringify({
        type: 'player_respawn',
        data: {
          locationId: safeLocId,
          hp: newHp,
          maxHp: playerMaxHp,
          xpLost,
          messages: [xpMsg, respawnMsg].filter(Boolean)
        }
      }));
    }, 2500);

  } catch (err) {
    console.error('[handlePlayerDeath]', err);
    // Fallback: just end combat and survive at 1 HP
    try { await db.query('UPDATE characters SET health = 1 WHERE id = ?', [charId]); } catch (_) {}
    mobCombat.endCombat(charId);
    ws.send(JSON.stringify({
      type: 'combat_ended',
      data: { result: 'defeat', xpGained: 0, playerHp: 1, playerMaxHp, log: ['You have been defeated!'] }
    }));
  }
}

async function moveCharacter(characterId, direction) {
  const character = await db.queryOne(
    'SELECT current_map, x_coord, y_coord FROM characters WHERE id = ?',
    [characterId]
  );
  if (!character) return { error: 'Character not found.' };

  const currentLoc = await db.queryOne(
    'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
    [character.current_map, character.x_coord, character.y_coord]
  );
  if (!currentLoc) return { error: 'You are in an unknown location.' };

  const exit = await db.queryOne(
    `SELECT le.id AS exit_id, le.target_location_id, le.is_door, le.door_name,
            l.x_coord, l.y_coord, l.map_id AS target_map_id, l.is_impassable
     FROM location_exits le
     JOIN locations l ON l.id = le.target_location_id
     WHERE le.location_id = ? AND le.direction = ?`,
    [currentLoc.id, direction]
  );
  if (!exit) return { error: `You cannot go ${DIR_NAMES[direction] || direction} from here.` };
  if (exit.is_impassable) return { error: `You cannot go that way.` };

  if (exit.is_door) {
    return { doorPrompt: true, doorName: exit.door_name || 'Building', exitId: exit.exit_id };
  }

  await db.query(
    'UPDATE characters SET current_map = ?, x_coord = ?, y_coord = ? WHERE id = ?',
    [exit.target_map_id, exit.x_coord, exit.y_coord, characterId]
  );

  return { moved: true, locationId: exit.target_location_id };
}

async function confirmDoorEntry(characterId, exitId) {
  // Verify the player is actually standing at the source of this exit
  const character = await db.queryOne(
    'SELECT current_map, x_coord, y_coord FROM characters WHERE id = ?',
    [characterId]
  );
  if (!character) return { error: 'Character not found.' };

  const currentLoc = await db.queryOne(
    'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
    [character.current_map, character.x_coord, character.y_coord]
  );
  if (!currentLoc) return { error: 'You are in an unknown location.' };

  const exit = await db.queryOne(
    `SELECT le.target_location_id, le.is_door, l.x_coord, l.y_coord, l.map_id AS target_map_id
     FROM location_exits le
     JOIN locations l ON l.id = le.target_location_id
     WHERE le.id = ? AND le.location_id = ?`,
    [exitId, currentLoc.id]
  );
  if (!exit || !exit.is_door) return { error: 'Invalid door.' };

  await db.query(
    'UPDATE characters SET current_map = ?, x_coord = ?, y_coord = ? WHERE id = ?',
    [exit.target_map_id, exit.x_coord, exit.y_coord, characterId]
  );
  return { moved: true, locationId: exit.target_location_id };
}

async function getCharacterLocation(characterId, { includeViewport = false } = {}) {
  const character = await db.queryOne(
    'SELECT current_map, x_coord, y_coord FROM characters WHERE id = ?',
    [characterId]
  );
  if (!character || !character.current_map) return null;

  const location = await db.queryOne(
    `SELECT l.id, l.title, l.description, l.is_safe_zone, l.color, l.icon, l.is_impassable,
            l.sprite_id, ts.filename AS sprite_filename,
            m.name AS map_name
     FROM locations l
     JOIN maps m ON m.id = l.map_id
     LEFT JOIN tile_sprites ts ON ts.id = l.sprite_id
     WHERE l.map_id = ? AND l.x_coord = ? AND l.y_coord = ?`,
    [character.current_map, character.x_coord, character.y_coord]
  );
  if (!location) return null;

  // Fetch exits, NPCs, and (optionally) viewport in parallel
  const cx = character.x_coord, cy = character.y_coord;
  const vr = 6;
  const parallelQueries = [
    db.query(
      `SELECT le.direction, le.is_door, le.door_name
       FROM location_exits le
       JOIN locations tl ON tl.id = le.target_location_id
       WHERE le.location_id = ? AND (tl.is_impassable = 0 OR tl.is_impassable IS NULL)`,
      [location.id]
    ),
    db.query('SELECT id, name, npc_type, description, dialogue_json FROM npcs WHERE COALESCE(current_location_id, location_id) = ?', [location.id]),
    db.query('SELECT id, COALESCE(display_name, name) AS name, mob_type, level, max_health, behavior, description, image_filename FROM mobs WHERE current_location_id = ?', [location.id]),
    db.query(
      `SELECT li.id AS location_item_id, li.item_id, li.quantity, i.name, i.icon, i.rarity, i.description
       FROM location_items li JOIN items i ON i.id = li.item_id
       WHERE li.location_id = ?
       ORDER BY li.dropped_at ASC`,
      [location.id]
    ),
    db.query(
      'SELECT id, mob_name FROM loot_crates WHERE location_id = ? AND expires_at > NOW()',
      [location.id]
    ),
    includeViewport ? db.query(
      `SELECT l.x_coord, l.y_coord, l.color, l.icon, l.is_impassable, ts.filename AS sprite_filename,
              GROUP_CONCAT(CASE WHEN (le.is_door=0 OR le.is_door IS NULL) THEN le.direction END) AS exit_dirs,
              GROUP_CONCAT(CASE WHEN le.is_door=1 THEN le.direction END) AS door_dirs
       FROM locations l
       LEFT JOIN tile_sprites ts ON ts.id = l.sprite_id
       LEFT JOIN location_exits le ON le.location_id = l.id
       WHERE l.map_id = ? AND l.x_coord >= ? AND l.x_coord <= ? AND l.y_coord >= ? AND l.y_coord <= ?
       GROUP BY l.id`,
      [character.current_map, cx - vr, cx + vr, cy - vr, cy + vr]
    ) : Promise.resolve(null),
    includeViewport ? db.query(
      `SELECT l.x_coord, l.y_coord, m.image_filename
       FROM mobs m JOIN locations l ON l.id = m.current_location_id
       WHERE l.map_id = ?`,
      [character.current_map]
    ) : Promise.resolve(null)
  ];
  const [exitRows, npcs, mobs, groundItems, crateRows, nearbyRows, mapMobRows] = await Promise.all(parallelQueries);

  const result = {
    locationId: location.id,
    mapId: character.current_map,
    x: cx,
    y: cy,
    title: location.title,
    zone: location.map_name,
    description: location.description || 'You are here.',
    exits: exitRows.filter(e => !e.is_door).map(e => e.direction),
    doors: exitRows.filter(e => e.is_door).map(e => ({ dir: e.direction, doorName: e.door_name || 'Building' })),
    npcs: npcs.map(n => ({
      id: n.id,
      name: n.name,
      npc_type: n.npc_type || 'neutral',
      description: n.description || '',
      dialogue: (() => {
        if (!n.dialogue_json) return null;
        try {
          const d = typeof n.dialogue_json === 'string' ? JSON.parse(n.dialogue_json) : n.dialogue_json;
          return d.greeting || d.text || null;
        } catch (e) { return null; }
      })()
    })),
    mobs: (mobs || []).map(m => ({
      id: m.id,
      name: m.name,
      mob_type: m.mob_type || 'monster',
      level: m.level || 1,
      max_health: m.max_health || 100,
      behavior: m.behavior || 'aggressive',
      description: m.description || '',
      image_url: m.image_filename ? `/img/mobs/${m.image_filename}` : null
    })),
    groundItems: (groundItems || []).map(g => ({
      locationItemId: g.location_item_id,
      itemId: g.item_id,
      name: g.name,
      icon: g.icon || null,
      rarity: g.rarity || 'common',
      description: g.description || '',
      quantity: g.quantity
    })),
    isSafeZone: !!location.is_safe_zone,
    color: location.color || null,
    icon: location.icon || null,
    isImpassable: !!location.is_impassable,
    spriteUrl: location.sprite_filename ? `/img/tiles/${location.sprite_filename}` : null,
    lootCrates: await (async () => {
      const crateImageUrl = await imageLib.getMinimapUrl('loot_crate', 0);
      return (crateRows || []).map(r => ({ id: r.id, mobName: r.mob_name || 'Unknown', imageUrl: crateImageUrl }));
    })()
  };

  if (nearbyRows) {
    result.nearbyExits = nearbyRows.map(r => ({
      x: r.x_coord, y: r.y_coord,
      exits: r.exit_dirs ? r.exit_dirs.split(',') : [],
      doors: r.door_dirs ? r.door_dirs.split(',') : [],
      color: r.color || null,
      icon: r.icon || null,
      isImpassable: !!r.is_impassable,
      spriteUrl: r.sprite_filename ? `/img/tiles/${r.sprite_filename}` : null
    }));
  }

  if (mapMobRows) {
    result.mapMobMarkers = mapMobRows.map(r => ({
      x: r.x_coord,
      y: r.y_coord,
      imageUrl: r.image_filename ? `/img/mobs/${r.image_filename}` : null
    }));
  }

  return result;
}

async function handleDoorEntry(ws, clientId, client, charId, exitId, clients) {
  const oldLocationId = client && client.locationId;
  const result = await confirmDoorEntry(charId, exitId);
  if (result.error) {
    ws.send(JSON.stringify({ type: 'output', data: { text: result.error } }));
    return;
  }
  if (client) client.locationId = result.locationId;
  if (oldLocationId) {
    const oldPlayers = getPlayersAtLocation(oldLocationId, clients);
    broadcastToLocation(oldLocationId, { type: 'players_update', players: oldPlayers }, clients, clientId);
  }
  const loc = await getCharacterLocation(charId, { includeViewport: true });
  if (loc && client) { client.mapId = loc.mapId; client.x = loc.x; client.y = loc.y; }
  if (loc) ws.send(JSON.stringify({ type: 'location_update', data: loc }));
  const newPlayers = getPlayersAtLocation(result.locationId, clients);
  ws.send(JSON.stringify({ type: 'players_update', players: newPlayers }));
  broadcastToLocation(result.locationId, { type: 'players_update', players: newPlayers }, clients, clientId);
}

async function getAdjacentLocationIds(locationId) {
  const exits = await db.query(
    'SELECT target_location_id FROM location_exits WHERE location_id = ?',
    [locationId]
  );
  return exits.map(e => e.target_location_id);
}

async function handleMove(ws, clientId, client, charId, dir, clients) {
  // Block movement during active combat
  if (mobCombat.isInCombat(charId)) {
    ws.send(JSON.stringify({ type: 'output', data: { text: 'You cannot move while in combat! Use /flee to escape.' } }));
    return;
  }

  const charName = (client && client.characterName) || 'Someone';
  const oldLocationId = client && client.locationId;

  const result = await moveCharacter(charId, dir);
  if (result.error) {
    ws.send(JSON.stringify({ type: 'output', data: { text: result.error } }));
    return;
  }

  // Door: send prompt to client, don't move yet
  if (result.doorPrompt) {
    ws.send(JSON.stringify({ type: 'door_prompt', data: { doorName: result.doorName, exitId: result.exitId } }));
    return;
  }

  const newLocationId = result.locationId;
  if (client) client.locationId = newLocationId;

  // Notify old room: player left
  if (oldLocationId) {
    broadcastToLocation(oldLocationId,
      { type: 'chat', data: { type: 'system', text: charName + ' left to the ' + DIR_NAMES[dir] + '.' } },
      clients, clientId);
    const oldPlayers = getPlayersAtLocation(oldLocationId, clients);
    broadcastToLocation(oldLocationId, { type: 'players_update', players: oldPlayers }, clients, clientId);
  }

  // Send mover their new location (includeViewport populates nearbyExits for minimap FOW reveal)
  const loc = await getCharacterLocation(charId, { includeViewport: true });
  if (loc && client) { client.mapId = loc.mapId; client.x = loc.x; client.y = loc.y; }
  if (loc) ws.send(JSON.stringify({ type: 'location_update', moved: true, data: loc }));
  achievementGame.onTravel(charId, ws).catch(() => {});

  // Send mover the player list for the new room
  const newPlayers = getPlayersAtLocation(newLocationId, clients);
  ws.send(JSON.stringify({ type: 'players_update', players: newPlayers }));

  // Notify new room: player arrived
  broadcastToLocation(newLocationId,
    { type: 'chat', data: { type: 'system', text: charName + ' entered from the ' + DIR_NAMES[OPPOSITE_DIR[dir]] + '.' } },
    clients, clientId);
  broadcastToLocation(newLocationId, { type: 'players_update', players: newPlayers }, clients, clientId);

  // Pause wandering mobs and NPCs so players can interact before they wander off
  mobMovement.pauseMobsAtLocation(newLocationId);
  npcMovement.pauseNpcsAtLocation(newLocationId);

  // Aggressive mobs auto-attack when player enters
  if (!mobCombat.isInCombat(charId)) {
    mobCombat.getAggressiveMobsAtLocation(newLocationId).then(aggroMobs => {
      if (!aggroMobs || aggroMobs.length === 0) return;
      const target = aggroMobs[0]; // attack first aggressive mob found
      mobCombat.initiateMobCombat(charId, target.id, newLocationId).then(result => {
        if (!result.success) return;
        const c = result.combat;
        ws.send(JSON.stringify({
          type: 'combat_started',
          data: {
            combatId: c.id,
            enemyName: c.mobName,
            enemyLevel: c.mobLevel,
            enemyHp: c.mobHp,
            enemyMaxHp: c.mobMaxHp,
            playerHp: c.playerHp,
            playerMaxHp: c.playerMaxHp,
            isPlayerTurn: true,
            behavior: c.mobBehavior,
            autoAttacked: true
          }
        }));
        broadcastToLocation(newLocationId, {
          type: 'chat',
          data: { type: 'combat', text: `${charName} is attacked by ${c.mobName}!` }
        }, clients, clientId);
      }).catch(() => {});
    }).catch(() => {});
  }
}

// ── Inventory helpers ─────────────────────────────────────────────────────────

function mapInvRow(row) {
  let stats = null;
  try { stats = typeof row.stats_json === 'string' ? JSON.parse(row.stats_json) : row.stats_json || null; } catch(e) {}
  return {
    inventoryId:   row.inventory_id,
    itemId:        row.item_id,
    slot:          row.slot_position,
    equipmentSlot: row.equipment_slot || null,
    name:          row.name,
    description:   row.description,
    type:          row.type,
    equipSlot:     row.equip_slot || null,
    quantity:      row.quantity,
    maxStackSize:  row.max_stack_size || 1,
    equipped:      Boolean(row.equipped),
    weight:        parseFloat(row.weight) || 0,
    valueCopperEach: row.value_copper,
    stats,
    rarity:        row.rarity || 'common',
    icon:          row.icon || null,
    imageFilename: row.image_filename || null
  };
}

async function sendInventory(ws, charId) {
  const rows = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.slot_position, inv.equipment_slot,
            i.name, i.description, i.type, i.equip_slot, i.weight,
            i.value_copper, i.stats_json, i.rarity, i.icon, i.image_filename, i.max_stack_size
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
     ORDER BY inv.slot_position ASC`,
    [charId]
  );
  ws.send(JSON.stringify({ type: 'inventory_update', items: rows.map(mapInvRow) }));
}

async function handleInvEquip(ws, charId, inventoryId) {
  const invItem = await db.queryOne(
    `SELECT inv.id, inv.character_id, inv.equipped, i.equip_slot, i.name
     FROM inventory inv JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, charId]
  );
  if (!invItem) return ws.send(JSON.stringify({ type: 'error', message: 'Item not found.' }));
  if (!invItem.equip_slot) return ws.send(JSON.stringify({ type: 'error', message: 'That item cannot be equipped.' }));

  // Unequip anything currently in that slot — give it back a free bag slot
  const displaced = await db.queryOne(
    'SELECT id FROM inventory WHERE character_id = ? AND equipment_slot = ? AND equipped = TRUE',
    [charId, invItem.equip_slot]
  );
  if (displaced) {
    const freeSlot = await _nextFreeSlot(charId, displaced.id);
    await db.query(
      'UPDATE inventory SET equipped = FALSE, equipment_slot = NULL, slot_position = ? WHERE id = ?',
      [freeSlot, displaced.id]
    );
  }
  // Equip the new item — remove it from the bag grid
  await db.query(
    'UPDATE inventory SET equipped = TRUE, equipment_slot = ?, slot_position = NULL WHERE id = ?',
    [invItem.equip_slot, inventoryId]
  );
  await sendInventory(ws, charId);
}

async function handleInvUnequip(ws, charId, inventoryId) {
  const freeSlot = await _nextFreeSlot(charId, inventoryId);
  await db.query(
    'UPDATE inventory SET equipped = FALSE, equipment_slot = NULL, slot_position = ? WHERE id = ? AND character_id = ?',
    [freeSlot, inventoryId, charId]
  );
  await sendInventory(ws, charId);
}

// _nextFreeSlot: returns the lowest slot_position not currently used by this character.
// excludeId: optional inventory row id to ignore when scanning (e.g. the item being moved).
async function _nextFreeSlot(charId, excludeId) {
  const rows = await db.query(
    'SELECT slot_position FROM inventory WHERE character_id = ? AND slot_position IS NOT NULL AND id != ?',
    [charId, excludeId || 0]
  );
  const taken = new Set(rows.map(r => r.slot_position));
  let slot = 0;
  while (taken.has(slot)) slot++;
  return slot;
}

async function handleInvDrop(ws, charId, inventoryId) {
  const invItem = await db.queryOne(
    'SELECT * FROM inventory WHERE id = ? AND character_id = ?',
    [inventoryId, charId]
  );
  if (!invItem) return ws.send(JSON.stringify({ type: 'error', message: 'Item not found.' }));

  const char = await db.queryOne('SELECT current_map, x_coord, y_coord FROM characters WHERE id = ?', [charId]);
  if (!char) return;
  const loc = await db.queryOne(
    'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
    [char.current_map, char.x_coord, char.y_coord]
  );
  if (!loc) return ws.send(JSON.stringify({ type: 'error', message: 'Cannot drop item here.' }));

  await db.query(
    'INSERT INTO location_items (location_id, item_id, quantity, dropped_by_character_id) VALUES (?, ?, ?, ?)',
    [loc.id, invItem.item_id, invItem.quantity, charId]
  );
  await db.query('DELETE FROM inventory WHERE id = ?', [inventoryId]);
  await sendInventory(ws, charId);
  // Refresh location so ground items list updates immediately
  const updatedLoc = await getCharacterLocation(charId);
  if (updatedLoc) ws.send(JSON.stringify({ type: 'location_update', data: updatedLoc }));
}

async function handleInvPickup(ws, charId, locationItemId) {
  const groundItem = await db.queryOne(
    'SELECT li.*, i.name FROM location_items li JOIN items i ON i.id = li.item_id WHERE li.id = ?',
    [locationItemId]
  );
  if (!groundItem) return ws.send(JSON.stringify({ type: 'error', message: 'Item no longer here.' }));

  // Verify character is at that location
  const char = await db.queryOne('SELECT current_map, x_coord, y_coord FROM characters WHERE id = ?', [charId]);
  const loc = await db.queryOne(
    'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
    [char.current_map, char.x_coord, char.y_coord]
  );
  if (!loc || loc.id !== groundItem.location_id) {
    return ws.send(JSON.stringify({ type: 'error', message: 'You are not at that location.' }));
  }

  // Find next free slot in inventory
  const occupied = await db.query(
    'SELECT slot_position FROM inventory WHERE character_id = ? ORDER BY slot_position ASC',
    [charId]
  );
  const usedSlots = new Set(occupied.map(r => r.slot_position));
  let freeSlot = 0;
  while (usedSlots.has(freeSlot)) freeSlot++;

  await db.query(
    'INSERT INTO inventory (character_id, item_id, quantity, equipped, slot_position) VALUES (?, ?, ?, FALSE, ?)',
    [charId, groundItem.item_id, groundItem.quantity, freeSlot]
  );
  await db.query('DELETE FROM location_items WHERE id = ?', [locationItemId]);

  achievementGame.onGather(charId, groundItem.name, ws).catch(() => {});
  await sendInventory(ws, charId);
  const updatedLoc = await getCharacterLocation(charId);
  if (updatedLoc) ws.send(JSON.stringify({ type: 'location_update', data: updatedLoc }));
}

async function handleInvSort(ws, charId) {
  // Get all non-equipped items with max_stack_size
  const rows = await db.query(
    `SELECT inv.id, inv.item_id, inv.quantity, i.max_stack_size
     FROM inventory inv JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipped = FALSE
     ORDER BY inv.item_id ASC, inv.id ASC`,
    [charId]
  );

  // Group by item_id and combine stacks
  const grouped = {};
  for (const row of rows) {
    if (!grouped[row.item_id]) grouped[row.item_id] = { maxStack: row.max_stack_size || 1, total: 0, ids: [] };
    grouped[row.item_id].total += row.quantity;
    grouped[row.item_id].ids.push(row.id);
  }

  // Delete all non-equipped rows, then re-insert as compacted stacks
  const idsToDelete = rows.map(r => r.id);
  if (idsToDelete.length > 0) {
    await db.query(`DELETE FROM inventory WHERE id IN (${idsToDelete.map(() => '?').join(',')})`, idsToDelete);
  }

  let slotPos = 0;
  for (const itemId of Object.keys(grouped)) {
    const { maxStack, total } = grouped[itemId];
    let remaining = total;
    while (remaining > 0) {
      const qty = Math.min(remaining, maxStack);
      await db.query(
        'INSERT INTO inventory (character_id, item_id, quantity, equipped, slot_position) VALUES (?, ?, ?, FALSE, ?)',
        [charId, itemId, qty, slotPos++]
      );
      remaining -= qty;
    }
  }

  await sendInventory(ws, charId);
}

// ── Quest reward awarding ─────────────────────────────────────────────────────

async function awardQuestRewards(charId, questRow, ws) {
  let rewards = {};
  try { rewards = typeof questRow.rewards_json === 'string' ? JSON.parse(questRow.rewards_json) : (questRow.rewards_json || {}); } catch (e) {}

  const xp = parseInt(rewards.xp) || 0;
  const sp = parseInt(rewards.sp || questRow.sp_reward) || 0;
  let currencyCopper = 0;
  if (rewards.currency) {
    currencyCopper = ((parseInt(rewards.currency.gold) || 0) * 10000)
      + ((parseInt(rewards.currency.silver) || 0) * 100)
      + (parseInt(rewards.currency.copper) || 0);
  } else if (rewards.gold) {
    currencyCopper = (parseInt(rewards.gold) || 0) * 10000;
  }

  const updates = [];
  const vals = [];
  if (xp > 0) { updates.push('exp = exp + ?');             vals.push(xp); }
  if (sp > 0) { updates.push('stat_points = stat_points + ?'); vals.push(sp); }

  if (updates.length > 0) {
    vals.push(charId);
    await db.query(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`, vals);
  }

  // Award currency as denominations so gold/silver/copper columns stay correct
  if (currencyCopper > 0) {
    await bankService.addCopperToWallet(charId, currencyCopper);
  }

  const updated = await db.queryOne(
    'SELECT exp, currency_gold, currency_silver, currency_copper, stat_points FROM characters WHERE id = ?', [charId]
  );
  if (updated) {
    const totalCopper = ((updated.currency_gold||0) * 10000) + ((updated.currency_silver||0) * 100) + (updated.currency_copper||0);
    ws.send(JSON.stringify({
      type: 'stat_update',
      data: { exp: updated.exp, currencyCopper: totalCopper, statPoints: updated.stat_points }
    }));
  }

  // Grant reward items
  const rewardItems = Array.isArray(rewards.items) ? rewards.items.filter(i => i.item_id) : [];
  const grantedRewardItems = [];
  for (const ri of rewardItems) {
    const itemRow = await db.queryOne('SELECT id, name FROM items WHERE id = ?', [ri.item_id]);
    if (!itemRow) continue;
    const qty = parseInt(ri.quantity) || 1;
    const slotRow = await db.queryOne(
      'SELECT COALESCE(MAX(slot_position), -1) + 1 AS next_slot FROM inventory WHERE character_id = ? AND equipped = FALSE',
      [charId]
    );
    await db.query('INSERT INTO inventory (character_id, item_id, quantity, slot_position) VALUES (?, ?, ?, ?)',
      [charId, itemRow.id, qty, slotRow ? (slotRow.next_slot || 0) : 0]);
    grantedRewardItems.push({ id: itemRow.id, name: itemRow.name, quantity: qty });
    itemHistoryService.logAction({ characterId: charId, itemId: itemRow.id, itemName: itemRow.name,
      action: 'quest_reward', quantity: qty, sourceType: 'quest', sourceId: questRow.id, sourceName: questRow.name });
  }
  if (grantedRewardItems.length) await sendInventory(ws, charId);

  // Apply permanent stat bonuses
  const statBonuses = Array.isArray(rewards.stats) ? rewards.stats.filter(s => s.stat && s.amount > 0) : [];
  if (statBonuses.length) {
    const VALID_STATS = ['strength','agility','intelligence','wisdom','constitution','charisma'];
    const skillStats = statBonuses.filter(s => VALID_STATS.includes(s.stat));
    const healthBonus = statBonuses.filter(s => s.stat === 'max_health').reduce((sum, s) => sum + (s.amount || 0), 0);

    if (skillStats.length) {
      await characterStatService.applyStatModifiers(charId, skillStats.map(s => ({ stat: s.stat, value: s.amount })));
    }
    if (healthBonus > 0) {
      await db.query('UPDATE characters SET max_health = max_health + ? WHERE id = ?', [healthBonus, charId]);
    }
  }

  return { xp, sp, currencyCopper, currency: rewards.currency || null, stats: statBonuses.length ? statBonuses : null,
           items: grantedRewardItems.length ? grantedRewardItems : null };
}

// ── Quest kill progress ───────────────────────────────────────────────────────

async function updateQuestKillProgress(charId, mobName, ws) {
  const activeQuests = await db.query(
    `SELECT cq.id AS cq_id, cq.quest_id, cq.progress_json, cq.tracked,
            q.name AS quest_name, q.requirements_json
     FROM character_quests cq
     JOIN quests q ON q.id = cq.quest_id
     WHERE cq.character_id = ? AND cq.status = 'in_progress'`,
    [charId]
  );

  for (const row of (activeQuests || [])) {
    let reqs = {};
    try { reqs = typeof row.requirements_json === 'string' ? JSON.parse(row.requirements_json) : (row.requirements_json || {}); } catch (e) {}
    const objectives = reqs.objectives || [];

    const matchIdx = objectives.findIndex(
      obj => obj.type === 'kill' && obj.target && obj.target.toLowerCase() === mobName.toLowerCase()
    );
    if (matchIdx === -1) continue;

    let progress = {};
    try { progress = typeof row.progress_json === 'string' ? JSON.parse(row.progress_json) : (row.progress_json || {}); } catch (e) {}
    if (!progress.kills) progress.kills = {};

    const required = parseInt(objectives[matchIdx].count) || 1;
    const prev = progress.kills[objectives[matchIdx].target] || 0;
    if (prev >= required) continue; // already done

    progress.kills[objectives[matchIdx].target] = prev + 1;

    // Check if ALL objectives are now satisfied
    const killObjs       = objectives.filter(obj => obj.type === 'kill');
    const collObjs       = objectives.filter(obj => _isCollectionObj(obj));
    const delObjs        = objectives.filter(obj => obj.type === 'deliver');
    const otherObjs      = objectives.filter(obj => obj.type !== 'kill' && !_isCollectionObj(obj) && obj.type !== 'deliver');
    const allKillsDone   = killObjs.every(obj => (progress.kills && progress.kills[obj.target] || 0) >= (parseInt(obj.count) || 1));
    const allCollDone    = collObjs.every(obj => (progress.collection && progress.collection[obj.target] || 0) >= (parseInt(obj.count) || 1));
    const allDelDone     = delObjs.every(obj => progress.deliveries && progress.deliveries[String(obj.target_npc_id)]);
    const questDone      = allKillsDone && allCollDone && allDelDone && otherObjs.length === 0;

    if (questDone) {
      const questFull = await db.queryOne(
        'SELECT id, name, return_to_npc, rewards_json, sp_reward, npc_id FROM quests WHERE id = ?',
        [row.quest_id]
      );
      if (questFull && questFull.return_to_npc) {
        progress.ready_to_turn_in = true;
        await db.query('UPDATE character_quests SET progress_json = ? WHERE id = ?', [JSON.stringify(progress), row.cq_id]);
        let npcName = '';
        if (questFull.npc_id) {
          const npc = await db.queryOne('SELECT name FROM npcs WHERE id = ?', [questFull.npc_id]);
          if (npc) npcName = npc.name;
        }
        // Send updated objectives then ready notification
        if (row.tracked) {
          ws.send(JSON.stringify({ type: 'quest_kill_progress', data: { questId: row.quest_id, objectives: _attachProgress(objectives, progress) } }));
        }
        ws.send(JSON.stringify({ type: 'quest_ready', data: { questId: row.quest_id, questName: row.quest_name, npcName } }));
      } else if (questFull) {
        await db.query('UPDATE character_quests SET progress_json = ?, status = ?, updated_at = NOW() WHERE id = ?',
          [JSON.stringify(progress), 'completed', row.cq_id]);
        const rewardData = await awardQuestRewards(charId, questFull, ws);
        ws.send(JSON.stringify({ type: 'quest_completed', data: { questId: row.quest_id, questName: row.quest_name, rewards: rewardData } }));
      }
    } else {
      await db.query('UPDATE character_quests SET progress_json = ? WHERE id = ?', [JSON.stringify(progress), row.cq_id]);
      if (row.tracked) {
        ws.send(JSON.stringify({ type: 'quest_kill_progress', data: { questId: row.quest_id, objectives: _attachProgress(objectives, progress) } }));
      }
    }
  }
}

// ── Quest collection progress ─────────────────────────────────────────────────
// lootedItems: array of { item_id, quantity } that just entered the player's inventory

async function updateQuestCollectionProgress(charId, lootedItems, ws) {
  if (!lootedItems || !lootedItems.length) return;

  // Resolve item names for the looted item IDs
  const itemIds = [...new Set(lootedItems.map(i => i.item_id))];
  if (!itemIds.length) return;
  const placeholders = itemIds.map(() => '?').join(',');
  const itemRows = await db.query(`SELECT id, name FROM items WHERE id IN (${placeholders})`, itemIds);
  const nameById = {};
  for (const r of (itemRows || [])) nameById[r.id] = r.name;

  // Build a map of item name → total quantity looted this action
  const lootedByName = {};
  for (const li of lootedItems) {
    const nm = nameById[li.item_id];
    if (nm) lootedByName[nm] = (lootedByName[nm] || 0) + (li.quantity || 1);
  }

  const activeQuests = await db.query(
    `SELECT cq.id AS cq_id, cq.quest_id, cq.progress_json, cq.tracked,
            q.name AS quest_name, q.requirements_json, q.return_to_npc, q.npc_id,
            q.rewards_json, q.sp_reward
     FROM character_quests cq
     JOIN quests q ON q.id = cq.quest_id
     WHERE cq.character_id = ? AND cq.status = 'in_progress'`,
    [charId]
  );

  for (const row of (activeQuests || [])) {
    let reqs = {};
    try { reqs = typeof row.requirements_json === 'string' ? JSON.parse(row.requirements_json) : (row.requirements_json || {}); } catch (e) {}
    const objectives = reqs.objectives || [];

    const collectionObjs = objectives.filter(obj => _isCollectionObj(obj) && obj.target);
    const matching = collectionObjs.filter(obj => lootedByName[obj.target] !== undefined);
    if (!matching.length) continue;

    let progress = {};
    try { progress = typeof row.progress_json === 'string' ? JSON.parse(row.progress_json) : (row.progress_json || {}); } catch (e) {}
    if (!progress.collection) progress.collection = {};

    let changed = false;
    for (const obj of matching) {
      const required = parseInt(obj.count) || 1;
      const prev = progress.collection[obj.target] || 0;
      if (prev >= required) continue; // already done
      progress.collection[obj.target] = Math.min(prev + (lootedByName[obj.target] || 1), required);
      changed = true;
    }
    if (!changed) continue;

    // Check if ALL objectives are now satisfied
    const killObjs       = objectives.filter(obj => obj.type === 'kill');
    const delObjs2       = objectives.filter(obj => obj.type === 'deliver');
    const allKillsDone   = killObjs.every(obj => (progress.kills && progress.kills[obj.target] || 0) >= (parseInt(obj.count) || 1));
    const allCollDone    = collectionObjs.every(obj => (progress.collection[obj.target] || 0) >= (parseInt(obj.count) || 1));
    const allDelDone2    = delObjs2.every(obj => progress.deliveries && progress.deliveries[String(obj.target_npc_id)]);
    const otherObjs      = objectives.filter(obj => obj.type !== 'kill' && !_isCollectionObj(obj) && obj.type !== 'deliver');
    const questDone      = allKillsDone && allCollDone && allDelDone2 && otherObjs.length === 0;

    if (questDone) {
      if (row.return_to_npc) {
        progress.ready_to_turn_in = true;
        await db.query('UPDATE character_quests SET progress_json = ? WHERE id = ?', [JSON.stringify(progress), row.cq_id]);
        let npcName = '';
        if (row.npc_id) {
          const npc = await db.queryOne('SELECT name FROM npcs WHERE id = ?', [row.npc_id]);
          if (npc) npcName = npc.name;
        }
        if (row.tracked) {
          const objsWithProgress = _attachProgress(objectives, progress);
          ws.send(JSON.stringify({ type: 'quest_kill_progress', data: { questId: row.quest_id, objectives: objsWithProgress } }));
        }
        ws.send(JSON.stringify({ type: 'quest_ready', data: { questId: row.quest_id, questName: row.quest_name, npcName } }));
      } else {
        await db.query('UPDATE character_quests SET progress_json = ?, status = ?, updated_at = NOW() WHERE id = ?',
          [JSON.stringify(progress), 'completed', row.cq_id]);
        const questFull = { id: row.quest_id, name: row.quest_name, rewards_json: row.rewards_json, sp_reward: row.sp_reward };
        const rewardData = await awardQuestRewards(charId, questFull, ws);
        ws.send(JSON.stringify({ type: 'quest_completed', data: { questId: row.quest_id, questName: row.quest_name, rewards: rewardData } }));
      }
    } else {
      await db.query('UPDATE character_quests SET progress_json = ? WHERE id = ?', [JSON.stringify(progress), row.cq_id]);
      if (row.tracked) {
        const objsWithProgress = _attachProgress(objectives, progress);
        ws.send(JSON.stringify({ type: 'quest_kill_progress', data: { questId: row.quest_id, objectives: objsWithProgress } }));
      }
    }
  }
}

// Attach kill + collection progress to an objectives array for UI display
function _isCollectionObj(obj) { return obj.type === 'gather' || obj.type === 'collection'; }

function _attachProgress(objectives, progress) {
  return objectives.map(obj => {
    if (obj.type === 'kill' && obj.target)
      return Object.assign({}, obj, { progress: (progress.kills && progress.kills[obj.target]) || 0 });
    if (_isCollectionObj(obj) && obj.target)
      return Object.assign({}, obj, { progress: (progress.collection && progress.collection[obj.target]) || 0 });
    if (obj.type === 'deliver' && obj.target_npc_id)
      return Object.assign({}, obj, { progress: (progress.deliveries && progress.deliveries[String(obj.target_npc_id)]) ? 1 : 0, count: 1 });
    return obj;
  });
}

// ─────────────────────────────────────────────────────────────────────────────

function handleMessage(ws, clientId, message, wss, clients) {
  const client = clients.get(clientId);

  switch (message.type) {
    case 'ping':
      ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
      break;

    case 'echo':
      ws.send(JSON.stringify({ type: 'echo', data: message.data }));
      break;

    case 'auth': {
      // Authenticate with JWT token
      const token = message.data && message.data.token;
      if (!token) {
        ws.send(JSON.stringify({ type: 'auth_error', message: 'No token provided' }));
        break;
      }
      try {
        const decoded = verifyToken(token);
        if (client) client.userId = decoded.userId || decoded.sub || decoded.id;
        ws.send(JSON.stringify({ type: 'auth_ok', userId: client && client.userId }));
      } catch (err) {
        ws.send(JSON.stringify({ type: 'auth_error', message: 'Invalid token' }));
      }
      break;
    }

    case 'confirm_door': {
      const charId = client && client.characterId;
      if (!charId) break;
      const exitId = message.data && message.data.exitId;
      if (!exitId) break;
      handleDoorEntry(ws, clientId, client, charId, exitId, clients).catch(() => {});
      break;
    }

    case 'join': {
      // Player joins with a character
      const characterId = message.data && message.data.characterId;
      if (!characterId) {
        ws.send(JSON.stringify({ type: 'error', message: 'No characterId provided' }));
        break;
      }
      if (client) client.characterId = characterId;
      // Clear stale combat state from any previous session
      if (mobCombat.isInCombat(characterId)) mobCombat.endCombat(characterId);

      // Check character lock before allowing join (must complete before proceeding)
      (async () => {
        try {
          const lockCheck = await db.queryOne('SELECT is_locked, lock_expires_at, lock_reason FROM characters WHERE id=?', [characterId]);
          if (lockCheck && lockCheck.is_locked) {
            const exp = lockCheck.lock_expires_at ? new Date(lockCheck.lock_expires_at) : null;
            if (!exp || exp > new Date()) {
              const until = exp ? ` until ${exp.toUTCString()}` : ' indefinitely';
              ws.send(JSON.stringify({ type: 'force_disconnect', message: `This character is locked${until}. Reason: ${lockCheck.lock_reason || 'No reason given'}` }));
              ws.close(4001, 'Character locked');
              return;
            }
            // Expired lock — auto-clear
            await db.query('UPDATE characters SET is_locked=0,lock_reason=NULL,lock_expires_at=NULL WHERE id=?', [characterId]);
          }
        } catch (e) { /* allow join if lock check fails */ }

      Promise.all([
        db.queryOne('SELECT name, race, class, level, exp, health, mana, max_health, max_mana, strength, agility, intelligence, wisdom, constitution, charisma, admin_level, user_id, currency_gold, currency_silver, currency_copper, stat_points FROM characters WHERE id = ?', [characterId]),
        getCharacterLocation(characterId, { includeViewport: true }),
        db.query(
          `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
                  inv.slot_position, inv.equipment_slot,
                  i.name, i.description, i.type, i.equip_slot, i.weight,
                  i.value_copper, i.stats_json, i.rarity, i.icon, i.image_filename, i.max_stack_size
           FROM inventory inv
           JOIN items i ON inv.item_id = i.id
           WHERE inv.character_id = ?
           ORDER BY inv.slot_position ASC`,
          [characterId]
        )
      ]).then(([char, loc, invRows]) => {
        if (client && char) {
          client.characterName = char.name;
          client.adminLevel = char.admin_level || null;
          client.userId = char.user_id;
          wsAdmin.registerCharacter(characterId, char.user_id, ws);
        }
        // Send admin level to client so it can show the Admin link
        if (client && client.adminLevel) {
          ws.send(JSON.stringify({ type: 'admin_info', adminLevel: client.adminLevel }));
        }
        const charName = (client && client.characterName) || 'Someone';
        // Send character init data (name, stats, level) so the UI can populate immediately
        if (char) {
          ws.send(JSON.stringify({
            type: 'character_init',
            data: {
              name:      char.name,
              level:     char.level     || 1,
              health:    char.health    || 100,
              maxHealth: char.max_health || 100,
              mana:      char.mana      || 50,
              maxMana:   char.max_mana  || 50,
              exp:           char.exp       || 0,
              expToNext:     mobCombat.expToNextLevel(char.level || 1),
              str:           char.strength     || 10,
              agi:           char.agility      || 10,
              int:           char.intelligence || 10,
              wis:           char.wisdom       || 10,
              vit:           char.constitution || 10,
              lck:           char.charisma     || 10,
              currencyCopper: ((char.currency_gold||0)*10000) + ((char.currency_silver||0)*100) + (char.currency_copper||0),
              statPoints:     char.stat_points     || 0,
            }
          }));
        }
        // Send game settings (FOW radius, etc.) so client can configure itself
        serverSettings.getAll().then(settings => {
          ws.send(JSON.stringify({ type: 'game_settings', data: _buildGameSettings(settings) }));
        }).catch(() => {});

        // Send sprite catalog so client can preload all tile images
        db.query('SELECT id, filename FROM tile_sprites ORDER BY id ASC').then(sprites => {
          if (sprites.length) {
            ws.send(JSON.stringify({ type: 'sprite_catalog', sprites: sprites.map(s => ({ id: s.id, url: `/img/tiles/${s.filename}` })) }));
          }
        }).catch(() => {});

        // Send inventory
        const invItems = (invRows || []).map(mapInvRow);
        ws.send(JSON.stringify({ type: 'inventory_update', items: invItems }));

        // Send tracked quests
        db.query(
          `SELECT cq.quest_id AS id, q.name, q.requirements_json, cq.progress_json
           FROM character_quests cq
           JOIN quests q ON q.id = cq.quest_id
           WHERE cq.character_id = ? AND cq.status = 'in_progress' AND cq.tracked = 1`,
          [characterId]
        ).then(trackedRows => {
          if (!trackedRows || !trackedRows.length) return;
          const quests = trackedRows.map(q => {
            let reqs = {};
            try { reqs = typeof q.requirements_json === 'string' ? JSON.parse(q.requirements_json) : (q.requirements_json || {}); } catch (e) {}
            let prog = {};
            try { prog = typeof q.progress_json === 'string' ? JSON.parse(q.progress_json) : (q.progress_json || {}); } catch (e) {}
            const objectives = _attachProgress(reqs.objectives || [], prog);
            return { id: q.id, name: q.name, objectives };
          });
          ws.send(JSON.stringify({ type: 'tracked_quests', quests }));
        }).catch(() => {});
        if (loc) {
          if (client) { client.locationId = loc.locationId; client.mapId = loc.mapId; client.x = loc.x; client.y = loc.y; }
          ws.send(JSON.stringify({ type: 'location_update', data: loc }));
          // Send joining player the current player list
          const players = getPlayersAtLocation(loc.locationId, clients);
          ws.send(JSON.stringify({ type: 'players_update', players }));
          // Notify others in the room
          broadcastToLocation(loc.locationId,
            { type: 'chat', data: { type: 'system', text: charName + ' has entered the area.' } },
            clients, clientId);
          broadcastToLocation(loc.locationId, { type: 'players_update', players }, clients, clientId);
        } else {
          ws.send(JSON.stringify({ type: 'location_update', data: {
            title: 'Unknown Location',
            zone: 'Void',
            description: 'You float in an empty void.',
            exits: [], npcs: []
          }}));
        }
        // Send current game time so the UI shows the right time on join
        ws.send(JSON.stringify({ type: 'time_update', data: timeOfDay.getCurrentTime() }));
      }).catch(() => {});
      })(); // end async IIFE for join
      break;
    }

    case 'command': {
      const charId = client && client.characterId;

      if (!charId) {
        ws.send(JSON.stringify({ type: 'error', message: 'Not joined with a character' }));
        break;
      }

      const rawCmd = (message.data && message.data.command || '').trim();

      if (!rawCmd.startsWith('/')) {
        // Plain text → "say" to players in the same location only
        if (rawCmd) {
          const charName = client && client.characterName ? client.characterName : 'Someone';
          const senderLocId = client && client.locationId;
          const sayMsg = JSON.stringify({ type: 'chat', data: { type: 'say', speaker: charName, text: rawCmd } });
          ws.send(sayMsg);
          clients.forEach((other, otherId) => {
            if (otherId !== clientId && other.ws.readyState === WebSocket.OPEN && other.locationId === senderLocId) {
              other.ws.send(sayMsg);
            }
          });
        }
        break;
      }

      // Strip leading slash and parse the command
      const cmdLower = rawCmd.slice(1).toLowerCase();

      if (cmdLower === 'look' || cmdLower === 'l') {
        getCharacterLocation(charId).then(loc => {
          if (loc) ws.send(JSON.stringify({ type: 'location_update', data: loc }));
        }).catch(() => {});
      } else if (cmdLower === 'flee') {
        if (!mobCombat.isInCombat(charId)) {
          ws.send(JSON.stringify({ type: 'output', data: { text: 'You are not in combat.' } }));
        } else {
          const fleeResult = mobCombat.processFlee(charId);
          if (fleeResult.error) {
            ws.send(JSON.stringify({ type: 'output', data: { text: fleeResult.error } }));
          } else if (fleeResult.combatEnded) {
            const c = fleeResult.combat;
            mobCombat.savePlayerHealth(charId, c.playerHp).catch(() => {});
            mobCombat.endCombat(charId);
            ws.send(JSON.stringify({
              type: 'combat_ended',
              data: { result: 'fled', xpGained: 0, playerHp: c.playerHp, playerMaxHp: c.playerMaxHp, log: [fleeResult.message] }
            }));
          } else {
            // Failed flee — mob counter-attacks
            ws.send(JSON.stringify({
              type: 'combat_update',
              data: { enemyHp: fleeResult.combat.mobHp, enemyMaxHp: fleeResult.combat.mobMaxHp,
                      playerHp: fleeResult.combat.playerHp, playerMaxHp: fleeResult.combat.playerMaxHp,
                      isPlayerTurn: false, log: [fleeResult.message] }
            }));
            setTimeout(async () => {
              if (!mobCombat.isInCombat(charId)) return;
              const mobResult = mobCombat.processMobTurn(charId);
              if (mobResult.error) return;
              const c2 = mobResult.combat;
              if (mobResult.combatEnded) {
                if (mobResult.endReason === 'player_defeated') {
                  await handlePlayerDeath(ws, charId, c2.playerMaxHp, [mobResult.result.message]);
                } else {
                  await mobCombat.savePlayerHealth(charId, c2.playerHp);
                  mobCombat.endCombat(charId);
                  ws.send(JSON.stringify({ type: 'combat_ended', data: {
                    result: 'mob_fled', xpGained: 0, playerHp: c2.playerHp,
                    playerMaxHp: c2.playerMaxHp, log: [mobResult.result.message]
                  }}));
                }
                return;
              }
              ws.send(JSON.stringify({ type: 'combat_update', data: {
                enemyHp: c2.mobHp, enemyMaxHp: c2.mobMaxHp,
                playerHp: c2.playerHp, playerMaxHp: c2.playerMaxHp,
                isPlayerTurn: true, log: [mobResult.result.message]
              }}));
            }, 1000);
          }
        }
      } else if (MOVE_DIRS[cmdLower]) {
        const dir = MOVE_DIRS[cmdLower];
        handleMove(ws, clientId, client, charId, dir, clients).catch(() => {});
      } else if (cmdLower.startsWith('shout ') || cmdLower === 'shout') {
        const text = rawCmd.slice(7).trim();
        if (text) {
          const charName = client && client.characterName ? client.characterName : 'Someone';
          const senderLocId = client && client.locationId;
          const shoutMsg = JSON.stringify({ type: 'chat', data: { type: 'shout', speaker: charName, text: text } });
          ws.send(shoutMsg);
          if (senderLocId) {
            getAdjacentLocationIds(senderLocId).then(adjIds => {
              const reachable = new Set([senderLocId, ...adjIds]);
              clients.forEach((other, otherId) => {
                if (otherId !== clientId && other.ws.readyState === WebSocket.OPEN && reachable.has(other.locationId)) {
                  other.ws.send(shoutMsg);
                }
              });
            }).catch(() => {});
          }
        }
      } else if (cmdLower.startsWith('move_item ')) {
        const parts = cmdLower.split(' ');
        const fromSlot = parseInt(parts[1], 10);
        const toSlot   = parseInt(parts[2], 10);
        if (!isNaN(fromSlot) && !isNaN(toSlot) && fromSlot !== toSlot) {
          (async () => {
            const [fromRow, toRow] = await Promise.all([
              db.queryOne('SELECT id FROM inventory WHERE character_id = ? AND slot_position = ? AND equipped = FALSE', [charId, fromSlot]),
              db.queryOne('SELECT id FROM inventory WHERE character_id = ? AND slot_position = ? AND equipped = FALSE', [charId, toSlot])
            ]);
            if (fromRow && toRow) {
              // Swap: use NULL as temp to avoid UNIQUE (character_id, slot_position) violation
              await db.query('UPDATE inventory SET slot_position = NULL WHERE id = ?', [fromRow.id]);
              await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [fromSlot, toRow.id]);
              await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [toSlot, fromRow.id]);
            } else if (fromRow) {
              await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [toSlot, fromRow.id]);
            }
            await sendInventory(ws, charId);
          })().catch(() => {});
        }
      } else if (cmdLower.startsWith('talk ') || cmdLower === 'talk') {
        const npcName = rawCmd.slice(5).trim();
        if (!npcName) {
          ws.send(JSON.stringify({ type: 'output', data: { text: 'Talk to whom? Try: /talk <name>' } }));
        } else {
          (async () => {
            const loc = client && client.locationId;
            const charId = client && client.characterId;
            if (!loc || !charId) return;
            const npc = await db.queryOne(
              'SELECT id, name, description, dialogue_json, shop_inventory_json FROM npcs WHERE COALESCE(current_location_id, location_id) = ? AND LOWER(name) = LOWER(?)',
              [loc, npcName]
            );
            if (!npc) {
              ws.send(JSON.stringify({ type: 'output', data: { text: `There is no one called "${npcName}" here.` } }));
              return;
            }
            // Hold wandering NPC in place while the player is talking to them
            npcMovement.holdNpc(npc.id);
            // Parse conversation buttons (version 2 format)
            let buttons = [];
            if (npc.dialogue_json) {
              try {
                const d = typeof npc.dialogue_json === 'string' ? JSON.parse(npc.dialogue_json) : npc.dialogue_json;
                if (d.version === 2 && Array.isArray(d.buttons)) buttons = d.buttons;
              } catch (e) {}
            }
            // Check if shop is open
            let hasShop = false;
            if (npc.shop_inventory_json) {
              try {
                const s = typeof npc.shop_inventory_json === 'string' ? JSON.parse(npc.shop_inventory_json) : npc.shop_inventory_json;
                hasShop = !!(s && s.isOpen);
              } catch (e) {}
            }
            // Fetch available quests linked to this NPC for this character
            const [questRows, turnInRows, activeRows] = await Promise.all([
              db.query(
                `SELECT q.id, q.name, q.description, q.rewards_json
                 FROM quests q
                 LEFT JOIN character_quests cq ON cq.quest_id = q.id AND cq.character_id = ?
                 WHERE q.npc_id = ? AND q.is_hidden = 0
                   AND (cq.id IS NULL OR (q.repeatable = 1 AND cq.status = 'completed'))`,
                [charId, npc.id]
              ),
              db.query(
                `SELECT q.id, q.name, q.rewards_json, q.sp_reward
                 FROM character_quests cq
                 JOIN quests q ON q.id = cq.quest_id
                 WHERE cq.character_id = ? AND cq.status = 'in_progress' AND q.npc_id = ?
                   AND JSON_EXTRACT(cq.progress_json, '$.ready_to_turn_in') = true`,
                [charId, npc.id]
              ),
              // Active quests with unfinished deliver objectives targeting this NPC
              db.query(
                `SELECT q.id, q.name, q.requirements_json, cq.progress_json
                 FROM character_quests cq
                 JOIN quests q ON q.id = cq.quest_id
                 WHERE cq.character_id = ? AND cq.status = 'in_progress'`,
                [charId]
              )
            ]);
            const availableQuests = questRows.map(q => {
              let rewards = {};
              try { rewards = q.rewards_json ? (typeof q.rewards_json === 'string' ? JSON.parse(q.rewards_json) : q.rewards_json) : {}; } catch(e) {}
              return { id: q.id, name: q.name, description: q.description || '', rewards };
            });
            const turnInQuests = (turnInRows || []).map(q => {
              let rewards = {};
              try { rewards = q.rewards_json ? (typeof q.rewards_json === 'string' ? JSON.parse(q.rewards_json) : q.rewards_json) : {}; } catch(e) {}
              return { id: q.id, name: q.name, rewards };
            });
            // Delivery quests: active quests with a deliver objective targeting this NPC ID
            const deliveryQuests = [];
            for (const row of (activeRows || [])) {
              let reqs = {}, prog = {};
              try { reqs = typeof row.requirements_json === 'string' ? JSON.parse(row.requirements_json) : (row.requirements_json || {}); } catch (e) {}
              try { prog = typeof row.progress_json === 'string' ? JSON.parse(row.progress_json) : (row.progress_json || {}); } catch (e) {}
              const delivObjs = (reqs.objectives || []).filter(obj =>
                obj.type === 'deliver' &&
                parseInt(obj.target_npc_id) === npc.id &&
                !(prog.deliveries && prog.deliveries[String(obj.target_npc_id)])
              );
              for (const obj of delivObjs) {
                deliveryQuests.push({
                  questId:     row.id,
                  questName:   row.name,
                  giveItem:    obj.give_item    || null,
                  receiveItem: obj.receive_item || null,
                  description: obj.description  || null
                });
              }
            }
            ws.send(JSON.stringify({
              type: 'npc_talk',
              data: {
                id: npc.id,
                name: npc.name,
                description: npc.description || '',
                buttons,
                hasShop,
                availableQuests,
                turnInQuests,
                deliveryQuests
              }
            }));
          })().catch(() => {});
        }
      } else if (cmdLower === 'search') {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'You search the area carefully but find nothing of interest.' } }));
      } else if (cmdLower === 'rest') {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'You sit down and rest for a moment, recovering your strength.' } }));
      } else {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'Unknown command: /' + cmdLower + '. Try: /look, /n, /s, /e, /w, /talk <name>, /flee, /search, /rest, /shout <message>' } }));
      }
      break;
    }

    case 'inv_equip': {
      const charId = client && client.characterId;
      if (!charId) break;
      const invId = message.data && message.data.inventoryId;
      if (invId) handleInvEquip(ws, charId, invId).catch(() => {});
      break;
    }

    case 'inv_unequip': {
      const charId = client && client.characterId;
      if (!charId) break;
      const invId = message.data && message.data.inventoryId;
      if (invId) handleInvUnequip(ws, charId, invId).catch(() => {});
      break;
    }

    case 'inv_drop': {
      const charId = client && client.characterId;
      if (!charId) break;
      const invId = message.data && message.data.inventoryId;
      if (invId) handleInvDrop(ws, charId, invId).catch(() => {});
      break;
    }

    case 'inv_use': {
      const charId = client && client.characterId;
      if (!charId) break;
      const invId = message.data && message.data.inventoryId;
      if (!invId) break;
      (async () => {
        const result = await itemUseService.useItem(charId, invId);
        if (!result.success) {
          ws.send(JSON.stringify({ type: 'output', data: { text: result.error || 'Cannot use that.' } }));
          return;
        }
        // Show use message in chat
        ws.send(JSON.stringify({ type: 'output', data: { text: result.message || `You use ${result.itemName}.` } }));
        // Update HP/mana in sidebar if changed
        if (result.healthChange || result.manaChange) {
          const char = await db.queryOne('SELECT health, max_health, mana, max_mana FROM characters WHERE id = ?', [charId]);
          if (char) ws.send(JSON.stringify({ type: 'stat_update', data: { health: char.health, maxHealth: char.max_health, mana: char.mana, maxMana: char.max_mana } }));
        }
        // Refresh inventory so quantity updates / item disappears
        await sendInventory(ws, charId);
      })().catch(err => {
        console.error('[inv_use]', err.message);
        ws.send(JSON.stringify({ type: 'output', data: { text: 'Failed to use item.' } }));
      });
      break;
    }

    case 'inv_sort': {
      const charId = client && client.characterId;
      if (!charId) break;
      handleInvSort(ws, charId).catch(() => {});
      break;
    }

    case 'inv_pickup': {
      const charId = client && client.characterId;
      if (!charId) break;
      const liId = message.data && message.data.locationItemId;
      if (liId) handleInvPickup(ws, charId, liId).catch(() => {});
      break;
    }

    case 'quest_accept': {
      const charId = client && client.characterId;
      if (!charId) break;
      const questId = message.data && message.data.questId;
      if (!questId) break;
      (async () => {
        const quest = await db.queryOne('SELECT id, name, requirements_json FROM quests WHERE id = ?', [questId]);
        if (!quest) {
          ws.send(JSON.stringify({ type: 'quest_accept_result', data: { success: false, message: 'Quest not found.' } }));
          return;
        }
        const existing = await db.queryOne(
          'SELECT id, status FROM character_quests WHERE character_id = ? AND quest_id = ?',
          [charId, questId]
        );
        if (existing && existing.status !== 'completed') {
          ws.send(JSON.stringify({ type: 'quest_accept_result', data: { success: false, message: 'You already have this quest.' } }));
          return;
        }
        if (existing) {
          // Re-accepting a repeatable quest: reset progress and tracking
          await db.query(
            'UPDATE character_quests SET status = ?, progress_json = NULL, tracked = 0, updated_at = NOW() WHERE id = ?',
            ['in_progress', existing.id]
          );
        } else {
          await db.query('INSERT INTO character_quests (character_id, quest_id, status) VALUES (?, ?, ?)', [charId, questId, 'in_progress']);
        }
        let requirements = {};
        try { requirements = typeof quest.requirements_json === 'string' ? JSON.parse(quest.requirements_json) : (quest.requirements_json || {}); } catch (e) {}

        // Grant start items if any
        const startItems = Array.isArray(requirements.start_items) ? requirements.start_items : [];
        const grantedItems = [];
        const missingItems = [];
        for (const itemName of startItems) {
          if (!itemName) continue;
          const itemRow = await db.queryOne('SELECT id, name FROM items WHERE name = ? LIMIT 1', [itemName]);
          if (!itemRow) {
            missingItems.push(itemName);
            continue;
          }
          const slotRow = await db.queryOne(
            'SELECT COALESCE(MAX(slot_position), -1) + 1 AS next_slot FROM inventory WHERE character_id = ? AND equipped = FALSE',
            [charId]
          );
          await db.query('INSERT INTO inventory (character_id, item_id, quantity, slot_position) VALUES (?, ?, 1, ?)',
            [charId, itemRow.id, slotRow ? (slotRow.next_slot || 0) : 0]);
          grantedItems.push(itemRow.name);
          itemHistoryService.logAction({ characterId: charId, itemId: itemRow.id, itemName: itemRow.name,
            action: 'quest_start_item', quantity: 1, sourceType: 'quest', sourceId: quest.id, sourceName: quest.name });
        }
        if (grantedItems.length) await sendInventory(ws, charId);
        if (missingItems.length) {
          // Notify player
          ws.send(JSON.stringify({ type: 'system_message', data: {
            message: `Note: The quest item "${missingItems.join('", "')}" could not be found. Please contact an admin.`,
            style: 'warning'
          }}));
          // Get character name for the alert
          const charRow = await db.queryOne('SELECT name FROM characters WHERE id = ?', [charId]);
          const charName = charRow ? charRow.name : `#${charId}`;
          await adminAlertService.createAlert(
            'missing_quest_item', charId, charName,
            `${charName} accepted "${quest.name}" but quest start item(s) not found in items table: "${missingItems.join('", "')}"`,
            { questId: quest.id, questName: quest.name, missingItems }
          );
        }

        ws.send(JSON.stringify({ type: 'quest_accept_result', data: { success: true, questId: quest.id, questName: quest.name, requirements, startItems: grantedItems } }));
      })().catch(() => {});
      break;
    }

    case 'quest_track': {
      const charId = client && client.characterId;
      if (!charId) break;
      const questId = message.data && message.data.questId;
      if (!questId) break;
      const trackedVal = message.data.tracked ? 1 : 0;
      (async () => {
        await db.query(
          'UPDATE character_quests SET tracked = ? WHERE character_id = ? AND quest_id = ?',
          [trackedVal, charId, questId]
        );
        if (!trackedVal) {
          ws.send(JSON.stringify({ type: 'quest_track_result', data: { success: true, tracked: false, questId } }));
          return;
        }
        const [quest, cqRow] = await Promise.all([
          db.queryOne('SELECT id, name, requirements_json FROM quests WHERE id = ?', [questId]),
          db.queryOne('SELECT progress_json FROM character_quests WHERE character_id = ? AND quest_id = ?', [charId, questId])
        ]);
        if (!quest) return;
        let requirements = {};
        try { requirements = typeof quest.requirements_json === 'string' ? JSON.parse(quest.requirements_json) : (quest.requirements_json || {}); } catch (e) {}
        let prog = {};
        try { prog = cqRow && (typeof cqRow.progress_json === 'string' ? JSON.parse(cqRow.progress_json) : (cqRow.progress_json || {})); } catch (e) {}
        const objectives = _attachProgress(requirements.objectives || [], prog || {});
        ws.send(JSON.stringify({ type: 'quest_track_result', data: { success: true, tracked: true, questId, questName: quest.name, objectives } }));
      })().catch(() => {});
      break;
    }

    case 'request_journal': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const char  = await db.queryOne('SELECT level FROM characters WHERE id = ?', [charId]);
        const level = (char && char.level) || 1;
        const rows  = await db.query(
          `SELECT a.id, a.name, a.description, a.min_level, a.requirements_json, a.rewards_json,
                  ca.progress_json, ca.unlocked_at, ca.tracked
           FROM achievements a
           LEFT JOIN character_achievements ca ON ca.achievement_id = a.id AND ca.character_id = ?
           WHERE a.min_level <= ? AND (a.is_hidden = 0 OR ca.unlocked_at IS NOT NULL)
           ORDER BY a.min_level ASC, a.name ASC`,
          [charId, level]
        );
        const achievements = rows.map(r => {
          const req = typeof r.requirements_json === 'string' ? JSON.parse(r.requirements_json || '{}') : (r.requirements_json || {});
          const rew = typeof r.rewards_json     === 'string' ? JSON.parse(r.rewards_json     || '{}') : (r.rewards_json     || {});
          const prg = typeof r.progress_json    === 'string' ? JSON.parse(r.progress_json    || '{}') : (r.progress_json    || {});
          return {
            id: r.id, name: r.name, description: r.description, min_level: r.min_level,
            type: req.type || 'kill', target_name: req.target_name || null,
            required: parseInt(req.count) || 1, current: prg.count || 0,
            unlocked: !!r.unlocked_at, unlocked_at: r.unlocked_at || null,
            tracked: !!r.tracked, rewards: rew
          };
        });
        ws.send(JSON.stringify({ type: 'journal_data', achievements }));
      })().catch(() => {});
      break;
    }

    case 'request_quests': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const rows = await db.query(
          `SELECT q.id, q.name, q.description, q.requirements_json,
                  cq.status, cq.progress_json, cq.tracked
           FROM quests q
           JOIN character_quests cq ON cq.quest_id = q.id AND cq.character_id = ?
           WHERE cq.status IN ('in_progress', 'completed')
           ORDER BY cq.status ASC, q.name ASC`,
          [charId]
        );
        const quests = rows.map(r => {
          const reqs = typeof r.requirements_json === 'string' ? JSON.parse(r.requirements_json || '{}') : (r.requirements_json || {});
          const prog = typeof r.progress_json     === 'string' ? JSON.parse(r.progress_json     || '{}') : (r.progress_json     || {});
          const objectives = (reqs.objectives || []).map((obj, i) => ({
            description: obj.description || ((obj.type || '') + ' ' + (obj.target || '')).trim(),
            type: obj.type || '', target: obj.target || '',
            count: obj.count || 1,
            current: (obj.type === 'kill' && prog.kills && obj.target && prog.kills[obj.target])
                  || (_isCollectionObj(obj) && prog.collection && obj.target && prog.collection[obj.target])
                  || (obj.type === 'deliver' && prog.deliveries && prog.deliveries[String(obj.target_npc_id)] ? 1 : 0)
                  || (prog[i] && prog[i].current) || 0
          }));
          return { id: r.id, name: r.name, description: r.description, status: r.status, tracked: !!r.tracked, objectives };
        });
        ws.send(JSON.stringify({ type: 'quests_data', quests }));
      })().catch(() => {});
      break;
    }

    case 'quest_abandon': {
      const charId = client && client.characterId;
      if (!charId) break;
      const questId = message.data && message.data.questId;
      if (!questId) break;
      (async () => {
        const cq = await db.queryOne(
          'SELECT id FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = ?',
          [charId, questId, 'in_progress']
        );
        if (!cq) {
          ws.send(JSON.stringify({ type: 'quest_abandon_result', data: { success: false, message: 'Quest not found or not active.' } }));
          return;
        }
        await db.query('DELETE FROM character_quests WHERE id = ?', [cq.id]);
        ws.send(JSON.stringify({ type: 'quest_abandon_result', data: { success: true, questId } }));
      })().catch(() => {
        ws.send(JSON.stringify({ type: 'quest_abandon_result', data: { success: false, message: 'Failed to abandon quest.' } }));
      });
      break;
    }

    case 'get_contact_categories': {
      (async () => {
        const cats = await contactCategoryService.getCategories({ activeOnly: true });
        ws.send(JSON.stringify({ type: 'contact_categories', data: { categories: cats } }));
      })().catch(() => {
        ws.send(JSON.stringify({ type: 'contact_categories', data: { categories: [] } }));
      });
      break;
    }

    case 'contact_admin': {
      const charId = client && client.characterId;
      if (!charId) break;
      const d = message.data || {};
      const category     = d.category     ? String(d.category).slice(0, 50)     : 'other';
      const categoryName = d.categoryName ? String(d.categoryName).slice(0, 100) : 'Other';
      const playerMsg    = d.message      ? String(d.message).slice(0, 1000)     : '';
      const questId      = d.questId      ? parseInt(d.questId)                  : null;
      const questName    = d.questName    ? String(d.questName).slice(0, 200)    : null;
      const playerName   = d.playerName   ? String(d.playerName).slice(0, 100)   : null;
      if (!playerMsg.trim() && !questName && !playerName) break;
      (async () => {
        const charRow = await db.queryOne('SELECT name FROM characters WHERE id = ?', [charId]);
        const charName = charRow ? charRow.name : `#${charId}`;
        // Create support ticket
        const ticketId = await supportTicketService.createTicket({
          characterId: charId, characterName: charName,
          category, categoryName, followUpType: d.followUpType || null,
          questId, questName, playerName, message: playerMsg || '(no message)'
        });
        // Also create admin alert so the bell rings
        let summary = `[${categoryName}] ${charName} opened support ticket #${ticketId}.`;
        if (questName) summary += ` Quest: "${questName}".`;
        if (playerName) summary += ` Player: "${playerName}".`;
        if (playerMsg) summary += ` "${playerMsg.slice(0, 120)}${playerMsg.length > 120 ? '…' : ''}"`;
        await adminAlertService.createAlert(
          'player_report', charId, charName, summary,
          { ticketId, category, categoryName, questId, questName, playerName, message: playerMsg }
        );
        // Push new ticket to admin dashboard in real-time
        const newTicket = await supportTicketService.getTicketById(ticketId);
        if (newTicket) adminEvents.emit('ticket:created', { ticket: newTicket });
        ws.send(JSON.stringify({ type: 'contact_admin_result', data: {
          success: true, ticketId,
          message: `Ticket #${ticketId} submitted. You can track its status in the Support window.`
        }}));
      })().catch(() => {
        ws.send(JSON.stringify({ type: 'contact_admin_result', data: { success: false, message: 'Failed to submit ticket.' } }));
      });
      break;
    }

    case 'ticket_add_message': {
      const charId = client && client.characterId;
      if (!charId) break;
      const d = message.data || {};
      const ticketId = parseInt(d.ticketId);
      const msgText  = d.message ? String(d.message).slice(0, 2000).trim() : '';
      if (!ticketId || !msgText) break;
      (async () => {
        // Verify ticket belongs to this character
        const ticket = await supportTicketService.getTicketById(ticketId);
        if (!ticket || Number(ticket.character_id) !== charId) {
          ws.send(JSON.stringify({ type: 'ticket_message_result', data: { success: false, ticketId, message: 'Ticket not found.' } }));
          return;
        }
        if (ticket.status === 'resolved' || ticket.status === 'closed') {
          ws.send(JSON.stringify({ type: 'ticket_message_result', data: { success: false, ticketId, message: 'Ticket is already closed.' } }));
          return;
        }
        const charRow = await db.queryOne('SELECT name FROM characters WHERE id = ?', [charId]);
        const charName = charRow ? charRow.name : `#${charId}`;
        await supportTicketService.addThreadMessage(ticketId, { from: 'player', name: charName, message: msgText });
        const updated = await supportTicketService.getTicketById(ticketId);
        if (updated) adminEvents.emit('ticket:replied', { ticket: updated });
        ws.send(JSON.stringify({ type: 'ticket_message_result', data: { success: true, ticketId } }));
        // Refresh their open tickets
        const tickets = await supportTicketService.getTicketsForCharacter(charId, { resolved: false });
        const unread  = await supportTicketService.getUnreadCountForCharacter(charId);
        ws.send(JSON.stringify({ type: 'my_tickets_data', data: { tickets, unread } }));
      })().catch(err => {
        console.error('[ticket_add_message]', err);
        ws.send(JSON.stringify({ type: 'ticket_message_result', data: { success: false, ticketId, message: 'Failed to send message.' } }));
      });
      break;
    }

    case 'get_my_tickets': {
      const charId = client && client.characterId;
      if (!charId) break;
      const resolved = message.data && message.data.resolved;
      (async () => {
        const tickets = await supportTicketService.getTicketsForCharacter(charId, { resolved: !!resolved });
        const unread  = await supportTicketService.getUnreadCountForCharacter(charId);
        ws.send(JSON.stringify({ type: 'my_tickets_data', data: { tickets, unread } }));
      })().catch(() => {
        ws.send(JSON.stringify({ type: 'my_tickets_data', data: { tickets: [], unread: 0 } }));
      });
      break;
    }

    case 'mark_tickets_read': {
      const charId = client && client.characterId;
      if (!charId) break;
      supportTicketService.markReadByCharacter(charId).catch(() => {});
      break;
    }

    case 'achievement_track': {
      const charId = client && client.characterId;
      if (!charId) break;
      const achId   = message.data && message.data.achievementId;
      const tracked = message.data && message.data.tracked ? 1 : 0;
      if (!achId) break;
      (async () => {
        await db.query(
          `INSERT INTO character_achievements (character_id, achievement_id, progress_json, tracked)
           VALUES (?, ?, '{}', ?)
           ON DUPLICATE KEY UPDATE tracked = VALUES(tracked)`,
          [charId, achId, tracked]
        );
        ws.send(JSON.stringify({ type: 'achievement_track_result', data: { success: true, achievementId: achId, tracked: !!tracked } }));
      })().catch(() => {});
      break;
    }

    case 'quest_delivery': {
      // Player is delivering an item to an NPC as part of a quest
      const charId = client && client.characterId;
      if (!charId) break;
      const { questId: delQuestId, npcId: delNpcId } = message.data || {};
      if (!delQuestId || !delNpcId) break;
      (async () => {
        const [cq, questRow] = await Promise.all([
          db.queryOne('SELECT id, status, progress_json FROM character_quests WHERE character_id = ? AND quest_id = ?', [charId, delQuestId]),
          db.queryOne('SELECT id, name, requirements_json, rewards_json, sp_reward, return_to_npc, npc_id FROM quests WHERE id = ?', [delQuestId])
        ]);
        if (!cq || cq.status !== 'in_progress' || !questRow) {
          ws.send(JSON.stringify({ type: 'quest_delivery_result', data: { success: false, message: 'Quest not active.' } }));
          return;
        }
        let reqs = {}, prog = {};
        try { reqs = typeof questRow.requirements_json === 'string' ? JSON.parse(questRow.requirements_json) : (questRow.requirements_json || {}); } catch (e) {}
        try { prog = typeof cq.progress_json === 'string' ? JSON.parse(cq.progress_json) : (cq.progress_json || {}); } catch (e) {}

        // Find the matching unfinished deliver objective for this NPC
        const obj = (reqs.objectives || []).find(o =>
          o.type === 'deliver' &&
          parseInt(o.target_npc_id) === parseInt(delNpcId) &&
          !(prog.deliveries && prog.deliveries[String(o.target_npc_id)])
        );
        if (!obj) {
          ws.send(JSON.stringify({ type: 'quest_delivery_result', data: { success: false, message: 'Nothing to deliver here.' } }));
          return;
        }

        // Check player has the required give_item
        if (obj.give_item) {
          const invRow = await db.queryOne(
            `SELECT inv.id, inv.quantity FROM inventory inv
             JOIN items i ON i.id = inv.item_id
             WHERE inv.character_id = ? AND i.name = ? AND inv.equipped = FALSE LIMIT 1`,
            [charId, obj.give_item]
          );
          if (!invRow) {
            ws.send(JSON.stringify({ type: 'quest_delivery_result', data: { success: false, message: `You need ${obj.give_item} to complete this delivery.` } }));
            return;
          }
          // Remove 1 of give_item from inventory
          if (invRow.quantity <= 1) {
            await db.query('DELETE FROM inventory WHERE id = ?', [invRow.id]);
          } else {
            await db.query('UPDATE inventory SET quantity = quantity - 1 WHERE id = ?', [invRow.id]);
          }
        }

        // Give receive_item to player
        if (obj.receive_item) {
          const itemRow = await db.queryOne('SELECT id, max_stack_size FROM items WHERE name = ? LIMIT 1', [obj.receive_item]);
          if (itemRow) {
            const slotRow = await db.queryOne(
              'SELECT COALESCE(MAX(slot_position), -1) + 1 AS next_slot FROM inventory WHERE character_id = ? AND equipped = FALSE',
              [charId]
            );
            await db.query('INSERT INTO inventory (character_id, item_id, quantity, slot_position) VALUES (?, ?, 1, ?)',
              [charId, itemRow.id, slotRow ? (slotRow.next_slot || 0) : 0]);
          }
        }

        // Mark this deliver objective complete
        if (!prog.deliveries) prog.deliveries = {};
        prog.deliveries[String(delNpcId)] = true;

        // Check if all objectives done
        const objectives = reqs.objectives || [];
        const killObjs   = objectives.filter(o => o.type === 'kill');
        const collObjs   = objectives.filter(o => _isCollectionObj(o));
        const delObjs    = objectives.filter(o => o.type === 'deliver');
        const otherObjs  = objectives.filter(o => o.type !== 'kill' && !_isCollectionObj(o) && o.type !== 'deliver');
        const allKills   = killObjs.every(o => (prog.kills && prog.kills[o.target] || 0) >= (parseInt(o.count) || 1));
        const allColl    = collObjs.every(o => (prog.collection && prog.collection[o.target] || 0) >= (parseInt(o.count) || 1));
        const allDel     = delObjs.every(o => prog.deliveries && prog.deliveries[String(o.target_npc_id)]);
        const questDone  = allKills && allColl && allDel && otherObjs.length === 0;

        if (questDone && questRow.return_to_npc) {
          prog.ready_to_turn_in = true;
          await db.query('UPDATE character_quests SET progress_json = ? WHERE id = ?', [JSON.stringify(prog), cq.id]);
          let npcName = '';
          if (questRow.npc_id) {
            const npc = await db.queryOne('SELECT name FROM npcs WHERE id = ?', [questRow.npc_id]);
            if (npc) npcName = npc.name;
          }
          ws.send(JSON.stringify({ type: 'quest_delivery_result', data: {
            success: true, questId: delQuestId,
            gaveItem: obj.give_item || null, receivedItem: obj.receive_item || null,
            objectives: _attachProgress(objectives, prog)
          }}));
          ws.send(JSON.stringify({ type: 'quest_ready', data: { questId: delQuestId, questName: questRow.name, npcName } }));
        } else if (questDone) {
          await db.query('UPDATE character_quests SET progress_json = ?, status = ?, updated_at = NOW() WHERE id = ?',
            [JSON.stringify(prog), 'completed', cq.id]);
          const rewardData = await awardQuestRewards(charId, questRow, ws);
          ws.send(JSON.stringify({ type: 'quest_delivery_result', data: {
            success: true, questId: delQuestId,
            gaveItem: obj.give_item || null, receivedItem: obj.receive_item || null,
            objectives: _attachProgress(objectives, prog)
          }}));
          ws.send(JSON.stringify({ type: 'quest_completed', data: { questId: delQuestId, questName: questRow.name, rewards: rewardData } }));
        } else {
          await db.query('UPDATE character_quests SET progress_json = ? WHERE id = ?', [JSON.stringify(prog), cq.id]);
          ws.send(JSON.stringify({ type: 'quest_delivery_result', data: {
            success: true, questId: delQuestId,
            gaveItem: obj.give_item || null, receivedItem: obj.receive_item || null,
            objectives: _attachProgress(objectives, prog)
          }}));
        }

        await sendInventory(ws, charId);
      })().catch(err => {
        console.error('[quest_delivery]', err);
        ws.send(JSON.stringify({ type: 'quest_delivery_result', data: { success: false, message: 'Delivery failed.' } }));
      });
      break;
    }

    case 'quest_turn_in': {
      const charId = client && client.characterId;
      if (!charId) break;
      const questId = message.data && message.data.questId;
      if (!questId) break;
      (async () => {
        const cq = await db.queryOne(
          'SELECT id, status, progress_json FROM character_quests WHERE character_id = ? AND quest_id = ?',
          [charId, questId]
        );
        if (!cq || cq.status !== 'in_progress') {
          ws.send(JSON.stringify({ type: 'quest_turn_in_result', data: { success: false, message: 'Quest not found or not active.' } }));
          return;
        }
        const questFull = await db.queryOne(
          'SELECT id, name, rewards_json, sp_reward, requirements_json FROM quests WHERE id = ?', [questId]
        );
        if (!questFull) return;

        // If quest requires a return_item, check and consume it
        let reqs = {};
        try { reqs = typeof questFull.requirements_json === 'string' ? JSON.parse(questFull.requirements_json) : (questFull.requirements_json || {}); } catch (e) {}
        if (reqs.return_item) {
          const invRow = await db.queryOne(
            `SELECT inv.id, inv.quantity FROM inventory inv
             JOIN items i ON i.id = inv.item_id
             WHERE inv.character_id = ? AND i.name = ? AND inv.equipped = FALSE LIMIT 1`,
            [charId, reqs.return_item]
          );
          if (!invRow) {
            ws.send(JSON.stringify({ type: 'quest_turn_in_result', data: { success: false, message: `You still need ${reqs.return_item} to complete this quest.` } }));
            return;
          }
          if (invRow.quantity <= 1) {
            await db.query('DELETE FROM inventory WHERE id = ?', [invRow.id]);
          } else {
            await db.query('UPDATE inventory SET quantity = quantity - 1 WHERE id = ?', [invRow.id]);
          }
          await sendInventory(ws, charId);
        }

        const rewardData = await awardQuestRewards(charId, questFull, ws);
        await db.query('UPDATE character_quests SET status = ?, updated_at = NOW() WHERE id = ?', ['completed', cq.id]);
        ws.send(JSON.stringify({ type: 'quest_completed', data: { questId, questName: questFull.name, rewards: rewardData } }));
      })().catch(() => {});
      break;
    }

    case 'get_quest_journal': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const rows = await db.query(
          `SELECT cq.quest_id AS id, cq.status, cq.progress_json, cq.completed_at,
                  q.name, q.description, q.quest_type, q.repeatable, q.requirements_json, q.rewards_json
           FROM character_quests cq
           JOIN quests q ON q.id = cq.quest_id
           WHERE cq.character_id = ? AND cq.status IN ('in_progress', 'completed')
           ORDER BY cq.updated_at DESC`,
          [charId]
        );
        const quests = (rows || []).map(q => {
          let reqs = {}, prog = {}, rewards = {};
          try { reqs = typeof q.requirements_json === 'string' ? JSON.parse(q.requirements_json) : (q.requirements_json || {}); } catch (e) {}
          try { prog = typeof q.progress_json === 'string' ? JSON.parse(q.progress_json) : (q.progress_json || {}); } catch (e) {}
          try { rewards = typeof q.rewards_json === 'string' ? JSON.parse(q.rewards_json) : (q.rewards_json || {}); } catch (e) {}
          const objectives = _attachProgress(reqs.objectives || [], prog);
          return {
            id: q.id, name: q.name, description: q.description, quest_type: q.quest_type,
            repeatable: !!q.repeatable, status: q.status, objectives, rewards,
            completedAt: q.completed_at, readyToTurnIn: !!prog.ready_to_turn_in
          };
        });
        ws.send(JSON.stringify({ type: 'quest_journal', quests }));
      })().catch(() => {});
      break;
    }

    // ── Mob Combat ────────────────────────────────────────────────────────────
    case 'combat_initiate': {
      const charId = client && client.characterId;
      if (!charId) break;
      const mobId = message.data && message.data.mobId;
      if (!mobId) { ws.send(JSON.stringify({ type: 'error', message: 'No mob specified.' })); break; }
      const locationId = client && client.locationId;
      if (!locationId) break;
      (async () => {
        const result = await mobCombat.initiateMobCombat(charId, mobId, locationId);
        if (!result.success) {
          ws.send(JSON.stringify({ type: 'combat_error', message: result.error }));
          return;
        }
        const c = result.combat;
        ws.send(JSON.stringify({
          type: 'combat_started',
          data: {
            combatId: c.id,
            enemyName: c.mobName,
            enemyLevel: c.mobLevel,
            enemyHp: c.mobHp,
            enemyMaxHp: c.mobMaxHp,
            playerHp: c.playerHp,
            playerMaxHp: c.playerMaxHp,
            isPlayerTurn: true,
            behavior: c.mobBehavior
          }
        }));
        // Notify room
        broadcastToLocation(locationId, {
          type: 'chat',
          data: { type: 'combat', text: `${client.characterName || 'Someone'} engages ${c.mobName} in combat!` }
        }, clients, clientId);
      })().catch(err => {
        console.error('[combat_initiate]', err);
        ws.send(JSON.stringify({ type: 'combat_error', message: 'Failed to start combat.' }));
      });
      break;
    }

    case 'combat_attack': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        if (!mobCombat.isInCombat(charId)) {
          ws.send(JSON.stringify({ type: 'combat_error', message: 'You are not in combat.' }));
          return;
        }
        const atkResult = await mobCombat.processAttack(charId);
        if (atkResult.error) {
          ws.send(JSON.stringify({ type: 'combat_error', message: atkResult.error }));
          return;
        }
        const c = atkResult.combat;

        if (atkResult.combatEnded && atkResult.endReason === 'player_victory') {
          // Award XP, save HP, clean up — endCombat ALWAYS runs even if DB ops fail
          let xpResult = { xpGained: 0, newExp: 0, expToNext: 100, newLevel: 1, levelUps: [] };
          let lootPayload = null;
          try {
            xpResult = await mobCombat.awardMobXp(charId, c);
            if (xpResult.levelUps.length === 0) {
              await mobCombat.savePlayerHealth(charId, c.playerHp);
            }
            // If leveled up, HP/MP already restored to max in awardMobXp
            // Remove mob from the world immediately so it vanishes from minimaps
            await db.query('UPDATE mobs SET current_location_id = NULL WHERE id = ?', [c.mobId]);
            mobMovement.removeMob(c.mobId);
            scheduleMobRespawn(c.mobId, c.homeLocationId, c.respawnDelayMs, clients);
            // Generate loot crate
            const s = await serverSettings.getAll();
            const despawnMins = parseInt(s.loot_crate_despawn_minutes || '5', 10);
            const loot = lootCrateService.generateLoot(c.loot);
            // Enrich rolled items with names for display in the loot window
            let namedItems = loot.items;
            if (loot.items.length > 0) {
              const itemIds = loot.items.map(i => i.item_id);
              const itemRows = await db.query(
                `SELECT id, name FROM items WHERE id IN (${itemIds.map(() => '?').join(',')})`,
                itemIds
              );
              const nameMap = {};
              itemRows.forEach(r => { nameMap[r.id] = r.name; });
              namedItems = loot.items.map(i => ({ ...i, name: nameMap[i.item_id] || ('Item #' + i.item_id) }));
            }
            const mobXp = (c.loot && c.loot.xp) ? parseInt(c.loot.xp) || 0 : 0;
            const crate = await lootCrateService.createCrate(c.locationId, loot.items, loot.currencyCopper, c.mobName, despawnMins);
            if (crate) {
              scheduleLootCrateDespawn(crate.id, c.locationId, despawnMins * 60 * 1000, clients);
              lootPayload = { crateId: crate.id, items: namedItems, currencyCopper: loot.currencyCopper, mobName: c.mobName, xpGained: mobXp };
              // Notify others in the room that a crate appeared (for minimap)
              const locCoords = await db.queryOne('SELECT x_coord, y_coord FROM locations WHERE id = ?', [c.locationId]);
              const crateImageUrl = await imageLib.getMinimapUrl('loot_crate', 0);
              if (locCoords) {
                broadcastToLocation(c.locationId, {
                  type: 'loot_crate_placed',
                  data: { crateId: crate.id, locationId: c.locationId, x: locCoords.x_coord, y: locCoords.y_coord, imageUrl: crateImageUrl }
                }, clients, clientId);
              }
              if (crateImageUrl) lootPayload.crateImageUrl = crateImageUrl;
            }
          } catch (e) {
            console.error('[combat victory db]', e.message);
          }
          mobCombat.endCombat(charId);
          // Update kill quest progress and achievement progress
          updateQuestKillProgress(charId, c.mobName, ws).catch(() => {});
          achievementGame.onKill(charId, c.mobName, ws).catch(() => {});
          const victoryPlayerHp  = xpResult.levelUps.length > 0 ? xpResult.newHp    : c.playerHp;
          const victoryPlayerMaxHp = xpResult.levelUps.length > 0 ? xpResult.newMaxHp : c.playerMaxHp;
          ws.send(JSON.stringify({
            type: 'combat_ended',
            data: {
              result: 'victory',
              xpGained:   xpResult.xpGained,
              newExp:     xpResult.newExp,
              expToNext:  xpResult.expToNext,
              newLevel:   xpResult.newLevel,
              levelUps:   xpResult.levelUps,
              newHp:      victoryPlayerHp,
              newMaxHp:   victoryPlayerMaxHp,
              newMana:    xpResult.newMana,
              newMaxMana: xpResult.newMaxMana,
              statPoints: xpResult.statPoints,
              enemyHp: 0,
              enemyMaxHp: c.mobMaxHp,
              playerHp: victoryPlayerHp,
              playerMaxHp: victoryPlayerMaxHp,
              loot: lootPayload,
              log: [atkResult.result.message, `You defeated ${c.mobName}! (+${xpResult.xpGained} XP)`]
            }
          }));
          return;
        }

        // Send player attack result, then schedule mob turn
        ws.send(JSON.stringify({
          type: 'combat_update',
          data: {
            enemyHp: c.mobHp,
            enemyMaxHp: c.mobMaxHp,
            playerHp: c.playerHp,
            playerMaxHp: c.playerMaxHp,
            isPlayerTurn: false,
            log: [atkResult.result.message]
          }
        }));

        // Mob attacks after 1 second delay
        setTimeout(async () => {
          if (!mobCombat.isInCombat(charId)) return;
          const mobResult = mobCombat.processMobTurn(charId);
          if (mobResult.error) return;
          const c2 = mobResult.combat;

          if (mobResult.combatEnded) {
            if (mobResult.endReason === 'player_defeated') {
              await handlePlayerDeath(ws, charId, c2.playerMaxHp, [mobResult.result.message]);
            } else {
              // mob_fled
              await mobCombat.savePlayerHealth(charId, c2.playerHp);
              mobCombat.endCombat(charId);
              ws.send(JSON.stringify({
                type: 'combat_ended',
                data: {
                  result: 'mob_fled',
                  xpGained: 0,
                  playerHp: c2.playerHp,
                  playerMaxHp: c2.playerMaxHp,
                  log: [mobResult.result.message]
                }
              }));
            }
            return;
          }

          ws.send(JSON.stringify({
            type: 'combat_update',
            data: {
              enemyHp: c2.mobHp,
              enemyMaxHp: c2.mobMaxHp,
              playerHp: c2.playerHp,
              playerMaxHp: c2.playerMaxHp,
              isPlayerTurn: true,
              log: mobResult.result.regenAmount
                ? [mobResult.result.message, `Your constitution restores ${mobResult.result.regenAmount} HP.`]
                : [mobResult.result.message]
            }
          }));
        }, 1000);
      })().catch(err => {
        console.error('[combat_attack]', err);
        ws.send(JSON.stringify({ type: 'combat_error', message: 'Attack failed.' }));
      });
      break;
    }

    case 'combat_defend': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        if (!mobCombat.isInCombat(charId)) {
          ws.send(JSON.stringify({ type: 'combat_error', message: 'You are not in combat.' }));
          return;
        }
        const defResult = mobCombat.processDefend(charId);
        if (defResult.error) {
          ws.send(JSON.stringify({ type: 'combat_error', message: defResult.error }));
          return;
        }
        const c = defResult.combat;

        ws.send(JSON.stringify({
          type: 'combat_update',
          data: {
            enemyHp: c.mobHp,
            enemyMaxHp: c.mobMaxHp,
            playerHp: c.playerHp,
            playerMaxHp: c.playerMaxHp,
            isPlayerTurn: false,
            log: [defResult.result.message]
          }
        }));

        // Mob attacks after 1 second
        setTimeout(async () => {
          if (!mobCombat.isInCombat(charId)) return;
          const mobResult = mobCombat.processMobTurn(charId);
          if (mobResult.error) return;
          const c2 = mobResult.combat;

          if (mobResult.combatEnded) {
            if (mobResult.endReason === 'player_defeated') {
              await handlePlayerDeath(ws, charId, c2.playerMaxHp, [mobResult.result.message]);
            } else {
              await mobCombat.savePlayerHealth(charId, c2.playerHp);
              mobCombat.endCombat(charId);
              ws.send(JSON.stringify({
                type: 'combat_ended',
                data: { result: 'mob_fled', xpGained: 0, playerHp: c2.playerHp,
                        playerMaxHp: c2.playerMaxHp, log: [mobResult.result.message] }
              }));
            }
            return;
          }

          ws.send(JSON.stringify({
            type: 'combat_update',
            data: {
              enemyHp: c2.mobHp, enemyMaxHp: c2.mobMaxHp,
              playerHp: c2.playerHp, playerMaxHp: c2.playerMaxHp,
              isPlayerTurn: true, log: [mobResult.result.message]
            }
          }));
        }, 1000);
      })().catch(() => {});
      break;
    }

    case 'combat_flee': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        if (!mobCombat.isInCombat(charId)) {
          ws.send(JSON.stringify({ type: 'combat_error', message: 'You are not in combat.' }));
          return;
        }
        const fleeResult = mobCombat.processFlee(charId);
        if (fleeResult.error) {
          ws.send(JSON.stringify({ type: 'combat_error', message: fleeResult.error }));
          return;
        }
        const c = fleeResult.combat;

        if (fleeResult.combatEnded) {
          await mobCombat.savePlayerHealth(charId, c.playerHp);
          mobCombat.endCombat(charId);
          ws.send(JSON.stringify({
            type: 'combat_ended',
            data: { result: 'fled', xpGained: 0, playerHp: c.playerHp,
                    playerMaxHp: c.playerMaxHp, log: [fleeResult.message] }
          }));
          return;
        }

        // Failed flee — mob attacks
        ws.send(JSON.stringify({
          type: 'combat_update',
          data: {
            enemyHp: c.mobHp, enemyMaxHp: c.mobMaxHp,
            playerHp: c.playerHp, playerMaxHp: c.playerMaxHp,
            isPlayerTurn: false, log: [fleeResult.message]
          }
        }));

        setTimeout(async () => {
          if (!mobCombat.isInCombat(charId)) return;
          const mobResult = mobCombat.processMobTurn(charId);
          if (mobResult.error) return;
          const c2 = mobResult.combat;

          if (mobResult.combatEnded) {
            if (mobResult.endReason === 'player_defeated') {
              await handlePlayerDeath(ws, charId, c2.playerMaxHp, [mobResult.result.message]);
            } else {
              await mobCombat.savePlayerHealth(charId, c2.playerHp);
              mobCombat.endCombat(charId);
              ws.send(JSON.stringify({
                type: 'combat_ended',
                data: { result: 'mob_fled', xpGained: 0, playerHp: c2.playerHp,
                        playerMaxHp: c2.playerMaxHp, log: [mobResult.result.message] }
              }));
            }
            return;
          }

          ws.send(JSON.stringify({
            type: 'combat_update',
            data: {
              enemyHp: c2.mobHp, enemyMaxHp: c2.mobMaxHp,
              playerHp: c2.playerHp, playerMaxHp: c2.playerMaxHp,
              isPlayerTurn: true, log: [mobResult.result.message]
            }
          }));
        }, 1000);
      })().catch(() => {});
      break;
    }

    // ── Open Loot Crate (fetch crate data → send loot_window) ────────────────
    case 'get_crate': {
      const charId = client && client.characterId;
      if (!charId) break;
      const { crateId } = message.data || {};
      if (!crateId) break;
      (async () => {
        const crate = await lootCrateService.getCrate(crateId);
        if (!crate) {
          ws.send(JSON.stringify({ type: 'loot_crate_removed', data: { crateId, locationId: client.locationId } }));
          return;
        }
        // Enrich items with names for display
        let displayItems = crate.items || [];
        if (displayItems.length > 0) {
          const ids = displayItems.map(i => i.item_id);
          const rows = await db.query(`SELECT id, name FROM items WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
          const nm = {};
          rows.forEach(r => { nm[r.id] = r.name; });
          displayItems = displayItems.map(i => ({ ...i, name: nm[i.item_id] || ('Item #' + i.item_id) }));
        }
        ws.send(JSON.stringify({
          type: 'loot_window',
          data: { crateId: crate.id, items: displayItems, currencyCopper: crate.currency_copper, mobName: crate.mob_name }
        }));
      })().catch(err => {
        console.error('[get_crate]', err);
      });
      break;
    }

    // ── Loot Crate Actions ────────────────────────────────────────────────────
    case 'loot_action': {
      const charId = client && client.characterId;
      if (!charId) break;
      const { crateId, action, itemId } = message.data || {};
      if (!crateId || !action) { ws.send(JSON.stringify({ type: 'error', message: 'Invalid loot_action.' })); break; }

      (async () => {
        if (action === 'loot_all') {
          const result = await lootCrateService.lootAll(crateId, charId, db);
          await sendInventory(ws, charId);
          // Track collection quest progress for looted items
          if (result.items && result.items.length) await updateQuestCollectionProgress(charId, result.items, ws);
          // Log item history for each looted item
          const crateInfo = result.mobName || null;
          if (result.items && result.items.length) {
            for (const it of result.items) {
              itemHistoryService.logAction({ characterId: charId, itemId: it.item_id, itemName: it.name || ('Item #' + it.item_id),
                action: 'looted', quantity: it.quantity || 1, sourceType: 'loot_crate', sourceId: crateId, sourceName: crateInfo });
            }
          }
          // Send currency update (compute total from all denomination columns)
          const charRow = await db.queryOne('SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?', [charId]);
          if (charRow) {
            const totalCopper = ((charRow.currency_gold||0)*10000) + ((charRow.currency_silver||0)*100) + (charRow.currency_copper||0);
            ws.send(JSON.stringify({ type: 'stat_update', data: { currencyCopper: totalCopper } }));
          }
          // Tell everyone (including self) the crate is gone
          const locId = client.locationId;
          broadcastToLocation(locId, { type: 'loot_crate_removed', data: { crateId, locationId: locId } }, clients, null);

        } else if (action === 'take_item') {
          if (!itemId) { ws.send(JSON.stringify({ type: 'error', message: 'No itemId specified.' })); return; }
          const result = await lootCrateService.takeOneItem(crateId, itemId, charId, db);
          await sendInventory(ws, charId);
          // Log item history for taken item
          if (result.item) {
            itemHistoryService.logAction({ characterId: charId, itemId: result.item.item_id, itemName: result.item.name || ('Item #' + result.item.item_id),
              action: 'looted', quantity: result.item.quantity || 1, sourceType: 'loot_crate', sourceId: crateId });
          }
          // Track collection quest progress for the taken item
          if (result.item) await updateQuestCollectionProgress(charId, [result.item], ws);
          const locId = client.locationId;
          if (result.crateEmpty) {
            broadcastToLocation(locId, { type: 'loot_crate_removed', data: { crateId, locationId: locId } }, clients, null);
          } else {
            // Send updated crate state back to the player
            const updatedCrate = await lootCrateService.getCrate(crateId);
            if (updatedCrate) {
              ws.send(JSON.stringify({
                type: 'loot_window',
                data: { crateId, items: updatedCrate.items, currencyCopper: updatedCrate.currency_copper, mobName: updatedCrate.mob_name }
              }));
            }
          }

        } else if (action === 'close') {
          const result = await lootCrateService.closeCrate(crateId, charId, db);
          await sendInventory(ws, charId);
          // Send currency update if any was taken (compute total from all denomination columns)
          const charRow = await db.queryOne('SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?', [charId]);
          if (charRow) {
            const totalCopper = ((charRow.currency_gold||0)*10000) + ((charRow.currency_silver||0)*100) + (charRow.currency_copper||0);
            ws.send(JSON.stringify({ type: 'stat_update', data: { currencyCopper: totalCopper } }));
          }
          const locId = client.locationId;
          if (result.deleted) {
            broadcastToLocation(locId, { type: 'loot_crate_removed', data: { crateId, locationId: locId } }, clients, null);
          } else {
            // Items remain — broadcast crate placement for minimap
            const locCoords = await db.queryOne('SELECT x_coord, y_coord FROM locations WHERE id = ?', [locId]);
            if (locCoords) {
              broadcastToLocation(locId, {
                type: 'loot_crate_placed',
                data: { crateId, locationId: locId, x: locCoords.x_coord, y: locCoords.y_coord }
              }, clients, null);
            }
          }
        }
      })().catch(err => {
        console.error('[loot_action]', err);
        ws.send(JSON.stringify({ type: 'error', message: 'Loot action failed.' }));
      });
      break;
    }

    case 'allocate_stat': {
      (async () => {
        if (!client || !client.characterId) {
          ws.send(JSON.stringify({ type: 'error', message: 'Not logged in.' }));
          return;
        }
        const stat = (message.stat || '').toString().trim();
        if (!stat) {
          ws.send(JSON.stringify({ type: 'error', message: 'No stat specified.' }));
          return;
        }
        const result = await statAlloc.allocateStat(client.characterId, stat, 1);
        if (!result.success) {
          ws.send(JSON.stringify({ type: 'error', message: result.error || 'Failed to allocate stat.' }));
          return;
        }
        // Re-fetch updated character stats to send a full refresh
        const updated = await db.queryOne(
          'SELECT level, health, mana, max_health, max_mana, strength, agility, intelligence, wisdom, constitution, charisma, stat_points FROM characters WHERE id = ?',
          [client.characterId]
        );
        ws.send(JSON.stringify({
          type: 'stat_update',
          data: {
            level:      updated.level      || 1,
            health:     updated.health     || 0,
            maxHealth:  updated.max_health || 100,
            mana:       updated.mana       || 0,
            maxMana:    updated.max_mana   || 50,
            str:        updated.strength     || 10,
            agi:        updated.agility      || 10,
            int:        updated.intelligence || 10,
            wis:        updated.wisdom       || 10,
            vit:        updated.constitution || 10,
            lck:        updated.charisma     || 10,
            statPoints: updated.stat_points  || 0,
          }
        }));
      })().catch(err => {
        console.error('[allocate_stat]', err);
        ws.send(JSON.stringify({ type: 'error', message: 'Failed to allocate stat.' }));
      });
      break;
    }

    case 'npc_talk_close': {
      // Player closed the NPC dialogue panel — release the NPC after 30s grace period
      const npcId = message.npcId ? parseInt(message.npcId) : null;
      if (npcId) npcMovement.releaseNpc(npcId);
      break;
    }

    // ── Banking ────────────────────────────────────────────────────────────────

    case 'bank_open': {
      // Player interacts with a banker NPC — verify they're at the same location
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const npcId = message.data && message.data.npcId;
        if (npcId) {
          const locId = client && client.locationId;
          const npc = await db.queryOne(
            'SELECT id, npc_type FROM npcs WHERE id = ? AND COALESCE(current_location_id, location_id) = ?',
            [npcId, locId]
          );
          if (!npc || npc.npc_type !== 'banker') {
            ws.send(JSON.stringify({ type: 'error', message: 'No banker here.' }));
            return;
          }
        }
        const account = await bankService.getBankAccount(charId);
        if (!account) { ws.send(JSON.stringify({ type: 'error', message: 'Could not load bank account.' })); return; }
        ws.send(JSON.stringify({ type: 'bank_data', data: account }));
      })().catch(err => console.error('[bank_open]', err));
      break;
    }

    case 'bank_deposit_currency': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const { denom, qty, all } = (message.data || {});
        let result;
        if (all) {
          result = await bankService.depositAll(charId);
        } else {
          result = await bankService.depositCurrency(charId, denom, parseInt(qty) || 0);
        }
        if (result.error) { ws.send(JSON.stringify({ type: 'bank_error', message: result.error })); return; }
        ws.send(JSON.stringify({ type: 'bank_currency_update', data: { wallet: result.wallet, vault: result.vault, carryCopperTotal: result.carryCopperTotal, bankCopperTotal: result.bankCopperTotal } }));
        ws.send(JSON.stringify({ type: 'stat_update', data: { currencyCopper: result.carryCopperTotal } }));
      })().catch(err => console.error('[bank_deposit_currency]', err));
      break;
    }

    case 'bank_withdraw_currency': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const { denom, qty, all } = (message.data || {});
        let result;
        if (all) {
          result = await bankService.withdrawAll(charId);
        } else {
          result = await bankService.withdrawCurrency(charId, denom, parseInt(qty) || 0);
        }
        if (result.error) { ws.send(JSON.stringify({ type: 'bank_error', message: result.error })); return; }
        ws.send(JSON.stringify({ type: 'bank_currency_update', data: { wallet: result.wallet, vault: result.vault, carryCopperTotal: result.carryCopperTotal, bankCopperTotal: result.bankCopperTotal } }));
        ws.send(JSON.stringify({ type: 'stat_update', data: { currencyCopper: result.carryCopperTotal } }));
      })().catch(err => console.error('[bank_withdraw_currency]', err));
      break;
    }

    case 'bank_convert': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const { source, fromDenom, toDenom, amount } = (message.data || {});
        const result = await bankService.convertCurrency(charId, { source, fromDenom, toDenom, amount });
        if (result.error) { ws.send(JSON.stringify({ type: 'bank_error', message: result.error })); return; }
        ws.send(JSON.stringify({ type: 'bank_convert_result', data: { message: result.message, wallet: result.wallet, vault: result.vault, carryCopperTotal: result.carryCopperTotal, bankCopperTotal: result.bankCopperTotal } }));
        ws.send(JSON.stringify({ type: 'stat_update', data: { currencyCopper: result.carryCopperTotal } }));
      })().catch(err => console.error('[bank_convert]', err));
      break;
    }

    case 'bank_deposit_item': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const data = message.data || {};
        let inventoryId = data.inventoryId ? parseInt(data.inventoryId) : null;
        // If client sent slotIndex instead, resolve to inventory.id
        if (!inventoryId && data.slotIndex !== undefined) {
          const invRow = await db.queryOne(
            'SELECT id FROM inventory WHERE character_id = ? AND slot_position = ? AND equipped = FALSE',
            [charId, parseInt(data.slotIndex)]
          );
          if (!invRow) { ws.send(JSON.stringify({ type: 'bank_error', message: 'No item in that slot.' })); return; }
          inventoryId = invRow.id;
        }
        const result = await bankService.depositItem(charId, inventoryId, data.quantity);
        if (result.error) { ws.send(JSON.stringify({ type: 'bank_error', message: result.error })); return; }
        const account = await bankService.getBankAccount(charId);
        ws.send(JSON.stringify({ type: 'bank_data', data: account }));
        await sendInventory(ws, charId);
      })().catch(err => console.error('[bank_deposit_item]', err));
      break;
    }

    case 'bank_withdraw_item': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const { bankItemId, quantity } = (message.data || {});
        const result = await bankService.withdrawItem(charId, parseInt(bankItemId), quantity);
        if (result.error) { ws.send(JSON.stringify({ type: 'bank_error', message: result.error })); return; }
        const account = await bankService.getBankAccount(charId);
        ws.send(JSON.stringify({ type: 'bank_data', data: account }));
        await sendInventory(ws, charId);
      })().catch(err => console.error('[bank_withdraw_item]', err));
      break;
    }

    case 'bank_upgrade': {
      const charId = client && client.characterId;
      if (!charId) break;
      (async () => {
        const tierIndex = parseInt(message.data && message.data.tierIndex);
        const result = await bankService.purchaseUpgrade(charId, tierIndex);
        if (result.error) { ws.send(JSON.stringify({ type: 'bank_error', message: result.error })); return; }
        ws.send(JSON.stringify({ type: 'bank_upgrade_result', data: { message: result.message, newTotalSlots: result.newTotalSlots } }));
        ws.send(JSON.stringify({ type: 'bank_currency_update', data: { wallet: result.wallet, vault: result.vault, carryCopperTotal: result.carryCopperTotal, bankCopperTotal: result.bankCopperTotal } }));
        ws.send(JSON.stringify({ type: 'stat_update', data: { currencyCopper: result.carryCopperTotal } }));
        // Refresh full bank data so slot count updates
        const account = await bankService.getBankAccount(charId);
        ws.send(JSON.stringify({ type: 'bank_data', data: account }));
      })().catch(err => console.error('[bank_upgrade]', err));
      break;
    }

    default:
      ws.send(JSON.stringify({ type: 'ack', received: message.type }));
      break;
  }
}

/**
 * Send a WS message to a specific character (if they are online).
 * Used by admin routes to push ticket update notifications.
 */
function sendToCharacter(characterId, payload) {
  const msg = JSON.stringify(payload);
  clients.forEach((c) => {
    if (c.characterId === characterId && c.ws && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(msg);
    }
  });
}

module.exports = {
  createWebSocketServer,
  generateClientId,
  sendToCharacter
};
