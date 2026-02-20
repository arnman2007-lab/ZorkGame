# Coding Conventions

**Analysis Date:** 2026-02-20

## Naming Patterns

**Files:**
- Service files: `camelCaseService.js` (e.g., `raceService.js`, `inventoryService.js`)
- Command files: `camelCaseCommand.js` (e.g., `takeCommand.js`, `dropCommand.js`)
- Middleware: `camelCase.js` (e.g., `authMiddleware.js`)
- Utilities: `camelCase.js` (e.g., `passwordHasher.js`, `jwtHelper.js`, `responseFormatter.js`)
- Tests: `camelCase.test.js` matching source file name (e.g., `passwordHasher.test.js` for `passwordHasher.js`)
- Constants/arrays in files: `UPPER_SNAKE_CASE` (e.g., `TAKE_ALIASES`, `DROP_PREFIXES`, `NOTIFICATION_TYPES`)

**Functions:**
- Regular functions: `camelCase` (e.g., `getAllRaces`, `parseRaceData`, `isTakeCommand`)
- Async functions: `camelCase` with `async` keyword (e.g., `async function hashPassword(password)`)
- Helper/internal functions: `camelCase` (no underscore prefix convention)
- Getter/setter patterns: `get[Name]`, `set[Name]` (e.g., `getSaltRounds()`, `getConfig()`)
- Validation/check functions: `is[Thing]` or `validate[Thing]` (e.g., `isTakeCommand()`, `validatePassword()`)
- Factory/create functions: `create[Thing]` (e.g., `createAuctionWonNotification()`)

**Variables:**
- Mutable state: `camelCase` (e.g., `characterToClient`, `pendingNotifications`)
- Constants/configs: `UPPER_SNAKE_CASE` (e.g., `DEFAULT_SALT_ROUNDS`, `DEFAULT_CONFIG`, `COMBAT_STATES`)
- Destructured parameters: `camelCase` (e.g., `{ characterId, clientId }`)
- Loop counters: `i`, `j`, `k` (standard convention in test/utility code)

**Types/Objects:**
- Class-like objects: PascalCase for constructor patterns (rarely used; module.exports preferred)
- Response status enums: `PascalCase` or `UPPER_SNAKE_CASE` (e.g., `ResponseStatus`, `ErrorCodes`)
- Database column mappings: camelCase in JavaScript, snake_case in SQL queries (e.g., `stat_bonuses_json` → `statBonuses`)

## Code Style

**Formatting:**
- No ESLint or Prettier configuration detected
- 2-space indentation (observed throughout codebase)
- Semicolons required (consistent usage across all files)
- Line length: No strict limit enforced; lines observed up to ~100 characters

**Linting:**
- No linting configuration found (.eslintrc, ESLint config not present)
- No automated formatting tool configured
- Manual code review recommended for style consistency

## Import Organization

**Order:**
1. Core Node.js modules (e.g., `require('fs')`, `require('http')`, `require('assert')`)
2. Third-party packages (e.g., `require('mysql2/promise')`, `require('bcrypt')`)
3. Local modules from parent directory (e.g., `require('../database')`)
4. Local modules from sibling directories (e.g., `require('../services/inventoryService')`)
5. Constants and configuration (e.g., `const TAKE_ALIASES = [...]`)

**Example Import Structure:**
```javascript
const http = require('http');
const assert = require('assert');

const db = require('../database');
const inventoryService = require('../services/inventoryService');

const NOTIFICATION_TYPES = {
  // ...
};
```

**Path Aliases:**
- No path aliases configured (relative paths with `../` throughout)
- Services imported from `../services/serviceName.js`
- Database imported as `require('../database')`
- Utilities imported as `require('../utils/utilityName.js')`

## Error Handling

**Patterns:**
- Try-catch blocks for async operations: `try { await operation() } catch (err) { throw new Error(...) }`
- Custom error wrapping: Create new Error object with descriptive message and attach original error properties
  ```javascript
  catch (err) {
    const error = new Error(`Database query failed: ${err.message}`);
    error.code = err.code;
    error.sqlState = err.sqlState;
    throw error;
  }
  ```
- Validation errors: Return object with `valid: boolean` and `errors: Array` (e.g., `passwordHasher.validatePassword()`)
- Null checks: Explicit type checking before operations (e.g., `if (!input || typeof input !== 'string')`)
- No null coalescing operator used; explicit checks required

**Response Error Format (responseFormatter.js):**
```javascript
{
  status: 'fail' || 'error',  // 'fail' for 4xx, 'error' for 5xx
  error: {
    message: string,
    code: string,  // e.g., 'VALIDATION_ERROR', 'UNAUTHORIZED'
    details: {     // optional, field-specific errors
      fieldName: 'error message'
    }
  }
}
```

## Logging

**Framework:** Plain `console` object (no logging library)

**Patterns:**
- `console.log()` for informational messages
- `console.error()` for error messages
- `console.warn()` rarely used
- Structured messages with context (e.g., `console.log('✓ test name')`)
- Test output uses checkmark/cross unicode symbols (`✓` and `✗`)

**Example Test Logging:**
```javascript
console.log(`✓ ${testName}`);
console.error(`  Error: ${err.message}`);
```

## Comments

**When to Comment:**
- JSDoc-style comments above function definitions (required for public functions)
- Section headers with repeating characters (e.g., `// ============================================`)
- Complex algorithm explanations
- TODO/FIXME comments minimal; code is self-documenting

**JSDoc/TSDoc:**
- Full JSDoc blocks above all exported functions
- Format:
  ```javascript
  /**
   * Brief description
   * @param {Type} paramName - Description
   * @returns {Type} Description
   */
  function name(paramName) { }
  ```
- Example from `raceService.js`:
  ```javascript
  /**
   * Get a single race by name
   * @param {string} raceName - Name of the race
   * @returns {Promise<Object|null>} Race object with parsed data or null if not found
   */
  async function getRaceByName(raceName) { }
  ```

## Function Design

**Size:** Typically 15-40 lines for service methods; longer functions acceptable for complex operations

**Parameters:**
- Explicit typed parameters in JSDoc
- Destructuring used for multiple related parameters
- Optional parameters documented in JSDoc
- Configuration objects passed as second/third parameter (e.g., `validatePassword(password, options = {})`)

**Return Values:**
- Async functions return Promise
- Explicit null for "not found" responses
- Object with structure {valid: boolean, errors: []} for validation
- Direct data return for successful queries (array or single object)
- Service methods return data directly or throw errors (no result wrapper objects)

## Module Design

**Exports:**
- `module.exports = { function1, function2, ... }` pattern (object with named exports)
- All public functions exported; internal helpers not prefixed with underscore
- Constants exported alongside functions when needed
- Example from `raceService.js`:
  ```javascript
  module.exports = {
    getAllRaces,
    getRaceByName,
    getRaceById,
    parseRaceData,
    applyRaceStatBonuses,
    isClassAvailableForRace
  };
  ```

**Barrel Files:**
- No barrel files detected; individual service imports used
- Each service is a standalone module

**Module Initialization:**
- Module-level configuration patterns used (e.g., `let pool = null; function createPool() {}`)
- Singleton pattern for database connections
- Configuration objects stored at module level: `const DEFAULT_CONFIG = {...}`

## Validation Patterns

**Input Validation:**
- Type checking: `if (!input || typeof input !== 'string')`
- Null/undefined checks before operations
- Trim whitespace on strings: `.toLowerCase().trim()`
- Explicit validation function returns: `{ valid: boolean, errors: [] }`

**Data Transformation:**
- JSON parsing with try-catch: `JSON.parse(string)` wrapped in try-catch, fallback to default
- Nested parsing for complex objects: Parse JSON then validate structure
- Mapping/transformation after retrieval: `return results.map(item => parseItemData(item))`

---

*Convention analysis: 2026-02-20*
