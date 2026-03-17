/**
 * WebSocket Server Module
 * Handles real-time connections for the Zork MMORPG
 */

const WebSocket = require('ws');
const db = require('./database');
const { verifyToken } = require('./utils/jwtHelper');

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
const DIR_NAMES    = { n: 'north', s: 'south', e: 'east', w: 'west' };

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
    `SELECT le.target_location_id, l.x_coord, l.y_coord
     FROM location_exits le
     JOIN locations l ON l.id = le.target_location_id
     WHERE le.location_id = ? AND le.direction = ?`,
    [currentLoc.id, direction]
  );
  if (!exit) return { error: `You cannot go ${direction} from here.` };

  await db.query(
    'UPDATE characters SET x_coord = ?, y_coord = ? WHERE id = ?',
    [exit.x_coord, exit.y_coord, characterId]
  );

  return { moved: true, locationId: exit.target_location_id };
}

async function getCharacterLocation(characterId) {
  const character = await db.queryOne(
    'SELECT current_map, x_coord, y_coord FROM characters WHERE id = ?',
    [characterId]
  );
  if (!character || !character.current_map) return null;

  const location = await db.queryOne(
    `SELECT l.id, l.title, l.description, l.is_safe_zone,
            m.name AS map_name
     FROM locations l
     JOIN maps m ON m.id = l.map_id
     WHERE l.map_id = ? AND l.x_coord = ? AND l.y_coord = ?`,
    [character.current_map, character.x_coord, character.y_coord]
  );
  if (!location) return null;

  // Get exits
  const exits = await db.query(
    'SELECT direction FROM location_exits WHERE location_id = ?',
    [location.id]
  );

  // Get NPCs
  const npcs = await db.query(
    'SELECT id, name FROM npcs WHERE location_id = ?',
    [location.id]
  );

  return {
    locationId: location.id,
    title: location.title,
    zone: location.map_name,
    description: location.description || 'You are here.',
    exits: exits.map(e => e.direction),
    npcs: npcs.map(n => ({ id: n.id, name: n.name })),
    isSafeZone: !!location.is_safe_zone
  };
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

    case 'join': {
      // Player joins with a character
      const characterId = message.data && message.data.characterId;
      if (!characterId) {
        ws.send(JSON.stringify({ type: 'error', message: 'No characterId provided' }));
        break;
      }
      if (client) client.characterId = characterId;
      Promise.all([
        db.queryOne('SELECT name, admin_level FROM characters WHERE id = ?', [characterId]),
        getCharacterLocation(characterId)
      ]).then(([char, loc]) => {
        if (client && char) {
          client.characterName = char.name;
          client.adminLevel = char.admin_level || null;
        }
        // Send admin level to client so it can show the Admin link
        if (client && client.adminLevel) {
          ws.send(JSON.stringify({ type: 'admin_info', adminLevel: client.adminLevel }));
        }
        const charName = (client && client.characterName) || 'Someone';
        if (loc) {
          if (client) client.locationId = loc.locationId;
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
      } else if (cmdLower === 'search') {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'You search the area carefully but find nothing of interest.' } }));
      } else if (cmdLower === 'rest') {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'You sit down and rest for a moment, recovering your strength.' } }));
      } else {
        ws.send(JSON.stringify({ type: 'output', data: { text: 'Unknown command: /' + cmdLower + '. Try: /look, /n, /s, /e, /w, /search, /rest, /shout <message>' } }));
      }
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
