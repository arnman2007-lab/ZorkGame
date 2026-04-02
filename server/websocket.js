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
      if (leaving && leaving.characterId) wsAdmin.unregisterCharacter(leaving.characterId);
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

  // ── Courier text events → broadcast to room ─────────────────────────────
  courierService.on('room_text', ({ locationId, text }) => {
    broadcastToLocation(locationId, {
      type: 'output',
      data: { text: `<span class="text-amber-300 italic">${text}</span>` }
    }, clients, null);
  });

  // ── Mob movement events → notify players in affected rooms ───────────────
  mobMovement.on(mobMovement.EVENTS.MOB_MOVED, async ({ mobId, fromLocationId, toLocationId, mapId }) => {
    const getLocData = async (locId) => {
      if (!locId) return null;
      const [mobs, loc] = await Promise.all([
        db.query('SELECT id, name, mob_type, level, max_health, behavior, description, image_filename FROM mobs WHERE current_location_id = ?', [locId]),
        db.queryOne('SELECT x_coord, y_coord FROM locations WHERE id = ?', [locId])
      ]);
      const mobList = (mobs || []).map(m => ({ ...m, image_url: m.image_filename ? `/img/mobs/${m.image_filename}` : null }));
      return { locationId: locId, x: loc ? loc.x_coord : null, y: loc ? loc.y_coord : null, mobs: mobList };
    };
    const [fromData, toData] = await Promise.all([getLocData(fromLocationId), getLocData(toLocationId)]);
    // Broadcast only to players within minimap range of the affected tiles
    broadcastNearby(mapId, [fromData, toData], { type: 'mob_moved', from: fromData, to: toData }, clients, null);
  });

  // Start mob movement ticker
  mobMovement.start().catch(err => console.error('[MobMovement] start error:', err));

  return wss;
}

/**
 * Generate a unique client ID
 * @returns {string} - Unique client identifier
 */
function generateClientId() {
  return `client_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Handle incoming WebSocket messages
 * @param {WebSocket} ws - WebSocket connection
 * @param {string} clientId - Client identifier
 * @param {object} message - Parsed message object
 * @param {WebSocket.Server} wss - WebSocket server instance
 * @param {Map} clients - Connected clients map
 */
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
    db.query('SELECT direction, is_door, door_name FROM location_exits WHERE location_id = ?', [location.id]),
    db.query('SELECT id, name, npc_type, description, dialogue_json FROM npcs WHERE location_id = ?', [location.id]),
    db.query('SELECT id, name, mob_type, level, max_health, behavior, description, image_filename FROM mobs WHERE current_location_id = ?', [location.id]),
    db.query(
      `SELECT li.id AS location_item_id, li.item_id, li.quantity, i.name, i.icon, i.rarity, i.description
       FROM location_items li JOIN items i ON i.id = li.item_id
       WHERE li.location_id = ?
       ORDER BY li.dropped_at ASC`,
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
      `SELECT l.x_coord, l.y_coord
       FROM mobs m JOIN locations l ON l.id = m.current_location_id
       WHERE l.map_id = ?`,
      [character.current_map]
    ) : Promise.resolve(null)
  ];
  const [exitRows, npcs, mobs, groundItems, nearbyRows, mapMobRows] = await Promise.all(parallelQueries);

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
    spriteUrl: location.sprite_filename ? `/img/tiles/${location.sprite_filename}` : null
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
    result.mapMobMarkers = mapMobRows.map(r => ({ x: r.x_coord, y: r.y_coord }));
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

  // Send mover their new location
  const loc = await getCharacterLocation(charId);
  if (loc && client) { client.mapId = loc.mapId; client.x = loc.x; client.y = loc.y; }
  if (loc) ws.send(JSON.stringify({ type: 'location_update', moved: true, data: loc }));

  // Send mover the player list for the new room
  const newPlayers = getPlayersAtLocation(newLocationId, clients);
  ws.send(JSON.stringify({ type: 'players_update', players: newPlayers }));

  // Notify new room: player arrived
  broadcastToLocation(newLocationId,
    { type: 'chat', data: { type: 'system', text: charName + ' entered from the ' + DIR_NAMES[OPPOSITE_DIR[dir]] + '.' } },
    clients, clientId);
  broadcastToLocation(newLocationId, { type: 'players_update', players: newPlayers }, clients, clientId);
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
    rarity: row.rarity || 'common',
    icon:   row.icon || null
  };
}

async function sendInventory(ws, charId) {
  const rows = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.slot_position, inv.equipment_slot,
            i.name, i.description, i.type, i.equip_slot, i.weight,
            i.value_copper, i.stats_json, i.rarity, i.icon, i.max_stack_size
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
        db.queryOne('SELECT name, race, class, level, exp, health, mana, max_health, max_mana, strength, agility, intelligence, wisdom, constitution, charisma, admin_level, user_id FROM characters WHERE id = ?', [characterId]),
        getCharacterLocation(characterId, { includeViewport: true }),
        db.query(
          `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
                  inv.slot_position, inv.equipment_slot,
                  i.name, i.description, i.type, i.equip_slot, i.weight,
                  i.value_copper, i.stats_json, i.rarity, i.icon, i.max_stack_size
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
              exp:       char.exp       || 0,
              str:       char.strength      || 10,
              agi:       char.agility       || 10,
              int:       char.intelligence  || 10,
              wis:       char.wisdom        || 10,
              vit:       char.constitution  || 10,
              lck:       char.charisma      || 10,
            }
          }));
        }
        // Send sprite catalog so client can preload all tile images
        db.query('SELECT id, filename FROM tile_sprites ORDER BY id ASC').then(sprites => {
          if (sprites.length) {
            ws.send(JSON.stringify({ type: 'sprite_catalog', sprites: sprites.map(s => ({ id: s.id, url: `/img/tiles/${s.filename}` })) }));
          }
        }).catch(() => {});

        // Send inventory
        const invItems = (invRows || []).map(mapInvRow);

        ws.send(JSON.stringify({ type: 'inventory_update', items: invItems }));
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
              'SELECT id, name, description, dialogue_json, shop_inventory_json FROM npcs WHERE location_id = ? AND LOWER(name) = LOWER(?)',
              [loc, npcName]
            );
            if (!npc) {
              ws.send(JSON.stringify({ type: 'output', data: { text: `There is no one called "${npcName}" here.` } }));
              return;
            }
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
            const questRows = await db.query(
              `SELECT q.id, q.name, q.description, q.rewards_json
               FROM quests q
               LEFT JOIN character_quests cq ON cq.quest_id = q.id AND cq.character_id = ?
               WHERE q.npc_id = ? AND q.is_hidden = 0
                 AND (cq.id IS NULL OR (q.repeatable = 1 AND cq.status = 'completed'))`,
              [charId, npc.id]
            );
            const availableQuests = questRows.map(q => {
              let rewards = {};
              try { rewards = q.rewards_json ? (typeof q.rewards_json === 'string' ? JSON.parse(q.rewards_json) : q.rewards_json) : {}; } catch(e) {}
              return { id: q.id, name: q.name, description: q.description || '', rewards };
            });
            ws.send(JSON.stringify({
              type: 'npc_talk',
              data: {
                id: npc.id,
                name: npc.name,
                description: npc.description || '',
                buttons,
                hasShop,
                availableQuests
              }
            }));
          })().catch(() => {});
        }
      } else if (cmdLower === 'search') {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'You search the area carefully but find nothing of interest.' } }));
      } else if (cmdLower === 'rest') {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'You sit down and rest for a moment, recovering your strength.' } }));
      } else {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'Unknown command: /' + cmdLower + '. Try: /look, /n, /s, /e, /w, /talk <name>, /search, /rest, /shout <message>' } }));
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
        const quest = await db.queryOne('SELECT id, name FROM quests WHERE id = ?', [questId]);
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
          await db.query('UPDATE character_quests SET status = ?, updated_at = NOW() WHERE id = ?', ['active', existing.id]);
        } else {
          await db.query('INSERT INTO character_quests (character_id, quest_id, status) VALUES (?, ?, ?)', [charId, questId, 'active']);
        }
        ws.send(JSON.stringify({ type: 'quest_accept_result', data: { success: true, questName: quest.name } }));
      })().catch(() => {});
      break;
    }

    default:
      ws.send(JSON.stringify({ type: 'ack', received: message.type }));
      break;
  }
}

module.exports = {
  createWebSocketServer,
  generateClientId
};
