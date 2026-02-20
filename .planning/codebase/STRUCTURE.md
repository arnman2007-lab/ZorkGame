# Codebase Structure

**Analysis Date:** 2026-02-20

## Directory Layout

```
ZorkStyleGame/
├── server/
│   ├── index.js                 # Express app and server initialization
│   ├── websocket.js             # WebSocket server setup and client management
│   ├── database.js              # MySQL connection pool and query helpers
│   ├── config.js                # Environment variable loading and validation
│   │
│   ├── routes/                  # HTTP API endpoints (Express routers)
│   │   ├── auth.js              # /api/auth - registration, login, logout
│   │   ├── characters.js        # /api/characters - character CRUD
│   │   ├── races.js             # /api/races - race selection
│   │   ├── classes.js           # /api/classes - class selection
│   │   ├── inventory.js         # /api/inventory - item management
│   │   ├── currency.js          # /api/currency - money/balance
│   │   ├── auction.js           # /api/auction - trading system
│   │   ├── recipes.js           # /api/recipes - crafting recipes
│   │   └── party.js             # /api/party - party creation/management
│   │
│   ├── middleware/              # Cross-cutting request processing
│   │   ├── authMiddleware.js    # JWT verification, user injection
│   │   └── errorLogger.js       # Request logging, 404, global error handling
│   │
│   ├── services/                # Business logic layer (~70+ files)
│   │   # Core game mechanics
│   │   ├── combatStateManager.js        # Combat state transitions
│   │   ├── combatInitiationService.js   # Starting combat
│   │   ├── damageCalculationService.js  # Combat math
│   │   ├── turnOrderCalculator.js       # Initiative, turn tracking
│   │   ├── combatResultBroadcaster.js   # Notify about combat results
│   │   ├── combatLogService.js          # Combat history
│   │   ├── skillCombatService.js        # Skill-based attacks
│   │   ├── specialAbilityService.js     # Class abilities
│   │   │
│   │   # Movement and location
│   │   ├── locationService.js           # Location data, connections
│   │   ├── playerPositionService.js     # Character location tracking
│   │   ├── playerPositionTracker.js     # In-memory position map
│   │   ├── visibilityService.js         # What players can see
│   │   ├── movementBroadcastService.js  # Notify of movement
│   │   │
│   │   # Inventory and items
│   │   ├── inventoryService.js          # Item management
│   │   ├── itemSpawningService.js       # Generate items
│   │   ├── itemPropertiesParser.js      # Parse item stats
│   │   ├── equipmentService.js          # Equip/unequip logic
│   │   ├── itemUseService.js            # Use consumables
│   │   ├── durabilityService.js         # Item wear/tear
│   │   ├── lootDropService.js           # NPC drops
│   │   │
│   │   # Character progression
│   │   ├── experienceGainService.js     # Award XP
│   │   ├── experienceBoostService.js    # Multipliers/bonuses
│   │   ├── levelUpHandler.js            # Level up logic
│   │   ├── levelUpNotificationService.js  # Announce level up
│   │   ├── levelMilestoneRewardsService.js # Rewards at milestones
│   │   ├── levelRequirementCurve.js     # XP curve calculation
│   │   ├── skillExperienceService.js    # Skill XP
│   │   ├── skillTrainingService.js      # Skill training
│   │   ├── skillMasteryService.js       # Skill mastery
│   │   ├── skillDecayService.js         # Skill decay
│   │   ├── skillValidationService.js    # Skill checks
│   │   ├── statRerollService.js         # Stat reroll
│   │   ├── statPointAllocationService.js  # Assign stat points
│   │   │
│   │   # Crafting
│   │   ├── craftingSuccessService.js    # Craft success/failure
│   │   ├── craftingExperienceService.js # Crafting XP
│   │   ├── craftedItemQualityService.js # Item quality tiers
│   │   ├── craftingTimeDelayService.js  # Craft duration
│   │   ├── materialConsumptionService.js  # Use materials
│   │   ├── batchCraftingService.js      # Mass crafting
│   │   │
│   │   # Trading and economy
│   │   ├── tradeInitiationService.js    # Start trade
│   │   ├── tradeOfferService.js         # Make offers
│   │   ├── tradeAcceptanceService.js    # Accept trade
│   │   ├── tradeValidationService.js    # Validate trade
│   │   ├── tradeCompletionService.js    # Execute trade
│   │   ├── tradeCancellationService.js  # Cancel trade
│   │   ├── tradeLogService.js           # Trade history
│   │   ├── currencyService.js           # Money totals
│   │   ├── currencyTransactionService.js  # Money transfers
│   │   ├── currencyExchange.js          # Currency conversion
│   │   ├── currencyLootService.js       # Money from loot
│   │   │
│   │   # Shops and auctions
│   │   ├── shopInventoryService.js      # Shop stock
│   │   ├── shopStockRefreshService.js   # Restock logic
│   │   ├── shopReputationService.js     # Vendor reputation
│   │   ├── auctionService.js            # Auction system
│   │   ├── auctionNotificationService.js  # Auction events
│   │   │
│   │   # Death and respawn
│   │   ├── deathHandlerService.js       # Character death
│   │   ├── deathPenaltyService.js       # Death penalties (XP loss, etc.)
│   │   ├── respawnService.js            # Respawn logic
│   │   ├── respawnLocationService.js    # Where to respawn
│   │   ├── corpseService.js             # Corpse management
│   │   ├── innAssignmentService.js      # Inn binding
│   │   │
│   │   # Party system
│   │   ├── partyService.js              # Party CRUD
│   │   ├── partyExperienceService.js    # XP sharing
│   │   │
│   │   # Chat and social
│   │   ├── chatBroadcastService.js      # Message broadcasting
│   │   │
│   │   # Session and state
│   │   ├── playerSessionManager.js      # Track logged-in players
│   │   ├── playerActionQueue.js         # Queue actions per player
│   │   ├── stateSyncService.js          # Keep clients in sync
│   │   ├── autoSaveService.js           # Auto-save character state
│   │   │
│   │   # Utilities
│   │   ├── gracefulShutdownHandler.js   # Clean shutdown
│   │   └── mapGenerator.js (in utils/)  # Procedural generation
│   │
│   ├── commands/                # Text command handlers (~30 files)
│   │   ├── lookCommand.js       # Look at surroundings
│   │   ├── examineCommand.js    # Examine objects
│   │   ├── moveCommand.js       # Movement (implicit in routes)
│   │   ├── takeCommand.js       # Pick up items
│   │   ├── dropCommand.js       # Drop items
│   │   ├── inventoryCommand.js  # Show inventory
│   │   ├── useCommand.js        # Use item
│   │   ├── equipCommand.js      # Equip item
│   │   ├── attackCommand.js     # Start combat
│   │   ├── defendCommand.js     # Defensive stance
│   │   ├── fleeCommand.js       # Flee combat
│   │   ├── skillsCommand.js     # View skills
│   │   ├── statsCommand.js      # View stats
│   │   ├── moneyCommand.js      # View balance
│   │   ├── listCommand.js       # Shop listings
│   │   ├── buyCommand.js        # Purchase item
│   │   ├── sellCommand.js       # Sell item
│   │   ├── craftCommand.js      # Start crafting
│   │   ├── recipesCommand.js    # View recipes
│   │   ├── partyCommand.js      # Party management
│   │   ├── partyChatCommand.js  # Party chat
│   │   ├── whisperCommand.js    # Private message
│   │   ├── sayCommand.js        # Talk in local area
│   │   ├── shoutCommand.js      # Shout to region
│   │   ├── globalCommand.js     # Global chat
│   │   ├── historyCommand.js    # Chat history
│   │   ├── respawnCommand.js    # Respawn character
│   │   ├── combatLogCommand.js  # Combat history
│   │   ├── combatItemUseCommand.js    # Use item in combat
│   │   ├── specialAbilityCommand.js   # Use special ability
│   │   └── buyCommand.js, sellCommand.js, etc.
│   │
│   └── utils/                  # Utilities and helpers
│       ├── jwtHelper.js        # Token generation/verification
│       ├── passwordHasher.js   # bcrypt password hashing
│       ├── responseFormatter.js  # API response formatting
│       ├── tokenBlacklist.js   # Track logged-out tokens
│       ├── profanityFilter.js  # Content filtering
│       ├── movementParser.js   # Parse movement input
│       └── mapGenerator.js     # Procedural maps
│
├── database/
│   ├── migrate.js              # Migration runner
│   └── migrations/             # SQL migration files
│       ├── 001_create_users_table.sql
│       ├── 002_create_characters_table.sql
│       ├── 003_create_maps_table.sql
│       ├── ...
│       └── 025+ more migrations
│
├── tests/                      # Test files (co-located by name)
│   ├── schema.test.js
│   ├── server.test.js
│   ├── websocket.test.js
│   ├── auth.test.js
│   ├── characters.test.js
│   ├── combatStateManager.test.js
│   └── ... (~100+ test files)
│
├── .planning/
│   └── codebase/               # This codebase documentation
│       ├── ARCHITECTURE.md
│       ├── STRUCTURE.md
│       ├── CONVENTIONS.md (future)
│       ├── TESTING.md (future)
│       ├── STACK.md (future)
│       ├── INTEGRATIONS.md (future)
│       └── CONCERNS.md (future)
│
├── package.json                # Dependencies: express, mysql2, ws, bcrypt, jsonwebtoken
├── .env                        # Environment variables (not committed)
├── .env.example                # Example .env template
├── server/index.js             # Server entry point
└── database/migrate.js         # Migration entry point
```

## Directory Purposes

**server/**
- Purpose: All backend application code
- Contains: Routes, services, middleware, utilities, WebSocket handler
- Key files: `index.js` (entry point), `database.js` (data access), `websocket.js` (real-time)

**server/routes/**
- Purpose: HTTP API endpoint definitions
- Contains: Express Router handlers, request validation, response handling
- Key files: `auth.js` (authentication), `characters.js` (character management), `party.js` (party system)
- Pattern: Each file exports `router` from `express.Router()` mounted in `index.js`

**server/services/**
- Purpose: Domain-specific business logic
- Contains: Functions that implement game mechanics, database operations, state management
- Key files: Services for major systems (combat, inventory, crafting, parties)
- Pattern: Export named functions that accept parameters and return result objects

**server/middleware/**
- Purpose: Request processing interceptors
- Contains: Authentication logic, error handling, request logging
- Key files: `authMiddleware.js` (JWT verification), `errorLogger.js` (logging)
- Pattern: Express middleware functions called before route handlers

**server/utils/**
- Purpose: Cross-cutting utilities and helpers
- Contains: JWT handling, password hashing, response formatting, parsing
- Key files: `jwtHelper.js`, `responseFormatter.js`, `mapGenerator.js`
- Pattern: Utility modules exported as object with related functions

**server/commands/**
- Purpose: Parse and execute text-based player commands
- Contains: Command recognition, parsing, and execution logic
- Key files: `lookCommand.js`, `attackCommand.js`, `craftCommand.js`
- Pattern: Each file exports functions like `isXCommand()`, `parseXCommand()`, `executeX()`

**database/**
- Purpose: Database schema versioning and migrations
- Contains: SQL migration files and migration runner script
- Key files: `migrate.js` (runs migrations), numbered .sql files
- Pattern: Sequential migrations, tracked in `_migrations` table

**tests/**
- Purpose: Unit and integration tests
- Contains: Test suites for each service and route
- Naming: `[module].test.js` co-located with test for that module
- Pattern: Node.js native testing or simple assertion helpers

**.planning/codebase/**
- Purpose: Architecture and code reference documentation
- Contains: ARCHITECTURE.md, STRUCTURE.md, CONVENTIONS.md, TESTING.md, etc.
- Generated by: GSD mapping commands, consumed by planning and execution phases

## Key File Locations

**Entry Points:**
- `server/index.js`: Main server initialization and route mounting
- `database/migrate.js`: Database schema setup script

**Configuration:**
- `server/config.js`: Environment variable management
- `.env`: Runtime configuration (not committed)
- `package.json`: Dependencies and scripts

**Core Logic:**
- `server/database.js`: Database connection pool and query interface
- `server/middleware/authMiddleware.js`: Authentication and authorization
- `server/utils/responseFormatter.js`: Standardized API response format

**Real-time Communication:**
- `server/websocket.js`: WebSocket server, client management, broadcasting

**Game Mechanics:**
- `server/services/combatStateManager.js`: Combat state machine
- `server/services/inventoryService.js`: Item management
- `server/services/partyService.js`: Party system
- `server/services/experienceGainService.js`: XP and leveling

**Testing:**
- `tests/`: All test files with `.test.js` suffix
- Run via `npm test` (executes all) or `npm run test:[module]` (specific)

## Naming Conventions

**Files:**
- Routes: `camelCase.js` in `routes/` (e.g., `auth.js`, `characters.js`, `party.js`)
- Services: `camelCaseService.js` in `services/` (e.g., `inventoryService.js`, `combatStateManager.js`)
- Commands: `camelCaseCommand.js` in `commands/` (e.g., `lookCommand.js`, `attackCommand.js`)
- Middleware: `camelCase.js` in `middleware/` (e.g., `authMiddleware.js`)
- Utils: `camelCase.js` in `utils/` (e.g., `jwtHelper.js`)
- Tests: `[subject].test.js` in `tests/` (e.g., `auth.test.js`)
- Migrations: `NNN_description.sql` numbered sequentially

**Directories:**
- Lowercase plural nouns: `routes/`, `services/`, `commands/`, `middleware/`, `utils/`
- Lowercase singular: `database/`, `tests/` (or plural)

**Functions:**
- Camel case: `getInventory()`, `verifyPassword()`, `createParty()`
- Predicate functions: `isLookCommand()`, `validateEmail()`
- Service functions follow pattern: `functionNameService.js` exports multiple functions
- Constants: UPPERCASE_WITH_UNDERSCORES (e.g., `COMBAT_STATES`, `ERROR_CODES`)

**Variables:**
- Camel case: `userId`, `characterId`, `partyMembers`
- In-memory Maps: `camelCaseMap` (e.g., `sessionsMap`, `combatsMap`)
- Objects describing state: `camelCase` (e.g., `partyData`, `combatState`)

## Where to Add New Code

**New Feature (e.g., guilds system):**
- Primary code: `server/services/guildService.js` (CRUD and logic)
- Routes: `server/routes/guilds.js` with endpoints like POST /api/guilds, GET /api/guilds/:id
- Commands: `server/commands/guildCommand.js` for in-game "guild" text commands
- Tests: `tests/guildService.test.js` and `tests/guilds.test.js`
- Migrations: `database/migrations/NNN_create_guilds_table.sql`

**New Game Mechanic (e.g., fishing skill):**
- Service: `server/services/fishingService.js` with core logic
- Support services: `server/services/fishingExperienceService.js` for XP gains
- Command: `server/commands/fishCommand.js` for "fish" text input
- Compose into existing flows:
  - Add XP gain to `experienceGainService.js`
  - Add skill to `skillTrainingService.js`
  - Add item rewards to `itemSpawningService.js`

**New Endpoint:**
- Route file: `server/routes/[resource].js` with Express Router
- Middleware: Use `authenticate` middleware for auth-required endpoints
- Response: Use `res.success()`, `res.error()`, `res.validationError()` from responseFormatter
- Service call: Invoke appropriate service function, handle error response object
- Mount: Add `app.use('/api/[resource]', require('./routes/[resource]'))` in `server/index.js`

**New Command Handler:**
- File: `server/commands/[name]Command.js`
- Export: `isXCommand(input)`, `parseXCommand(input)`, `executeX(params)`
- Validation: Check character ownership, game state validity
- Database: Call services, not db directly
- WebSocket: Use `wss.broadcast()` if action affects others

**Utilities/Helpers:**
- Shared helpers: `server/utils/[feature].js` (e.g., `itemParser.js`)
- Format: Export object with related functions
- Usage: Imported by services and routes as needed
- Pattern: Pure functions with no side effects where possible

## Special Directories

**node_modules/:**
- Purpose: NPM dependencies (gitignored)
- Generated: By `npm install`
- Committed: No, lockfile (package-lock.json) is committed

**database/migrations/:**
- Purpose: SQL schema migrations
- Generated: By developers, applied by `npm run migrate`
- Committed: Yes, with sequential numbering
- Applied once per environment, tracked in `_migrations` table

**.planning/codebase/:**
- Purpose: Architecture and code documentation
- Generated: By GSD mapping commands
- Committed: Yes, consumed by planning and execution phases
- Used by: `/gsd:plan-phase` and `/gsd:execute-phase` commands

**.env:**
- Purpose: Environment variables for local development
- Generated: Copy from `.env.example` and fill with local values
- Committed: No, gitignored to protect secrets
- Contents: DB_HOST, DB_USER, DB_PASSWORD, JWT_SECRET, PORT, etc.

---

*Structure analysis: 2026-02-20*
