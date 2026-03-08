/**
 * WebSocket Server Module
 * Handles real-time connections for the Zork MMORPG
 */

const WebSocket = require('ws');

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
      clients.delete(clientId);
    });

    // Handle errors
    ws.on('error', (err) => {
      if (!silent) {
        console.error(`WebSocket error for client ${clientId}:`, err.message);
      }
      clients.delete(clientId);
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
function handleMessage(ws, clientId, message, wss, clients) {
  switch (message.type) {
    case 'ping':
      ws.send(JSON.stringify({
        type: 'pong',
        timestamp: Date.now()
      }));
      break;

    case 'echo':
      ws.send(JSON.stringify({
        type: 'echo',
        data: message.data
      }));
      break;

    default:
      ws.send(JSON.stringify({
        type: 'ack',
        received: message.type,
        message: 'Message received'
      }));
      break;
  }
}

module.exports = {
  createWebSocketServer,
  generateClientId
};
