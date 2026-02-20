# External Integrations

**Analysis Date:** 2026-02-20

## APIs & External Services

**None detected** - This codebase does not integrate with external APIs or SaaS platforms.

## Data Storage

**Databases:**
- MySQL 5.7+ (required)
  - Connection: Environment variables `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
  - Client: mysql2 with promise-based connection pooling
  - Pool configuration: 10 max connections, keep-alive enabled
  - Location: `server/database.js` contains connection pool and query helpers

**File Storage:**
- Local filesystem only - No external cloud storage (S3, Azure Blob, etc.)

**Caching:**
- Token blacklist (in-memory) - Located in `server/utils/tokenBlacklist.js`
- None other detected

## Authentication & Identity

**Auth Provider:**
- Custom JWT-based authentication
- Implementation approach:
  - Password hashing: bcrypt (6.0.0) - See `server/utils/passwordHasher.js`
  - Token generation: jsonwebtoken (9.0.3) - See `server/utils/jwtHelper.js`
  - Token blacklisting: In-memory set for logout handling - See `server/utils/tokenBlacklist.js`
  - Auth middleware: `server/middleware/authMiddleware.js`

**Token Details:**
- Access tokens: Default 24h expiration (configurable via `JWT_EXPIRES_IN`)
- Refresh tokens: Default 7d expiration
- Algorithm: HS256 (HMAC-SHA256)
- Issuer: "zork-mmorpg"
- Secret configured via `JWT_SECRET` environment variable

**User Registration:**
- POST `/api/auth/register` - Creates new user accounts
- Email and username uniqueness enforced in database
- Password strength validation (minimum 8 chars, configurable)

**User Login:**
- POST `/api/auth/login` - Accepts username or email
- Returns user object and token on success

**Logout:**
- POST `/api/auth/logout` - Invalidates token by adding to blacklist

**Token Refresh:**
- POST `/api/auth/refresh` - Issues new access token using refresh token

## Monitoring & Observability

**Error Tracking:**
- None detected (no Sentry, Rollbar, etc.)

**Logs:**
- Console-based logging only
- Error logging middleware: `server/middleware/errorLogger.js`
- Request logging: `requestLogger` middleware
- Debug flag: `DEBUG` environment variable

**Health Check:**
- GET `/health` endpoint available at `server/index.js` (line 50)
- Returns status, uptime, and WebSocket client count

## CI/CD & Deployment

**Hosting:**
- Not deployed - Development/local only
- Ready for deployment to any Node.js-capable host

**CI Pipeline:**
- None configured (no GitHub Actions, GitLab CI, Jenkins, etc.)

**Database Migrations:**
- Manual runner: `npm run migrate`
- Executes SQL files from `database/migrations/` directory
- Tracks applied migrations in `_migrations` table

## WebSocket Communication

**Real-time Transport:**
- WebSocket server: ws 8.19.0 library
- Attached to HTTP server at same host/port
- Location: `server/websocket.js`

**WebSocket Message Types:**
- `ping` - Connectivity check
- `pong` - Ping response
- `echo` - Echo test
- `ack` - Generic acknowledgment

**WebSocket Methods:**
- `wss.broadcast(message, excludeClientId)` - Send to all clients
- `wss.sendToClient(clientId, message)` - Send to specific client
- `wss.getClients()` - Get connected clients map
- `wss.getClientCount()` - Get count of connected clients

**Game-Specific WebSocket Services:**
- Chat broadcasting: `server/services/chatBroadcastService.js` (uses WebSocket for real-time chat)
- Party notifications: `server/services/partyExperienceService.js` (broadcasts party-related updates)
- Combat broadcasting: `server/services/combatResultBroadcaster.js` (broadcasts combat results)
- Item updates: `server/services/itemSpawningService.js` (broadcasts item spawns)
- Movement: Uses WebSocket for location broadcasts

## Environment Configuration

**Required env vars:**
- `DB_HOST` - MySQL server hostname/IP
- `DB_USER` - MySQL user for database connection
- `DB_NAME` - MySQL database name
- `JWT_SECRET` - Secret string for JWT signing (minimum 32 chars recommended)

**Optional env vars (with defaults):**
- `DB_PASSWORD` - MySQL password (default: empty string)
- `PORT` - Server port (default: 3000)
- `NODE_ENV` - Environment mode: "development", "production", "test" (default: "development")
- `JWT_EXPIRES_IN` - Access token expiration format (default: "24h")
- `DEBUG` - Enable debug logging (default: false)
- `MAX_CHARACTERS_PER_ACCOUNT` - Maximum characters per player (default: 5)

**Secrets location:**
- `.env` file in project root (listed in `.gitignore`)
- Template provided: `.env.example`

**Configuration loading:**
- Entry point: `server/config.js`
- Validates required variables on startup
- Provides helper functions: `getEnv()`, `getEnvInt()`, `getEnvBool()`

## Webhooks & Callbacks

**Incoming:**
- None detected

**Outgoing:**
- None detected

---

*Integration audit: 2026-02-20*
