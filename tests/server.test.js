/**
 * Server Tests
 * Validates Express server setup and basic routes
 */

const http = require('http');
const WebSocket = require('ws');

const { app, server: mainServer, wss } = require('../server/index.js');

let server;
const PORT = 3999; // Use non-standard port for testing

function startServer() {
  return new Promise((resolve) => {
    server = app.listen(PORT, () => {
      resolve();
    });
  });
}

function stopServer() {
  return new Promise((resolve) => {
    if (server) {
      server.close(() => {
        resolve();
      });
    } else {
      resolve();
    }
  });
}

function makeRequest(path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: PORT,
        path: path,
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve({ status: res.statusCode, body: json });
          } catch (e) {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function testRootRoute() {
  console.log('Testing GET / route...');
  const response = await makeRequest('/');

  if (response.status !== 200) {
    throw new Error(`Expected status 200, got ${response.status}`);
  }
  console.log('  - Status 200: PASSED');

  if (!response.body.name) {
    throw new Error('Response missing "name" field');
  }
  console.log('  - Response has "name" field: PASSED');

  if (!response.body.version) {
    throw new Error('Response missing "version" field');
  }
  console.log('  - Response has "version" field: PASSED');

  if (!response.body.description) {
    throw new Error('Response missing "description" field');
  }
  console.log('  - Response has "description" field: PASSED');
}

async function testHealthRoute() {
  console.log('Testing GET /health route...');
  const response = await makeRequest('/health');

  if (response.status !== 200) {
    throw new Error(`Expected status 200, got ${response.status}`);
  }
  console.log('  - Status 200: PASSED');

  if (response.body.status !== 'ok') {
    throw new Error(`Expected status "ok", got "${response.body.status}"`);
  }
  console.log('  - Status is "ok": PASSED');

  if (!response.body.timestamp) {
    throw new Error('Response missing "timestamp" field');
  }
  console.log('  - Response has "timestamp" field: PASSED');

  if (typeof response.body.uptime !== 'number') {
    throw new Error('Response missing or invalid "uptime" field');
  }
  console.log('  - Response has "uptime" field: PASSED');
}

async function runTests() {
  console.log('=== Server Tests ===\n');

  try {
    await startServer();
    console.log(`Server started on port ${PORT}\n`);

    await testRootRoute();
    await testHealthRoute();

    await stopServer();
    console.log('\n=== All server tests passed ===');
    process.exit(0);
  } catch (err) {
    await stopServer();
    console.error('\nTEST FAILED:', err.message);
    process.exit(1);
  }
}

runTests();
