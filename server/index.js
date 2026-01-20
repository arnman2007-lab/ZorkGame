const express = require('express');
const http = require('http');
const { createWebSocketServer } = require('./websocket');

const app = express();
const PORT = process.env.PORT || 3000;

// Create HTTP server for both Express and WebSocket
const server = http.createServer(app);

// Create WebSocket server attached to HTTP server
const wss = createWebSocketServer(server);

// Middleware
app.use(express.json());

// Basic routes
app.get('/', (req, res) => {
  res.json({
    name: 'Zork MMORPG',
    version: '1.0.0',
    description: 'A text-based MMORPG set in a medieval fantasy world'
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    websocket: {
      clients: wss.getClientCount()
    }
  });
});

// Start server only if this file is run directly
if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`WebSocket server ready on ws://localhost:${PORT}`);
  });
}

module.exports = { app, server, wss };
