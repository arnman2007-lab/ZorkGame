# Technology Stack

**Analysis Date:** 2026-02-20

## Languages

**Primary:**
- JavaScript (Node.js) - All server and test code

## Runtime

**Environment:**
- Node.js - No specific version pinned (check `package.json` for currently installed version)

**Package Manager:**
- npm - Configured with `package-lock.json` present

## Frameworks

**Core:**
- Express 5.2.1 - RESTful API server framework
- ws 8.19.0 - WebSocket server for real-time communication

**Testing:**
- Node.js built-in test capabilities - Custom test runners using Node.js (no Jest or Vitest configured)

**Build/Dev:**
- nodemon 3.1.11 - Automatic server restart on file changes during development

## Key Dependencies

**Critical:**
- mysql2 3.16.1 - MySQL database driver with promise-based API
- jsonwebtoken 9.0.3 - JWT token generation and verification for authentication
- bcrypt 6.0.0 - Password hashing and verification
- dotenv 17.2.3 - Environment variable loading from `.env` files

**Infrastructure:**
- None detected (no external cloud providers, no ORM)

## Configuration

**Environment:**
- dotenv for loading configuration from `.env` file
- Required variables defined in `server/config.js`:
  - `DB_HOST` - MySQL host
  - `DB_USER` - MySQL user
  - `DB_NAME` - MySQL database name
  - `JWT_SECRET` - Secret key for JWT signing

- Optional variables with defaults:
  - `DB_PASSWORD` - MySQL password (defaults to empty)
  - `PORT` - Server port (defaults to 3000)
  - `NODE_ENV` - Environment mode (defaults to 'development')
  - `MAX_CHARACTERS_PER_ACCOUNT` - Max characters per player account (defaults to 5)
  - `DEBUG` - Debug logging flag (defaults to false)
  - `JWT_EXPIRES_IN` - JWT token expiration (defaults to '24h')

**Build:**
- No webpack, Vite, or bundler configured
- Direct Node.js execution via:
  - `npm start` - Runs `node server/index.js`
  - `npm run dev` - Runs `nodemon server/index.js` (watches for changes)
  - `npm test` - Runs all test files sequentially
  - `npm run migrate` - Runs `node database/migrate.js`

## Platform Requirements

**Development:**
- Node.js runtime
- MySQL 5.7+ server (for database)
- npm (comes with Node.js)

**Production:**
- Node.js runtime
- MySQL 5.7+ database server
- Environment variables configured (at minimum: `DB_HOST`, `DB_USER`, `DB_NAME`, `JWT_SECRET`)

## API Format

**Request/Response:**
- JSON format exclusively
- Express middleware: `express.json()` for request parsing
- Custom response formatter middleware in `server/utils/responseFormatter.js`

## Database

**Type:** MySQL
**Connection:** mysql2 promise pool with:
- Connection limit: 10
- Keep-alive enabled
- Connection pooling with queue management

**Migrations:**
- Manual SQL migration system in `database/migrate.js`
- Migrations tracked in `_migrations` table
- Migration files stored in `database/migrations/` (numbered 001+ prefixed)

---

*Stack analysis: 2026-02-20*
