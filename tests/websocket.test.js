/**
 * WebSocket Server Tests
 * Validates WebSocket server setup and message handling
 */

const http = require('http');
const WebSocket = require('ws');
const { createWebSocketServer, generateClientId } = require('../server/websocket.js');

let httpServer;
let wss;
const PORT = 3998; // Use different port than HTTP server tests

function startServer() {
  return new Promise((resolve) => {
    httpServer = http.createServer();
    wss = createWebSocketServer(httpServer, { silent: true });
    httpServer.listen(PORT, () => {
      resolve();
    });
  });
}

function stopServer() {
  return new Promise((resolve) => {
    if (wss) {
      wss.close(() => {
        if (httpServer) {
          httpServer.close(() => {
            resolve();
          });
        } else {
          resolve();
        }
      });
    } else if (httpServer) {
      httpServer.close(() => {
        resolve();
      });
    } else {
      resolve();
    }
  });
}

/**
 * Create a client and capture the welcome message
 * Returns { ws, welcomeMsg }
 */
function createClientWithWelcome() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${PORT}`);

    const timeout = setTimeout(() => {
      ws.close();
      reject(new Error('Connection timeout'));
    }, 5000);

    ws.once('message', (data) => {
      clearTimeout(timeout);
      try {
        const welcomeMsg = JSON.parse(data.toString());
        resolve({ ws, welcomeMsg });
      } catch (e) {
        reject(new Error('Failed to parse welcome message'));
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

function sendAndReceive(ws, message, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timeout waiting for response'));
    }, timeout);

    ws.once('message', (data) => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(data.toString()));
      } catch (e) {
        resolve(data.toString());
      }
    });

    ws.send(JSON.stringify(message));
  });
}

function waitForNextMessage(ws, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timeout waiting for message'));
    }, timeout);

    ws.once('message', (data) => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(data.toString()));
      } catch (e) {
        resolve(data.toString());
      }
    });
  });
}

function closeClient(ws) {
  return new Promise((resolve) => {
    if (ws.readyState === WebSocket.CLOSED) {
      resolve();
      return;
    }
    ws.once('close', () => {
      // Small delay to let server process disconnect
      setTimeout(resolve, 20);
    });
    ws.close();
  });
}

async function testWebSocketConnection() {
  console.log('Testing WebSocket connection...');

  const { ws, welcomeMsg } = await createClientWithWelcome();

  if (welcomeMsg.type !== 'connected') {
    throw new Error(`Expected type "connected", got "${welcomeMsg.type}"`);
  }
  console.log('  - Receives welcome message on connect: PASSED');

  if (!welcomeMsg.clientId) {
    throw new Error('Welcome message missing clientId');
  }
  console.log('  - Welcome message contains clientId: PASSED');

  if (!welcomeMsg.message) {
    throw new Error('Welcome message missing message');
  }
  console.log('  - Welcome message contains message: PASSED');

  await closeClient(ws);
}

async function testPingPong() {
  console.log('Testing ping/pong...');

  const { ws } = await createClientWithWelcome();

  const response = await sendAndReceive(ws, { type: 'ping' });

  if (response.type !== 'pong') {
    throw new Error(`Expected type "pong", got "${response.type}"`);
  }
  console.log('  - Responds to ping with pong: PASSED');

  if (!response.timestamp) {
    throw new Error('Pong message missing timestamp');
  }
  console.log('  - Pong message contains timestamp: PASSED');

  await closeClient(ws);
}

async function testEcho() {
  console.log('Testing echo...');

  const { ws } = await createClientWithWelcome();

  const testData = { test: 'data', number: 123 };
  const response = await sendAndReceive(ws, { type: 'echo', data: testData });

  if (response.type !== 'echo') {
    throw new Error(`Expected type "echo", got "${response.type}"`);
  }
  console.log('  - Responds with echo type: PASSED');

  if (JSON.stringify(response.data) !== JSON.stringify(testData)) {
    throw new Error('Echo data does not match sent data');
  }
  console.log('  - Echo data matches sent data: PASSED');

  await closeClient(ws);
}

async function testInvalidMessage() {
  console.log('Testing invalid message handling...');

  const { ws } = await createClientWithWelcome();

  // Set up listener before sending
  const responsePromise = waitForNextMessage(ws);

  // Send invalid JSON
  ws.send('not valid json');
  const response = await responsePromise;

  if (response.type !== 'error') {
    throw new Error(`Expected type "error", got "${response.type}"`);
  }
  console.log('  - Responds with error for invalid JSON: PASSED');

  await closeClient(ws);
}

async function testClientTracking() {
  console.log('Testing client tracking...');

  const initialCount = wss.getClientCount();
  console.log(`  - Initial client count: ${initialCount}`);

  const { ws: ws1 } = await createClientWithWelcome();

  const countAfterFirst = wss.getClientCount();
  if (countAfterFirst !== initialCount + 1) {
    throw new Error(`Expected ${initialCount + 1} clients, got ${countAfterFirst}`);
  }
  console.log('  - Client count increases on connect: PASSED');

  const { ws: ws2 } = await createClientWithWelcome();

  const countAfterSecond = wss.getClientCount();
  if (countAfterSecond !== initialCount + 2) {
    throw new Error(`Expected ${initialCount + 2} clients, got ${countAfterSecond}`);
  }
  console.log('  - Multiple clients tracked correctly: PASSED');

  await closeClient(ws1);

  const countAfterDisconnect = wss.getClientCount();
  if (countAfterDisconnect !== initialCount + 1) {
    throw new Error(`Expected ${initialCount + 1} clients after disconnect, got ${countAfterDisconnect}`);
  }
  console.log('  - Client count decreases on disconnect: PASSED');

  await closeClient(ws2);
}

async function testBroadcast() {
  console.log('Testing broadcast...');

  const { ws: ws1 } = await createClientWithWelcome();
  const { ws: ws2 } = await createClientWithWelcome();

  // Create promises to wait for broadcast BEFORE sending
  const received1 = waitForNextMessage(ws1);
  const received2 = waitForNextMessage(ws2);

  // Broadcast a message
  wss.broadcast({ type: 'test_broadcast', data: 'hello' });

  const msg1 = await received1;
  const msg2 = await received2;

  if (msg1.type !== 'test_broadcast' || msg2.type !== 'test_broadcast') {
    throw new Error('Broadcast not received by all clients');
  }
  console.log('  - Broadcast reaches all clients: PASSED');

  await closeClient(ws1);
  await closeClient(ws2);
}

async function testGenerateClientId() {
  console.log('Testing generateClientId...');

  const id1 = generateClientId();
  const id2 = generateClientId();

  if (!id1.startsWith('client_')) {
    throw new Error('Client ID should start with "client_"');
  }
  console.log('  - Client ID has correct prefix: PASSED');

  if (id1 === id2) {
    throw new Error('Client IDs should be unique');
  }
  console.log('  - Client IDs are unique: PASSED');
}

async function testQueueBroadcast() {
  console.log('Testing queueBroadcast batching...');

  const { ws: ws1 } = await createClientWithWelcome();
  const { ws: ws2 } = await createClientWithWelcome();

  // Collect all messages received within a time window
  function collectMessages(ws, count, timeout = 1000) {
    return new Promise((resolve, reject) => {
      const msgs = [];
      const timer = setTimeout(() => {
        ws.removeAllListeners('message');
        resolve(msgs);
      }, timeout);

      ws.on('message', (data) => {
        try {
          msgs.push(JSON.parse(data.toString()));
        } catch (e) {
          msgs.push(data.toString());
        }
        if (msgs.length >= count) {
          clearTimeout(timer);
          ws.removeAllListeners('message');
          resolve(msgs);
        }
      });
    });
  }

  // Queue multiple messages synchronously — they should be batched into one send
  const collect1 = collectMessages(ws1, 1);
  const collect2 = collectMessages(ws2, 1);

  wss.queueBroadcast({ type: 'batch_test', seq: 1 });
  wss.queueBroadcast({ type: 'batch_test', seq: 2 });
  wss.queueBroadcast({ type: 'batch_test', seq: 3 });

  const msgs1 = await collect1;
  const msgs2 = await collect2;

  // Both clients should receive exactly one WebSocket frame containing a batch
  if (msgs1.length !== 1) {
    throw new Error(`Expected 1 batched frame for ws1, got ${msgs1.length}`);
  }
  if (msgs2.length !== 1) {
    throw new Error(`Expected 1 batched frame for ws2, got ${msgs2.length}`);
  }
  console.log('  - Multiple queued messages coalesced into one frame: PASSED');

  const batch1 = msgs1[0];
  if (batch1.type !== 'batch' || !Array.isArray(batch1.messages) || batch1.messages.length !== 3) {
    throw new Error(`Expected batch with 3 messages, got: ${JSON.stringify(batch1)}`);
  }
  console.log('  - Batch frame contains all queued messages: PASSED');

  const seqs = batch1.messages.map(m => m.seq);
  if (JSON.stringify(seqs) !== JSON.stringify([1, 2, 3])) {
    throw new Error(`Expected seqs [1,2,3], got ${JSON.stringify(seqs)}`);
  }
  console.log('  - Messages preserved in order within batch: PASSED');

  // Test excludeClientId: queue a message excluding ws1's client
  // We need the clientId of ws1 — get it from server clients map
  const clientIds = Array.from(wss.getClients().keys());
  const excludeId = clientIds[clientIds.length - 1]; // ws2's clientId (last connected)

  const collect1b = collectMessages(ws1, 1);
  const collect2b = collectMessages(ws2, 1, 200); // ws2 should not receive

  wss.queueBroadcast({ type: 'exclude_test' }, excludeId);

  const msgs1b = await collect1b;
  const msgs2b = await collect2b;

  if (msgs1b.length !== 1 || msgs1b[0].type !== 'exclude_test') {
    throw new Error('ws1 should receive the message');
  }
  if (msgs2b.length !== 0) {
    throw new Error('ws2 should be excluded from this broadcast');
  }
  console.log('  - excludeClientId respected in queueBroadcast: PASSED');

  await closeClient(ws1);
  await closeClient(ws2);
}

async function runTests() {
  console.log('=== WebSocket Tests ===\n');

  try {
    await startServer();
    console.log(`WebSocket server started on port ${PORT}\n`);

    await testGenerateClientId();
    await testWebSocketConnection();
    await testPingPong();
    await testEcho();
    await testInvalidMessage();
    await testClientTracking();
    await testBroadcast();
    await testQueueBroadcast();

    await stopServer();
    console.log('\n=== All WebSocket tests passed ===');
    process.exit(0);
  } catch (err) {
    await stopServer();
    console.error('\nTEST FAILED:', err.message);
    process.exit(1);
  }
}

runTests();
