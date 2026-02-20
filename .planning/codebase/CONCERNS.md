# Codebase Concerns

**Analysis Date:** 2026-02-20

## Tech Debt

**Currency System Incomplete:**
- Issue: TODO comment indicates currency granting is not fully implemented for NPC loot drops
- Files: `server/services/itemSpawningService.js:524`
- Impact: Players may not receive currency rewards from certain loot drops (quests/NPCs), affecting game economy balance
- Fix approach: Complete the currency granting implementation in `itemSpawningService.js` by calling the currency service when processing quest/NPC loot

**Missing Skill Decay System:**
- Issue: Party experience service has full integration with skill decay logic but actual decay mechanics may not be fully enforced
- Files: `server/services/skillDecayService.js`, `server/services/skillExperienceService.js`
- Impact: Skills may not degrade over time as intended, affecting long-term gameplay progression
- Fix approach: Verify skill decay is called regularly (via scheduled tasks or action processing) and add monitoring for decay events

**All-Columns Database Queries:**
- Issue: `SELECT *` query used in recipe discovery cache loading
- Files: `server/services/recipeDiscoveryService.js:414`
- Impact: Performance degradation as schema grows; potential information exposure if sensitive columns added later
- Fix approach: Specify only required columns in the query instead of using `SELECT *`

## Performance Bottlenecks

**Infinite Loop Risk in Skill Leveling:**
- Problem: `getLevelFromExp()` uses `while(true)` loop with safety cap at level 200, but no circuit breaker
- Files: `server/services/skillCombatService.js:439-449`
- Cause: While loop has safety cap, the pattern is fragile and could timeout if calculation is wrong
- Improvement path: Convert to iterative calculation or add timeout protection and comprehensive logging

**Large Service Files Affecting Maintainability:**
- Problem: Multiple services exceed 1500+ lines of code, making them difficult to test and modify
- Files: `server/services/locationService.js` (2140 lines), `server/services/auctionService.js` (1853 lines), `server/services/chatBroadcastService.js` (1630 lines)
- Cause: Services aggregate multiple concerns and responsibilities
- Improvement path: Break large services into smaller, focused modules with single responsibility

**In-Memory Map Growth Without Cleanup:**
- Problem: Multiple services use `Map` and `Set` for caching (corpseCache, characterQueues, activeBoosts, trainingCooldowns) but cleanup is not automated
- Files: `server/services/corpseService.js`, `server/services/playerActionQueue.js`, `server/services/experienceBoostService.js`, `server/services/skillTrainingService.js`, `server/services/combatStateManager.js`
- Cause: Maps grow indefinitely with no automatic expiry; cleanup only happens on manual reset or service shutdown
- Improvement path: Implement TTL-based cleanup for cached entries, add periodic cleanup tasks (e.g., hourly), monitor memory usage

**Synchronous Configuration Updates:**
- Problem: Configuration changes via `configure()` functions replace entire config object, affecting running operations
- Files: `server/services/partyExperienceService.js`, `server/services/auctionService.js`, `server/services/playerActionQueue.js` (and ~50 other services)
- Cause: No transactional or graceful config update mechanism; operations mid-flight may see inconsistent config
- Improvement path: Implement version-based config with atomic updates, or add validation that config changes don't break active operations

## Concurrency & Race Conditions

**Race Condition in Auction Bidding:**
- Problem: Auction bidding updates use transactions but concurrent bid attempts could still slip through in high-traffic scenarios
- Files: `server/services/auctionService.js` (multiple bidding functions)
- Cause: Database transaction isolation may not prevent all race conditions without row-level locking
- Workaround: Current code uses transactions which mitigate most cases
- Safe modification: Add LOCK IN SHARE MODE during bid validation; test with concurrent bids in load test

**Unhandled Promise Rejections in Event Listeners:**
- Problem: Event listener callbacks in playerActionQueue, partyService, and other services don't have error handling wrappers
- Files: `server/services/playerActionQueue.js:141-147`, multiple service files
- Cause: Errors in listener callbacks could crash event loop silently
- Impact: System state could become inconsistent if a listener fails mid-event
- Priority: High - Silent failures are hard to debug

**Party Service In-Memory State Not Persisted:**
- Problem: Party data (members, invitations, logs) stored only in memory with no database fallback
- Files: `server/services/partyService.js`
- Cause: Service assumes memory persistence is sufficient; no sync to database
- Impact: Server restart = all party data lost; clients cannot rejoin parties after restart
- Priority: High - Data loss on deployment/restart

## Missing Critical Features

**No Party Persistence Across Server Restarts:**
- Problem: Party state is in-memory only; database has tables but service doesn't write to them
- Files: `server/services/partyService.js` (no DB calls for persistence), `server/routes/party.js`
- Blocks: Long-running parties, persistent party rosters, party history queries
- Fix approach: Add database sync for party state (creation, member joins, disbands), add restore-on-startup logic

**No Skill Points Allocation Cap:**
- Problem: Stat point allocation allows unlimited skill distribution within total points
- Files: `server/services/statPointAllocationService.js`, `server/services/skillTrainingService.js`
- Blocks: Game balance - players can min-max to problematic extremes
- Fix approach: Add per-skill caps, add maximum level-per-skill enforcement

**No Cooldown Between Trades:**
- Problem: Players can initiate multiple trades rapidly without cooldown protection
- Files: `server/services/tradeInitiationService.js`
- Blocks: Economy exploitation through rapid trade spam
- Fix approach: Add per-player trade cooldown (configurable), track last trade time

## Test Coverage Gaps

**New Party Experience Service Untested in Integration:**
- What's not tested: Actual party experience distribution across WebSocket connections, interaction with character death/respawn, persistence after server restart
- Files: `server/services/partyExperienceService.js`, `tests/partyExperienceService.test.js` (unit tests only)
- Risk: Party exp gains may not sync to all members correctly or may duplicate/drop on network issues
- Priority: High - Core feature needs end-to-end testing

**Auction House Race Condition Testing Missing:**
- What's not tested: Concurrent bid submissions, race conditions between bid and buyout, inventory consistency after auction completion
- Files: `server/services/auctionService.js`
- Risk: Duplicate items could be delivered to multiple winners or inventory could drop items
- Priority: High - Economic integrity

**No Load Testing for Concurrent Players:**
- What's not tested: System behavior with 50+ simultaneous players, action queue throughput, database connection pool saturation
- Files: Overall system
- Risk: Production deployment could fail under moderate load without knowing limits
- Priority: Medium - Performance not validated

**Corpse Cleanup Edge Cases Not Tested:**
- What's not tested: Corpse expiry under race conditions, concurrent loot attempts, cleanup when server is shutting down
- Files: `server/services/corpseService.js`
- Risk: Permanent corpses in database, duplicate loot, inventory loss
- Priority: Medium

## Fragile Areas

**Combat State Manager Clock Dependency:**
- Files: `server/services/combatStateManager.js:616-624`
- Why fragile: Uses `setTimeout` for turn timers and warning messages; clock skew, system sleep, or VM pause could cause timers to fire at wrong times
- Safe modification: When modifying timeout logic, add comprehensive logging of timer creation/firing; use absolute timestamps for validation
- Test coverage: Integration tests for turn timeout, tests for rapid turn sequences

**Player Action Queue Processing with Race Conditions:**
- Files: `server/services/playerActionQueue.js:444`
- Why fragile: setTimeout for queue processing combined with multiple queue access methods could create race conditions if queue state changes between read and process
- Safe modification: Ensure queue state checks are inside the processing loop, not before scheduling; add locking around queue state mutation
- Test coverage: Tests for rapid action submissions, tests for queue state during clearing

**Inventory Item Stacking Without Validation:**
- Files: `server/services/inventoryService.js`
- Why fragile: Item stacking relies on `max_stack_size` field but no validation that items aren't over-stacked due to concurrent adds
- Safe modification: Add constraint checking in transaction, validate stacked quantity before commit
- Test coverage: Concurrent add tests, tests with max_stack_size = 1

**Database Connection Pool Exhaustion:**
- Files: `server/database.js` (connectionLimit: 10), multiple high-concurrency services
- Why fragile: With 10 connection limit and high concurrent load, queries could queue indefinitely and timeout
- Safe modification: Monitor pool stats via `getPoolStats()`, add circuit breaker for pool exhaustion, increase limit if needed
- Test coverage: Stress test with sustained high concurrency

## Scaling Limits

**Database Connection Pool Saturation:**
- Current capacity: 10 concurrent connections (default in `database.js:15`)
- Limit: With ~50+ simultaneous players making concurrent requests, pool will queue and timeout
- Scaling path: Increase `connectionLimit` to 20-50, add connection pooling monitoring, consider read replicas for high-traffic queries

**In-Memory Party/Combat State:**
- Current capacity: Limited by available heap memory; Maps can hold ~10k-100k objects before performance degrades
- Limit: Server crashes when heap exhausted; no multi-server support
- Scaling path: Migrate party/combat state to Redis, implement distributed session management, add memory usage alerts

**Action Queue Per-Character:**
- Current capacity: 50 queued actions per character (configurable in `playerActionQueue.js:77`)
- Limit: With rapid spam, queue fills and new actions rejected; no persistence
- Scaling path: Add priority queue eviction (drop low-priority if full), add queue persistence to database, implement player request throttling

**WebSocket Broadcast Bottleneck:**
- Current capacity: Single broadcast loops in `chatBroadcastService.js`, `movementBroadcastService.js`
- Limit: With 100+ players and frequent broadcasts, main thread could block
- Scaling path: Add broadcast batching, use worker threads for heavy broadcasts, implement subscription filtering per player

## Dependencies at Risk

**Bcrypt Algorithm Hardcoding:**
- Risk: bcrypt hash algorithm tied to specific cost factor (likely 10); cannot easily change without breaking existing passwords
- Files: `server/utils/passwordHasher.js`
- Impact: If bcrypt cost factor needs update for security, migration would require password reset for all users
- Migration plan: Add algorithm versioning to password hash, support multiple versions during transition period

**JWT Token No Refresh Token Support:**
- Risk: Fixed JWT expiry with no refresh token flow; expired tokens require login
- Files: `server/utils/jwtHelper.js`, `server/middleware/authMiddleware.js`
- Impact: Poor UX for long play sessions; no way to extend session without re-login
- Migration plan: Implement refresh token pattern with separate long-lived refresh tokens stored in database

**MySQL2 Promise Wrapper Compatibility:**
- Risk: Using promise-based mysql2 API; callback-based code would need refactoring if switching drivers
- Files: `server/database.js` (uses `mysql.createPool()` and promise-based execute)
- Impact: High coupling to mysql2 API; difficult to migrate to different database
- Migration plan: Abstract database layer further with repository pattern, use ORM (e.g., Sequelize) for future flexibility

## Security Considerations

**Console.error Logging in Production:**
- Risk: Database connection errors, auth failures logged to console without redaction
- Files: `server/database.js:40`, `server/middleware/authMiddleware.js:21`
- Current mitigation: `errorLogger.js` provides structured logging, but console.error in database.js bypasses this
- Recommendations: Use logger instance consistently; never log raw SQL errors to console; redact sensitive data (email, IPs)

**Stack Traces Exposed in Non-Production:**
- Risk: Stack traces included in error responses when `NODE_ENV !== 'production'` (default)
- Files: `server/middleware/errorLogger.js:43, 169-171`
- Current mitigation: Flag controlled by environment variable
- Recommendations: Ensure stack traces only logged server-side, never sent to client; add request ID to logs for correlation

**No Rate Limiting on API Endpoints:**
- Risk: Auth endpoints (login), auction bidding, trade endpoints vulnerable to brute force / spam
- Files: All route files lack rate limiting middleware
- Current mitigation: Action queue has rate limiting but only for player actions, not API requests
- Recommendations: Add rate limiting middleware (e.g., express-rate-limit) on auth routes, auction routes, trade routes

**JWT Secret from Environment Only:**
- Risk: If `.env` is exposed, all JWT tokens can be forged
- Files: `server/utils/jwtHelper.js` (reads from process.env.JWT_SECRET)
- Current mitigation: `.env` file in `.gitignore`
- Recommendations: Use key rotation strategy; implement token invalidation on secret change; add secret versioning to tokens

**No Input Sanitization on Strings:**
- Risk: Party names, character names, chat messages not sanitized; potential for XSS or injection if data exposed via API
- Files: `server/routes/party.js:35` (party name), chat commands accept unsanitized messages
- Current mitigation: Database prepared statements protect against SQL injection
- Recommendations: Add input validation/sanitization for all user strings; add XSS prevention headers in responses

## Known Bugs

**Recipe Cache Initialization Race Condition:**
- Symptoms: First recipe query may fail or return incomplete data during startup
- Files: `server/services/recipeDiscoveryService.js:412-439`
- Trigger: Call recipe functions immediately after server start, before cache fully initializes
- Workaround: Add delay before recipe queries in client, retry on failure; server handles gracefully but inefficiently

## Configuration & Operation

**Missing Server Startup Validation:**
- Issue: No startup checks for required environment variables, database connectivity, critical service initialization
- Files: `server/index.js` (no initialization checks shown)
- Impact: Server could start with missing DB, wrong config, silent failures
- Recommendation: Add startup checklist (DB connect test, env var validation, service initialization verification)

**No Graceful Shutdown of Timers:**
- Issue: Multiple setInterval/setTimeout in services (stateSyncService, shopStockRefreshService, etc.) may not be cleared on shutdown
- Files: `server/services/stateSyncService.js:525`, `server/services/shopStockRefreshService.js:570`, `server/services/gracefulShutdownHandler.js` (should handle this)
- Impact: Timers could fire after services shutdown, causing errors or resource leaks
- Recommendation: Ensure all interval IDs are stored and cleared in shutdown handler; add shutdown phase for timer cleanup

---

*Concerns audit: 2026-02-20*
