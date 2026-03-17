require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const express = require('express');
const { configure: configureJwt } = require('./utils/jwtHelper');
configureJwt({ secret: process.env.JWT_SECRET });
const db = require('./database');
const { bootstrapFromDb: bootstrapAdmins } = require('./services/adminAuthService');
bootstrapAdmins(db).catch(() => {});
const http = require('http');
const { createWebSocketServer } = require('./websocket');
const { requestLogger, notFoundHandler, errorHandler } = require('./middleware/errorLogger');
const { responseFormatterMiddleware } = require('./utils/responseFormatter');
const { generalLimiter, authLimiter, adminLimiter } = require('./middleware/rateLimiter');
const { csrfMiddleware } = require('./middleware/csrfProtection');
const authRoutes = require('./routes/auth');
const characterRoutes = require('./routes/characters');
const raceRoutes = require('./routes/races');
const classRoutes = require('./routes/classes');
const inventoryRoutes = require('./routes/inventory');
const currencyRoutes = require('./routes/currency');
const auctionRoutes = require('./routes/auction');
const recipeRoutes = require('./routes/recipes');
const partyRoutes = require('./routes/party');
const guildRoutes = require('./routes/guild');
const questRoutes = require('./routes/quest');
const adminRoutes = require('./routes/admin');
const leaderboardRoutes = require('./routes/leaderboard');
const timeRoutes = require('./routes/time');

const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Create HTTP server for both Express and WebSocket
const server = http.createServer(app);

// Create WebSocket server attached to HTTP server
const wss = createWebSocketServer(server);

// Middleware
app.use(express.json());
app.use(requestLogger);
app.use(responseFormatterMiddleware);

// CSRF protection must run before static files so the cookie is set on page loads
app.use(csrfMiddleware);

// Serve static files — HTML files never cached, assets cached 1 hour
app.use(express.static(path.join(__dirname, '..', 'public'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// API routes (with rate limiting)
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/characters', generalLimiter, characterRoutes);
app.use('/api/races', generalLimiter, raceRoutes);
app.use('/api/classes', generalLimiter, classRoutes);
app.use('/api/inventory', generalLimiter, inventoryRoutes);
app.use('/api/currency', generalLimiter, currencyRoutes);
app.use('/api/auction', generalLimiter, auctionRoutes);
app.use('/api/recipes', generalLimiter, recipeRoutes);
app.use('/api/party', generalLimiter, partyRoutes);
app.use('/api/guild', generalLimiter, guildRoutes);
app.use('/api/quest', generalLimiter, questRoutes);
app.use('/api/admin', adminLimiter, adminRoutes);
app.use('/api/leaderboard', generalLimiter, leaderboardRoutes);
app.use('/api/time', generalLimiter, timeRoutes);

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

// Error handling middleware (must be after all routes)
app.use(notFoundHandler);
app.use(errorHandler);

// Start server only if this file is run directly
if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`WebSocket server ready on ws://localhost:${PORT}`);
  });
}

module.exports = { app, server, wss };
