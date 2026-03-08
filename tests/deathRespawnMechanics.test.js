/**
 * Death/Respawn Mechanics Tests
 * Validates the full death → respawn cycle:
 * - Health reaching 0 triggers death
 * - Dead state is tracked correctly
 * - Double-death is prevented
 * - Respawn restores health/mana at correct percentages
 * - Respawn location is assigned appropriately
 * - Death state is cleared after respawn
 */

const assert = require('assert');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.error(`  Error: ${err.message}`);
    failed++;
  }
}

const svc = require('../server/services/deathRespawnMechanicsService');

// ============================================
// Exports & Structure
// ============================================

console.log('\n=== Exports & Structure ===');

test('should export TEST_CHARACTERS with 3 archetypes', () => {
  assert.ok(svc.TEST_CHARACTERS, 'TEST_CHARACTERS should exist');
  assert.ok(svc.TEST_CHARACTERS.warrior, 'Should have warrior');
  assert.ok(svc.TEST_CHARACTERS.mage, 'Should have mage');
  assert.ok(svc.TEST_CHARACTERS.rogue, 'Should have rogue');
  assert.strictEqual(Object.keys(svc.TEST_CHARACTERS).length, 3);
});

test('each character should have required fields', () => {
  for (const [key, char] of Object.entries(svc.TEST_CHARACTERS)) {
    assert.ok(char.id > 0, `${key} should have positive id`);
    assert.ok(char.name, `${key} should have name`);
    assert.ok(char.maxHealth > 0, `${key} should have positive maxHealth`);
    assert.ok(char.maxMana >= 0, `${key} should have non-negative maxMana`);
    assert.ok(char.attack > 0, `${key} should have positive attack`);
    assert.ok(char.defense >= 0, `${key} should have non-negative defense`);
  }
});

test('should export RESPAWN_LOCATIONS with 3 locations', () => {
  assert.ok(svc.RESPAWN_LOCATIONS, 'RESPAWN_LOCATIONS should exist');
  assert.ok(svc.RESPAWN_LOCATIONS.town_square, 'Should have town_square');
  assert.ok(svc.RESPAWN_LOCATIONS.inn_respawn, 'Should have inn_respawn');
  assert.ok(svc.RESPAWN_LOCATIONS.starting_area, 'Should have starting_area');
});

test('all respawn locations should be safe zones', () => {
  for (const [key, loc] of Object.entries(svc.RESPAWN_LOCATIONS)) {
    assert.strictEqual(loc.isSafeZone, true, `${key} should be a safe zone`);
    assert.ok(loc.title, `${key} should have title`);
    assert.ok(loc.id > 0, `${key} should have positive id`);
  }
});

test('should export DEATH_RESPAWN_CONFIG with required fields', () => {
  const cfg = svc.DEATH_RESPAWN_CONFIG;
  assert.ok(cfg, 'Config should exist');
  assert.strictEqual(cfg.defaultRespawnHealthPercent, 50, 'Default health percent should be 50');
  assert.strictEqual(cfg.defaultRespawnManaPercent, 25, 'Default mana percent should be 25');
  assert.strictEqual(cfg.minRespawnHealth, 1, 'Min respawn health should be 1');
  assert.ok(Array.isArray(cfg.deathCauses), 'deathCauses should be array');
  assert.ok(cfg.deathCauses.includes('combat'), 'Should include combat');
});

test('should export all required functions', () => {
  assert.strictEqual(typeof svc.applyLethalDamage, 'function');
  assert.strictEqual(typeof svc.shouldTriggerDeath, 'function');
  assert.strictEqual(typeof svc.simulateDeath, 'function');
  assert.strictEqual(typeof svc.calculateRespawnVitals, 'function');
  assert.strictEqual(typeof svc.selectRespawnLocation, 'function');
  assert.strictEqual(typeof svc.simulateRespawn, 'function');
  assert.strictEqual(typeof svc.runDeathRespawnCycle, 'function');
  assert.strictEqual(typeof svc.runAllDeathRespawnCycles, 'function');
});

// ============================================
// shouldTriggerDeath Tests
// ============================================

console.log('\n=== Death Trigger Threshold ===');

test('should NOT trigger death at 1 health', () => {
  assert.strictEqual(svc.shouldTriggerDeath(1), false);
});

test('should trigger death at 0 health', () => {
  assert.strictEqual(svc.shouldTriggerDeath(0), true);
});

test('should trigger death at negative health', () => {
  assert.strictEqual(svc.shouldTriggerDeath(-1), true);
  assert.strictEqual(svc.shouldTriggerDeath(-100), true);
});

// ============================================
// applyLethalDamage Tests
// ============================================

console.log('\n=== Lethal Damage Application ===');

test('should detect death when damage exceeds current health', () => {
  const character = { ...svc.TEST_CHARACTERS.warrior, currentHealth: 50 };
  const result = svc.applyLethalDamage(character, 60);

  assert.strictEqual(result.isDead, true);
  assert.strictEqual(result.deathTriggered, true);
  assert.strictEqual(result.healthAfter, 0, 'Health should floor at 0');
});

test('should not trigger death when damage is non-lethal', () => {
  const character = { ...svc.TEST_CHARACTERS.warrior, currentHealth: 100 };
  const result = svc.applyLethalDamage(character, 30);

  assert.strictEqual(result.isDead, false);
  assert.strictEqual(result.deathTriggered, false);
  assert.strictEqual(result.healthAfter, 70);
});

test('should trigger death on exactly equal damage', () => {
  const character = { ...svc.TEST_CHARACTERS.mage, currentHealth: 80 };
  const result = svc.applyLethalDamage(character, 80);

  assert.strictEqual(result.isDead, true);
  assert.strictEqual(result.healthAfter, 0);
});

test('should record damage dealt correctly', () => {
  const character = { ...svc.TEST_CHARACTERS.rogue, currentHealth: 50 };
  const result = svc.applyLethalDamage(character, 200);

  assert.strictEqual(result.damageDealt, 200);
  assert.strictEqual(result.healthBefore, 50);
  assert.strictEqual(result.isDead, true);
});

// ============================================
// simulateDeath Tests
// ============================================

console.log('\n=== simulateDeath ===');

test('should return success for valid combat death', () => {
  const result = svc.simulateDeath(svc.TEST_CHARACTERS.warrior, 'combat', {
    killerName: 'Goblin'
  });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.cause, 'combat');
  assert.strictEqual(result.killerName, 'Goblin');
  assert.strictEqual(result.awaitingRespawn, true);
  assert.ok(result.deathTime > 0, 'Should have death timestamp');
});

test('should format correct death message for combat with killer', () => {
  const result = svc.simulateDeath(svc.TEST_CHARACTERS.mage, 'combat', {
    killerName: 'Dragon'
  });

  assert.ok(result.message.includes('Dragon'), 'Message should include killer name');
  assert.ok(result.message.includes(svc.TEST_CHARACTERS.mage.name), 'Message should include character name');
});

test('should handle all death causes', () => {
  const causes = ['combat', 'fall', 'environmental', 'poison', 'admin', 'unknown'];
  for (const cause of causes) {
    const result = svc.simulateDeath(svc.TEST_CHARACTERS.warrior, cause);
    assert.strictEqual(result.success, true, `Should succeed for cause: ${cause}`);
    assert.strictEqual(result.cause, cause, `Cause should match: ${cause}`);
  }
});

test('should fail for invalid death cause', () => {
  const result = svc.simulateDeath(svc.TEST_CHARACTERS.warrior, 'volcano');
  assert.strictEqual(result.success, false, 'Should fail for unknown cause');
  assert.ok(result.error, 'Should have error message');
});

test('should fail for invalid character', () => {
  const result = svc.simulateDeath(null, 'combat');
  assert.strictEqual(result.success, false);
});

// ============================================
// calculateRespawnVitals Tests
// ============================================

console.log('\n=== calculateRespawnVitals ===');

test('should restore 50% health by default for warrior', () => {
  const vitals = svc.calculateRespawnVitals(svc.TEST_CHARACTERS.warrior);
  const expectedHealth = Math.floor(150 * 0.5);
  assert.strictEqual(vitals.health, expectedHealth, `Should be ${expectedHealth}`);
});

test('should restore 25% mana by default for mage', () => {
  const vitals = svc.calculateRespawnVitals(svc.TEST_CHARACTERS.mage);
  const expectedMana = Math.floor(150 * 0.25);
  assert.strictEqual(vitals.mana, expectedMana, `Should be ${expectedMana}`);
});

test('should always give minimum 1 health even with tiny max', () => {
  const tinyCharacter = { maxHealth: 1, maxMana: 10 };
  const vitals = svc.calculateRespawnVitals(tinyCharacter, { healthPercent: 1 });
  assert.ok(vitals.health >= 1, 'Health must be at least 1');
});

test('should use custom health/mana percentages when provided', () => {
  const vitals = svc.calculateRespawnVitals(svc.TEST_CHARACTERS.warrior, {
    healthPercent: 100,
    manaPercent: 100
  });
  assert.strictEqual(vitals.health, 150, 'Should restore full health');
  assert.strictEqual(vitals.mana, 40, 'Should restore full mana');
});

test('should handle zero mana max', () => {
  const zeroManaChar = { maxHealth: 100, maxMana: 0 };
  const vitals = svc.calculateRespawnVitals(zeroManaChar);
  assert.strictEqual(vitals.mana, 0, 'Zero mana max should give 0 mana');
});

test('should report correct percentages used', () => {
  const vitals = svc.calculateRespawnVitals(svc.TEST_CHARACTERS.rogue, {
    healthPercent: 75,
    manaPercent: 50
  });
  assert.strictEqual(vitals.healthPercent, 75);
  assert.strictEqual(vitals.manaPercent, 50);
});

// ============================================
// selectRespawnLocation Tests
// ============================================

console.log('\n=== selectRespawnLocation ===');

test('should select assigned inn when available', () => {
  const result = svc.selectRespawnLocation({ assignedInn: true });
  assert.strictEqual(result.respawnType, 'assigned_inn');
  assert.ok(result.location.isSafeZone, 'Inn should be safe zone');
});

test('should select town square as default', () => {
  const result = svc.selectRespawnLocation();
  assert.strictEqual(result.respawnType, 'nearest_safe_zone');
  assert.strictEqual(result.location.title, 'Town Square');
});

test('should select starting area as fallback', () => {
  const result = svc.selectRespawnLocation({ skipTown: true });
  assert.strictEqual(result.respawnType, 'starting_area');
  assert.strictEqual(result.location.title, 'Starting Village');
});

test('inn has higher priority than town square', () => {
  const innResult = svc.selectRespawnLocation({ assignedInn: true });
  const townResult = svc.selectRespawnLocation();
  assert.ok(innResult.priority < townResult.priority, 'Inn should have lower priority number (higher priority)');
});

// ============================================
// simulateRespawn Tests
// ============================================

console.log('\n=== simulateRespawn ===');

test('should successfully respawn a dead character', () => {
  const deathData = {
    characterId: 1,
    awaitingRespawn: true,
    cause: 'combat',
    killerName: 'Goblin',
    deathTime: Date.now() - 30000
  };

  const result = svc.simulateRespawn(svc.TEST_CHARACTERS.warrior, deathData);

  assert.strictEqual(result.success, true);
  assert.ok(result.health > 0, 'Should have positive health');
  assert.ok(result.location, 'Should have respawn location');
  assert.strictEqual(result.deathStateCleared, true);
  assert.ok(result.timeDeadMs > 0, 'Should track time dead');
});

test('should fail respawn for non-awaiting character', () => {
  const notDeadData = { characterId: 1, awaitingRespawn: false };
  const result = svc.simulateRespawn(svc.TEST_CHARACTERS.warrior, notDeadData);
  assert.strictEqual(result.success, false);
});

test('should fail respawn for invalid character', () => {
  const deathData = { characterId: 99, awaitingRespawn: true, deathTime: Date.now() };
  const result = svc.simulateRespawn(null, deathData);
  assert.strictEqual(result.success, false);
});

test('should include death cause in respawn result', () => {
  const deathData = {
    characterId: 1,
    awaitingRespawn: true,
    cause: 'poison',
    deathTime: Date.now() - 5000
  };

  const result = svc.simulateRespawn(svc.TEST_CHARACTERS.rogue, deathData);
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.deathCause, 'poison');
});

// ============================================
// simulateDeathStateTracking Tests
// ============================================

console.log('\n=== Death State Tracking ===');

test('should track multiple dead characters', () => {
  const result = svc.simulateDeathStateTracking(5);
  assert.strictEqual(result.totalDead, 5);
  assert.strictEqual(result.deadIds.length, 5);
  assert.strictEqual(result.allAwaitingRespawn, true);
});

test('should report capacity correctly', () => {
  const result = svc.simulateDeathStateTracking(10);
  assert.ok(result.canAddMore, 'Should be able to add more dead characters');
});

test('single dead character is tracked', () => {
  const result = svc.simulateDeathStateTracking(1);
  assert.strictEqual(result.totalDead, 1);
  assert.strictEqual(result.deadIds[0], 1);
});

// ============================================
// Validation Scenario Tests
// ============================================

console.log('\n=== Validation Scenarios ===');

test('validateDeathThreshold should pass all boundary cases', () => {
  const validation = svc.validateDeathThreshold();
  assert.strictEqual(validation.allPassed, true,
    `Failed cases: ${validation.results.filter(r => !r.passed).map(r => r.label).join(', ')}`);
  assert.strictEqual(validation.failCount, 0);
});

test('validateRespawnRestoration should verify correct percentages', () => {
  const validation = svc.validateRespawnRestoration();
  assert.strictEqual(validation.allHealthCorrect, true,
    `Health incorrect for: ${validation.results.filter(r => !r.healthCorrect).map(r => r.character).join(', ')}`);
  assert.strictEqual(validation.allManaCorrect, true,
    `Mana incorrect for: ${validation.results.filter(r => !r.manaCorrect).map(r => r.character).join(', ')}`);
  assert.strictEqual(validation.allPassed, true);
});

test('validateDoubleDeathPrevention should detect already-dead state', () => {
  const validation = svc.validateDoubleDeathPrevention();
  assert.strictEqual(validation.alreadyDeadDetected, true);
  assert.strictEqual(validation.preventionWorks, true);
});

test('validateDeathStateClear should confirm state cleared after respawn', () => {
  const validation = svc.validateDeathStateClear();
  assert.strictEqual(validation.respawnSucceeded, true);
  assert.strictEqual(validation.deathStateCleared, true);
  assert.strictEqual(validation.characterAliveAfter, true);
});

// ============================================
// Death Message Formatting Tests
// ============================================

console.log('\n=== Death Message Formatting ===');

test('combat death with killer name formats correctly', () => {
  const msg = svc.formatDeathMessage('Aragorn', 'combat', 'Sauron');
  assert.ok(msg.includes('Aragorn'), 'Should include character name');
  assert.ok(msg.includes('Sauron'), 'Should include killer name');
  assert.ok(msg.includes('slain'), 'Should say slain');
});

test('combat death without killer formats correctly', () => {
  const msg = svc.formatDeathMessage('Aragorn', 'combat');
  assert.ok(msg.includes('battle'), 'Should mention battle');
});

test('fall death formats correctly', () => {
  const msg = svc.formatDeathMessage('Bob', 'fall');
  assert.ok(msg.includes('fell'), 'Should mention fell');
});

test('poison death formats correctly', () => {
  const msg = svc.formatDeathMessage('Bob', 'poison');
  assert.ok(msg.includes('poison'), 'Should mention poison');
});

test('admin death formats correctly', () => {
  const msg = svc.formatDeathMessage('Bob', 'admin');
  assert.ok(msg.includes('gods'), 'Should mention gods');
});

test('unknown death has fallback message', () => {
  const msg = svc.formatDeathMessage('Bob', 'unknown');
  assert.ok(msg.includes('died'), 'Should say died');
});

// ============================================
// Respawn Message Formatting Tests
// ============================================

console.log('\n=== Respawn Message Formatting ===');

test('should format respawn notification with location and vitals', () => {
  const respawnResult = {
    success: true,
    characterName: 'Thorin',
    location: { title: 'Town Square' },
    health: 75,
    maxHealth: 150,
    mana: 10,
    maxMana: 40
  };

  const msg = svc.formatRespawnMessage(respawnResult);
  assert.ok(msg.includes('RESPAWNED'), 'Should say RESPAWNED');
  assert.ok(msg.includes('Town Square'), 'Should include location');
  assert.ok(msg.includes('75'), 'Should include health');
  assert.ok(msg.includes('10'), 'Should include mana');
});

test('should handle failed respawn message', () => {
  const msg = svc.formatRespawnMessage({ success: false });
  assert.ok(msg.includes('failed') || msg.includes('Respawn'), 'Should indicate failure');
});

test('should handle null result message', () => {
  const msg = svc.formatRespawnMessage(null);
  assert.ok(typeof msg === 'string', 'Should return a string');
});

// ============================================
// Full Death/Respawn Cycle Tests
// ============================================

console.log('\n=== Full Death/Respawn Cycle ===');

test('warrior should complete death → respawn cycle on combat death', () => {
  const result = svc.runDeathRespawnCycle('warrior', 'combat', { killerName: 'Goblin King' });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.cycleComplete, true);
  assert.strictEqual(result.deathCause, 'combat');
  assert.ok(result.healthOnRespawn > 0, 'Should have positive health');
  assert.ok(result.respawnLocation, 'Should have respawn location');
});

test('mage should complete death → respawn cycle on fall death', () => {
  const result = svc.runDeathRespawnCycle('mage', 'fall');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.deathCause, 'fall');
  assert.strictEqual(result.character, svc.TEST_CHARACTERS.mage.name);
});

test('rogue should complete death → respawn cycle on poison death', () => {
  const result = svc.runDeathRespawnCycle('rogue', 'poison');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.deathCause, 'poison');
});

test('warrior respawns with 50% health (75 of 150)', () => {
  const result = svc.runDeathRespawnCycle('warrior', 'combat');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.healthOnRespawn, 75, 'Warrior should respawn with 75 HP (50% of 150)');
  assert.strictEqual(result.maxHealth, 150);
});

test('mage respawns with 50% health (40 of 80)', () => {
  const result = svc.runDeathRespawnCycle('mage', 'combat');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.healthOnRespawn, 40, 'Mage should respawn with 40 HP (50% of 80)');
  assert.strictEqual(result.maxHealth, 80);
});

test('invalid character key should fail gracefully', () => {
  const result = svc.runDeathRespawnCycle('dragon', 'combat');
  assert.strictEqual(result.success, false);
  assert.ok(result.error, 'Should have error message');
});

test('all character/cause combinations should complete successfully', () => {
  const summary = svc.runAllDeathRespawnCycles();

  assert.strictEqual(summary.allPassed, true,
    `${summary.failedCycles} cycles failed out of ${summary.totalCycles}`);
  assert.strictEqual(summary.failedCycles, 0);
  assert.strictEqual(summary.totalCycles, 15, 'Should test 3 characters × 5 causes = 15 combinations');
});

// ============================================
// Combat Death Integration Tests
// ============================================

console.log('\n=== Combat Death Integration ===');

test('simulateCombatDeath should work with stronger enemy', () => {
  const weakChar = {
    ...svc.TEST_CHARACTERS.mage,
    name: 'Weak Mage',
    attack: 5,
    defense: 1
  };
  const strongEnemy = { name: 'Dragon', attack: 100, defense: 50 };

  const result = svc.simulateCombatDeath(weakChar, strongEnemy);
  assert.strictEqual(result.playerDied, true);
  assert.ok(result.turnsUntilDeath > 0, 'Should track turns until death');
  assert.strictEqual(result.deathTriggered, true);
  assert.ok(result.combatLog.length > 0, 'Should have combat log');
  assert.strictEqual(result.killedBy, 'Dragon');
});

test('combat death result should have zero final health', () => {
  const weakChar = { ...svc.TEST_CHARACTERS.mage, attack: 1, defense: 0 };
  const powerfulEnemy = { name: 'Ancient Dragon', attack: 200, defense: 100 };

  const result = svc.simulateCombatDeath(weakChar, powerfulEnemy);
  assert.strictEqual(result.finalPlayerHealth, 0, 'Should die with 0 health');
});

// ============================================
// Results
// ============================================

console.log('\n' + '='.repeat(50));
console.log(`Tests passed: ${passed}`);
console.log(`Tests failed: ${failed}`);
console.log('='.repeat(50) + '\n');

process.exit(failed > 0 ? 1 : 0);
