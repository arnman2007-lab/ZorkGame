# Architecture

**Analysis Date:** 2026-02-20

## Pattern Overview

**Overall:** Layered MVC with Express.js backend and WebSocket real-time communication

**Key Characteristics:**
- **Separation of concerns**: Routes → Services → Database layer
- **Middleware-based request processing**: Authentication, response formatting, error handling
- **Stateful in-memory managers**: Session tracking, combat state, party management
- **Service-oriented composition**: ~70+ specialized domain services
- **Real-time messaging**: WebSocket server with client broadcasting
- **In-memory state stores**: Maps for player sessions, character mappings, combat states
- **Transaction support**: Database connection pooling with explicit transaction management

## Layers

**HTTP API Layer:**
- Purpose: Handle incoming HTTP requests and route to business logic
- Location: `server/routes/` (auth.js, characters.js, inventory.js, party.js, auction.js, currency.js, recipes.js, races.js, classes.js)
- Contains: Express Router endpoints with request validation and response formatting
- Depends on: Services, middleware, utilities, database
- Used by: Client applications (REST API consumers)

**WebSocket Layer:**
- Purpose: Maintain real-time connections and broadcast events to connected clients
- Location: `server/websocket.js`
- Contains: WebSocket.Server wrapper, client tracking, message handling, broadcast utilities
- Depends on: http.Server (shared with Express)
- Used by: Real-time game state updates, chat, combat notifications

**Middleware Layer:**
- Purpose: Cross-cutting concerns for all requests
- Location: `server/middleware/`
- Contains:
  - `authMiddleware.js`: JWT token verification, user injection into requests
  - `errorLogger.js`: Request logging, 404 handling, global error handling
- Depends on: JWT utilities, response formatter
- Used by: All routes

**Services Layer:**
- Purpose: Business logic for game domains (combat, inventory, trading, parties, etc.)
- Location: `server/services/` (~70+ files)
- Contains: Domain-specific logic that coordinates database operations and state management
- Depends on: Database module, utilities
- Used by: Routes, other services (composition), commands

**Command Layer:**
- Purpose: Parse and handle player text commands (in-game console)
- Location: `server/commands/`
- Contains: ~30 command handlers (look, take, drop, attack, craft, party commands, etc.)
- Depends on: Services, database
- Used by: Would be invoked by WebSocket message handler or future game loop

**Utilities Layer:**
- Purpose: Reusable helpers and common patterns
- Location: `server/utils/`
- Contains:
  - `jwtHelper.js`: Token generation, verification, configuration
  - `passwordHasher.js`: bcrypt-based password hashing
  - `responseFormatter.js`: Standard response envelope formatting with error codes
  - `tokenBlacklist.js`: Logout token tracking
  - `profanityFilter.js`: Content validation
  - `movementParser.js`: Parse movement commands
  - `mapGenerator.js`: Procedural map generation
- Depends on: External libraries (jsonwebtoken, bcrypt, ws)
- Used by: Routes, middleware, services

**Database Layer:**
- Purpose: Connection pooling, query execution, transaction management
- Location: `server/database.js`
- Contains: MySQL connection pool, query/queryOne methods, transaction wrapper
- Depends on: mysql2/promise
- Used by: All services and routes

**Configuration Layer:**
- Purpose: Environment variable validation and access
- Location: `server/config.js`
- Contains: getEnv(), getEnvInt(), getEnvBool() with defaults and validation
- Depends on: dotenv
- Used by: Startup scripts, database initialization

## Data Flow

**User Registration/Login Flow:**

1. Client POST → `server/routes/auth.js` /register or /login endpoint
2. Route validates input → calls password utilities
3. Route executes database query for user lookup/creation
4. Route calls `jwtHelper.generateUserToken()` for JWT
5. Route returns `responseFormatter.success()` with token
6. Client stores token, uses in Authorization header for future requests

**Character Actions (Combat/Movement/Inventory):**

1. Client sends WebSocket message or HTTP request with characterId + action
2. Request passes through `authMiddleware.authenticate` → attaches user to req
3. Route handler validates ownership of character via `db.queryOne()`
4. Route calls domain service (e.g., `combatStateManager.attackTarget()`, `inventoryService.getInventory()`)
5. Service performs business logic:
   - Reads/validates game state from database or in-memory maps
   - Modifies state (updates maps, calculates results)
   - Writes changes to database via `db.query()` or `db.transaction()`
6. Service returns result object with success flag and data
7. Route applies `responseFormatter` → sends response
8. If real-time update needed: route calls `wss.broadcast()` to notify other players

**Party Management Flow:**

1. Client POST /api/party to create → `partyService.createParty()`
2. Service checks in-memory party map: `parties.get(leaderId)`
3. If creation succeeds, stores in memory: `parties.set(leaderId, partyData)`
4. Also stores character→party mapping: `characterToParty.set(characterId, leaderId)`
5. Returns party object with members list
6. When inviting: `partyService.inviteCharacter()` updates in-memory state + database
7. On character disconnect: `partyService` cleans up memory maps

**State Management:**

**In-Memory State** (real-time, fast access):
- `playerSessionManager.js`: Active sessions map (userId → session data)
- `combatStateManager.js`: Active combats map (combatId → combat state)
- `partyService.js`: Party memberships (leaderId → party, characterId → leaderId)
- `playerPositionTracker.js`: Character locations (characterId → location)

**Database State** (persistent):
- Users, characters, inventory, items, locations, maps
- Combat logs, chat history, trades, auctions
- Skill data, equipment, quest progress

## Key Abstractions

**Response Formatting:**
- Purpose: Standardized API response envelopes
- Examples: `server/utils/responseFormatter.js`
- Pattern: All routes use `res.success()`, `res.error()`, `res.validationError()` middleware methods
- Standardizes status, error codes, validation details across all endpoints

**Service Pattern:**
- Purpose: Encapsulate business logic with clear inputs/outputs
- Examples: `server/services/inventoryService.js`, `server/services/partyService.js`
- Pattern: Export functions like `getInventory(characterId, userId)` → returns `{ error, ...data }` or `{ success, data }`
- Enables composition: services call other services

**State Manager Pattern:**
- Purpose: Manage complex in-memory state with event listeners
- Examples: `server/services/combatStateManager.js`, `server/services/playerSessionManager.js`
- Pattern: Maintains Maps for state storage, exports setter/getter/query functions
- Enables coordination: emits events that other subsystems can listen to

**Authentication Decorator Pattern:**
- Purpose: Protect routes requiring user authentication
- Examples: `server/middleware/authMiddleware.js`
- Pattern: Middleware `authenticate` extracts token from header, validates, injects `req.user`
- Enables: All downstream services access `req.user.id` safely

## Entry Points

**Server Entry:**
- Location: `server/index.js`
- Triggers: `npm start` or direct execution
- Responsibilities:
  - Initialize Express app
  - Create HTTP server
  - Attach WebSocket server
  - Mount all route handlers and middleware
  - Start listening on PORT

**Database Migrations:**
- Location: `database/migrate.js`
- Triggers: `npm run migrate`
- Responsibilities:
  - Create migrations tracking table
  - Scan `/migrations/` for .sql files
  - Execute unapplied migrations in order
  - Record applied migrations

**WebSocket Client Connection:**
- Location: `server/websocket.js` → `wss.on('connection')`
- Triggers: Client establishes WebSocket connection to ws://host:port
- Responsibilities:
  - Assign unique clientId
  - Track in clients map
  - Send connection confirmation
  - Register message handler
  - Handle disconnect/cleanup

## Error Handling

**Strategy:** Express global error handler with middleware-based validation

**Patterns:**

**Route-level validation:**
- Check input early (type, range, format)
- Return specific HTTP status codes via `res.validationError()` (400)
- Include field-specific error details

**Database error catching:**
```javascript
try {
  const results = await db.query(sql);
} catch (err) {
  // db.js wraps error with code, sqlState, sqlMessage
  // Route decides to log or rethrow
  return res.error('Database error', { code: 'DATABASE_ERROR' }, 500);
}
```

**Authentication errors:**
- `isBlacklisted(token)` → 401 "Token invalidated"
- `verifyToken(token)` throw on expiry → 401 with expiredAt
- Missing header → 401 "No token provided"

**Service error objects:**
- Services return `{ error, code }` for expected failures
- Routes inspect and map to appropriate HTTP status
- Allows services to be reusable across REST/WebSocket

**Global error handler:**
- Location: `server/middleware/errorLogger.js` → `errorHandler` middleware
- Catches unhandled errors from route handlers
- Returns 500 with safe error message (no stack traces to client)

## Cross-Cutting Concerns

**Logging:** `requestLogger` in errorLogger.js logs method, path, status for all requests. Services log state changes to console in development.

**Validation:**
- Username: 3-50 chars, alphanumeric + underscore
- Email: Basic regex validation
- Character names: 2-50 chars, letters/numbers/spaces/apostrophes/hyphens
- Profanity: `checkProfanity()` utility on names
- Type checking: `typeof`, `isNaN()`, `Number.isInteger()` in routes

**Authentication:**
- JWT stored in Authorization header as Bearer token
- Verified on every protected route
- Can be blacklisted for logout
- User attached to request object for downstream access

**Response Standardization:**
- All responses use `{ status, data/error, message?, meta? }`
- Error responses include `code` (enum from ErrorCodes)
- Validation errors include field-specific `details`
- Pagination includes `meta.pagination` with page, limit, total, hasNext

---

*Architecture analysis: 2026-02-20*
