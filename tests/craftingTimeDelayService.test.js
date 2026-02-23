/**
 * Tests for Crafting Time Delay Service
 * Tests cooldown management, delay calculations, and rate limiting
 */

const craftingTimeDelayService = require('../server/services/craftingTimeDelayService');
const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// Character IDs used in tests
const CHAR_1 = 1001;
const CHAR_2 = 1002;

// Mock recipe data
const mockRecipes = {
  'iron-sword': { id: 'iron-sword', name: 'Iron Sword', rarity: 'common', skillRequired: 'blacksmithing', skillLevelRequired: 5 },
  'steel-dagger': { id: 'steel-dagger', name: 'Steel Dagger', rarity: 'uncommon', skillRequired: 'blacksmithing', skillLevelRequired: 10 },
  'mithril-blade': { id: 'mithril-blade', name: 'Mithril Blade', rarity: 'rare', skillRequired: 'blacksmithing', skillLevelRequired: 20 },
  'legendary-axe': { id: 'legendary-axe', name: 'Legendary Axe', rarity: 'legendary', skillRequired: 'blacksmithing', skillLevelRequired: 50 },
  'health-potion': { id: 'health-potion', name: 'Health Potion', rarity: 'common', skillRequired: 'alchemy', skillLevelRequired: 1 }
};

// Monkey-patch recipeDiscoveryService.getRecipe
const originalGetRecipe = recipeDiscoveryService.getRecipe;
recipeDiscoveryService.getRecipe = (recipeId) => mockRecipes[recipeId] || null;

// Helper: reset state before each test
function resetState() {
  craftingTimeDelayService.clearCooldowns(CHAR_1);
  craftingTimeDelayService.clearCooldowns(CHAR_2);
  craftingTimeDelayService.resetDelayConfig();
}

console.log('\n=== Crafting Time Delay Service Tests ===\n');

// ==========================================
// Constants
// ==========================================
console.log('--- Constants Tests ---');

test('TIME constants are correct', () => {
  const { TIME } = craftingTimeDelayService;
  assertEqual(TIME.SECOND, 1000);
  assertEqual(TIME.MINUTE, 60000);
  assertEqual(TIME.HOUR, 3600000);
});

test('DELAY_CONFIG has expected values', () => {
  resetState();
  const config = craftingTimeDelayService.getDelayConfig();
  assertEqual(config.globalCooldown, 2000);
  assertEqual(config.sameRecipeCooldown, 5000);
  assertEqual(config.maxCraftsPerMinute, 20);
  assertEqual(config.minDelay, 1000);
  assertEqual(config.maxDelay, 30000);
});

test('COOLDOWN_TYPE has all types', () => {
  const { COOLDOWN_TYPE } = craftingTimeDelayService;
  assertEqual(COOLDOWN_TYPE.GLOBAL, 'global');
  assertEqual(COOLDOWN_TYPE.RECIPE, 'recipe');
  assertEqual(COOLDOWN_TYPE.SKILL, 'skill');
});

// ==========================================
// calculateBaseDelay
// ==========================================
console.log('\n--- calculateBaseDelay Tests ---');

test('returns global cooldown for null recipe', () => {
  const delay = craftingTimeDelayService.calculateBaseDelay(null);
  assertEqual(delay, 2000);
});

test('returns correct delay for common recipe', () => {
  const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['iron-sword']);
  assertEqual(delay, 5000);
});

test('returns correct delay for uncommon recipe', () => {
  const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['steel-dagger']);
  assertEqual(delay, 6250);
});

test('returns correct delay for rare recipe', () => {
  const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['mithril-blade']);
  assertEqual(delay, 7500);
});

test('returns correct delay for legendary recipe', () => {
  const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['legendary-axe']);
  assertEqual(delay, 15000);
});

test('handles recipe without rarity', () => {
  const recipe = { id: 'test', name: 'Test' };
  const delay = craftingTimeDelayService.calculateBaseDelay(recipe);
  assertEqual(delay, 5000);
});

// ==========================================
// calculateSkillReduction
// ==========================================
console.log('\n--- calculateSkillReduction Tests ---');

test('returns 1.0 when skill equals requirement', () => {
  const reduction = craftingTimeDelayService.calculateSkillReduction(10, 10);
  assertEqual(reduction, 1.0);
});

test('returns 1.0 when skill is below requirement', () => {
  const reduction = craftingTimeDelayService.calculateSkillReduction(5, 10);
  assertEqual(reduction, 1.0);
});

test('reduces delay when skill exceeds requirement', () => {
  const reduction = craftingTimeDelayService.calculateSkillReduction(15, 10);
  assert(reduction < 1.0, `Expected reduction < 1.0, got ${reduction}`);
  assert(reduction > 0.5, `Expected reduction > 0.5, got ${reduction}`);
});

test('caps reduction at maxSkillReduction', () => {
  const reduction = craftingTimeDelayService.calculateSkillReduction(100, 10);
  assert(reduction >= 0.5, `Expected reduction >= 0.5, got ${reduction}`);
});

// ==========================================
// calculateCraftingDelay
// ==========================================
console.log('\n--- calculateCraftingDelay Tests ---');

test('calculates delay for basic recipe', () => {
  const result = craftingTimeDelayService.calculateCraftingDelay({
    recipe: mockRecipes['iron-sword'],
    skillLevel: 5
  });
  assert(result.delayMs > 0);
  assert(result.delaySeconds > 0);
  assert(result.breakdown !== undefined);
  assertEqual(result.recipe.id, 'iron-sword');
});

test('reduces delay with higher skill level', () => {
  const lowSkill = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['iron-sword'], skillLevel: 5 });
  const highSkill = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['iron-sword'], skillLevel: 25 });
  assert(highSkill.delayMs < lowSkill.delayMs, `Expected ${highSkill.delayMs} < ${lowSkill.delayMs}`);
});

test('increases delay with batch quantity', () => {
  const single = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['health-potion'], skillLevel: 5, quantity: 1 });
  const batch = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['health-potion'], skillLevel: 5, quantity: 5 });
  assert(batch.delayMs > single.delayMs, `Expected batch > single`);
  assert(batch.breakdown.batchDelay !== undefined);
});

test('applies speed bonus', () => {
  const noBonus = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['iron-sword'], skillLevel: 5 });
  const withBonus = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['iron-sword'], skillLevel: 5, bonuses: { speed: 0.2 } });
  assert(withBonus.delayMs < noBonus.delayMs);
  assertEqual(withBonus.breakdown.speedBonus, 0.2);
});

test('clamps delay to min', () => {
  const config = craftingTimeDelayService.getDelayConfig();
  const result = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['iron-sword'], skillLevel: 100, bonuses: { speed: 0.5 } });
  assert(result.delayMs >= config.minDelay, `Expected >= ${config.minDelay}, got ${result.delayMs}`);
});

test('clamps delay to max', () => {
  const config = craftingTimeDelayService.getDelayConfig();
  const result = craftingTimeDelayService.calculateCraftingDelay({ recipe: mockRecipes['legendary-axe'], skillLevel: 1, quantity: 10 });
  assert(result.delayMs <= config.maxDelay, `Expected <= ${config.maxDelay}, got ${result.delayMs}`);
});

test('handles missing recipe gracefully', () => {
  const result = craftingTimeDelayService.calculateCraftingDelay({ recipe: null, skillLevel: 5 });
  assert(result.delayMs > 0);
  assertEqual(result.recipe, null);
});

// ==========================================
// canCraft (Global Cooldown)
// ==========================================
console.log('\n--- canCraft Tests ---');

test('allows crafting with no cooldown', () => {
  resetState();
  const result = craftingTimeDelayService.canCraft(CHAR_1);
  assert(result.canCraft);
  assertEqual(result.craftsRemaining, 20);
});

test('blocks crafting during global cooldown', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const result = craftingTimeDelayService.canCraft(CHAR_1);
  assert(!result.canCraft);
  assertEqual(result.reason, 'global_cooldown');
  assert(result.remainingMs > 0);
  assert(result.message.includes('wait'));
});

test('cooldowns are per-character', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const char1Result = craftingTimeDelayService.canCraft(CHAR_1);
  const char2Result = craftingTimeDelayService.canCraft(CHAR_2);
  assert(!char1Result.canCraft);
  assert(char2Result.canCraft);
});

// ==========================================
// canCraftRecipe (Recipe Cooldown)
// ==========================================
console.log('\n--- canCraftRecipe Tests ---');

test('allows crafting recipe with no cooldown', () => {
  resetState();
  const result = craftingTimeDelayService.canCraftRecipe(CHAR_1, 'iron-sword');
  assert(result.canCraft);
  assertEqual(result.recipeId, 'iron-sword');
  assertEqual(result.recipeName, 'Iron Sword');
});

// ==========================================
// Rate Limiting Tests
// ==========================================
console.log('\n--- Rate Limiting Tests ---');

test('tracks crafts per minute', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  craftingTimeDelayService.clearCooldowns(CHAR_1, { clearGlobal: true, clearRecipes: true, clearRateLimit: false });
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  assertEqual(cooldowns.rateLimit.craftsThisMinute, 1);
});

test('limits crafts per minute', () => {
  resetState();
  craftingTimeDelayService.updateDelayConfig({ maxCraftsPerMinute: 3, globalCooldown: 0 });
  for (let i = 0; i < 3; i++) {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, `recipe-${i}`);
  }
  const result = craftingTimeDelayService.canCraft(CHAR_1);
  assert(!result.canCraft);
  assertEqual(result.reason, 'rate_limited');
  assertEqual(result.craftsThisMinute, 3);
});

// ==========================================
// checkCraftingCooldowns
// ==========================================
console.log('\n--- checkCraftingCooldowns Tests ---');

test('returns success when can craft', () => {
  resetState();
  const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword', { skillLevel: 10 });
  assert(result.success);
  assert(result.canCraft);
  assert(result.recipe !== undefined);
  assert(result.craftingDelay !== undefined);
});

test('returns error for unknown recipe', () => {
  resetState();
  const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'unknown-recipe');
  assert(!result.success);
  assertEqual(result.errorCode, 'RECIPE_NOT_FOUND');
});

test('returns cooldown info when blocked', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');
  assert(result.success);
  assert(!result.canCraft);
  assertEqual(result.cooldownType, 'global');
  assert(result.remainingMs > 0);
});

// ==========================================
// recordCraftingAction
// ==========================================
console.log('\n--- recordCraftingAction Tests ---');

test('records craft and returns info', () => {
  resetState();
  const result = craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  assert(result.success);
  assertEqual(result.characterId, String(CHAR_1));
  assertEqual(result.recipeId, 'iron-sword');
  assert(result.craftedAt !== undefined);
  assert(result.globalCooldownEnds > result.craftedAt);
  assertEqual(result.craftsThisMinute, 1);
});

test('updates rate limit count', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  craftingTimeDelayService.clearCooldowns(CHAR_1, { clearRateLimit: false });
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'steel-dagger');
  craftingTimeDelayService.clearCooldowns(CHAR_1, { clearRateLimit: false });
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  assertEqual(cooldowns.rateLimit.craftsThisMinute, 2);
});

// ==========================================
// clearCooldowns
// ==========================================
console.log('\n--- clearCooldowns Tests ---');

test('clears all cooldowns by default', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  craftingTimeDelayService.clearCooldowns(CHAR_1);
  const result = craftingTimeDelayService.canCraft(CHAR_1);
  assert(result.canCraft);
});

test('can clear specific recipe only', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'steel-dagger');
  craftingTimeDelayService.clearCooldowns(CHAR_1, { clearGlobal: true, clearRecipes: true, recipeId: 'iron-sword' });
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  assert(cooldowns.recipes['steel-dagger'] !== undefined);
  assertEqual(cooldowns.recipes['iron-sword'], undefined);
});

test('can selectively clear global only', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  craftingTimeDelayService.clearCooldowns(CHAR_1, { clearGlobal: true, clearRecipes: false, clearRateLimit: false });
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  assert(!cooldowns.global.onCooldown);
  assert(cooldowns.recipes['iron-sword'] !== undefined);
  assertEqual(cooldowns.rateLimit.craftsThisMinute, 1);
});

test('handles non-existent character', () => {
  const result = craftingTimeDelayService.clearCooldowns(9999);
  assert(result.success);
});

// ==========================================
// getCooldowns
// ==========================================
console.log('\n--- getCooldowns Tests ---');

test('returns all cooldown info', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  assertEqual(cooldowns.characterId, String(CHAR_1));
  assert(cooldowns.timestamp !== undefined);
  assert(cooldowns.global !== undefined);
  assert(cooldowns.recipes !== undefined);
  assert(cooldowns.rateLimit !== undefined);
  assertEqual(cooldowns.rateLimit.maxPerMinute, 20);
});

test('shows active recipe cooldowns', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  assert(cooldowns.recipeCount > 0);
  assert(cooldowns.recipes['iron-sword'] !== undefined);
  assertEqual(cooldowns.recipes['iron-sword'].recipeName, 'Iron Sword');
});

test('returns empty cooldowns for new character', () => {
  const cooldowns = craftingTimeDelayService.getCooldowns(9999);
  assert(!cooldowns.global.onCooldown);
  assertEqual(cooldowns.recipeCount, 0);
  assertEqual(cooldowns.rateLimit.craftsThisMinute, 0);
});

// ==========================================
// calculateBatchDelay
// ==========================================
console.log('\n--- calculateBatchDelay Tests ---');

test('calculates batch delay', () => {
  const result = craftingTimeDelayService.calculateBatchDelay('health-potion', 5, { skillLevel: 10 });
  assert(result.success);
  assertEqual(result.quantity, 5);
  assert(result.totalDelayMs > 0);
  assert(result.perItemDelayMs > 0);
});

test('returns error for unknown recipe', () => {
  const result = craftingTimeDelayService.calculateBatchDelay('unknown', 5);
  assert(!result.success);
  assertEqual(result.errorCode, 'RECIPE_NOT_FOUND');
});

test('returns error for invalid quantity', () => {
  const result = craftingTimeDelayService.calculateBatchDelay('health-potion', 0);
  assert(!result.success);
  assertEqual(result.errorCode, 'INVALID_QUANTITY');
});

test('scales with quantity', () => {
  const small = craftingTimeDelayService.calculateBatchDelay('health-potion', 2);
  const large = craftingTimeDelayService.calculateBatchDelay('health-potion', 10);
  assert(large.totalDelayMs > small.totalDelayMs);
});

// ==========================================
// Formatting Functions
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatCooldownTime for ready state', () => {
  assertEqual(craftingTimeDelayService.formatCooldownTime(0), 'Ready');
  assertEqual(craftingTimeDelayService.formatCooldownTime(-100), 'Ready');
});

test('formatCooldownTime for seconds', () => {
  assertEqual(craftingTimeDelayService.formatCooldownTime(5000), '5s');
  assertEqual(craftingTimeDelayService.formatCooldownTime(1500), '2s');
});

test('formatCooldownTime for minutes and seconds', () => {
  assertEqual(craftingTimeDelayService.formatCooldownTime(65000), '1m 5s');
  assertEqual(craftingTimeDelayService.formatCooldownTime(120000), '2m');
});

test('formatCooldownStatus shows cooldown info', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
  const formatted = craftingTimeDelayService.formatCooldownStatus(cooldowns);
  assert(formatted.includes('Crafting Cooldowns'));
  assert(formatted.includes('Global:'));
  assert(formatted.includes('Crafts:'));
});

test('formatCraftCheck shows ready message', () => {
  resetState();
  const checkResult = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');
  const formatted = craftingTimeDelayService.formatCraftCheck(checkResult);
  assert(formatted.includes('Ready to craft'));
  assert(formatted.includes('Iron Sword'));
});

test('formatCraftCheck shows wait message when on cooldown', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const checkResult = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');
  const formatted = craftingTimeDelayService.formatCraftCheck(checkResult);
  assert(formatted.includes('wait'));
});

// ==========================================
// Configuration
// ==========================================
console.log('\n--- Configuration Tests ---');

test('getDelayConfig returns config copy', () => {
  resetState();
  const config = craftingTimeDelayService.getDelayConfig();
  assert(config.globalCooldown !== undefined);
  assert(config.maxCraftsPerMinute !== undefined);
});

test('updateDelayConfig updates valid values', () => {
  resetState();
  const result = craftingTimeDelayService.updateDelayConfig({ globalCooldown: 5000, maxCraftsPerMinute: 10 });
  assert(result.success);
  assertEqual(result.applied.globalCooldown, 5000);
  const config = craftingTimeDelayService.getDelayConfig();
  assertEqual(config.globalCooldown, 5000);
  assertEqual(config.maxCraftsPerMinute, 10);
  craftingTimeDelayService.resetDelayConfig();
});

test('updateDelayConfig updates rarity multipliers', () => {
  resetState();
  const result = craftingTimeDelayService.updateDelayConfig({ rarityMultipliers: { epic: 3.0 } });
  assert(result.success);
  const config = craftingTimeDelayService.getDelayConfig();
  assertEqual(config.rarityMultipliers.epic, 3.0);
  craftingTimeDelayService.resetDelayConfig();
});

test('updateDelayConfig ignores invalid values', () => {
  resetState();
  const originalConfig = craftingTimeDelayService.getDelayConfig();
  craftingTimeDelayService.updateDelayConfig({ invalidKey: 123, globalCooldown: 'not a number' });
  const config = craftingTimeDelayService.getDelayConfig();
  assertEqual(config.globalCooldown, originalConfig.globalCooldown);
});

test('updateDelayConfig returns error for null input', () => {
  const result = craftingTimeDelayService.updateDelayConfig(null);
  assert(!result.success);
});

test('resetDelayConfig resets to defaults', () => {
  craftingTimeDelayService.updateDelayConfig({ globalCooldown: 99999, maxCraftsPerMinute: 1 });
  const result = craftingTimeDelayService.resetDelayConfig();
  assert(result.success);
  assertEqual(result.config.globalCooldown, 2000);
  assertEqual(result.config.maxCraftsPerMinute, 20);
});

// ==========================================
// Edge Cases
// ==========================================
console.log('\n--- Edge Cases Tests ---');

test('handles string character IDs', () => {
  craftingTimeDelayService.clearCooldowns('123');
  craftingTimeDelayService.recordCraftingAction('123', 'iron-sword');
  const result = craftingTimeDelayService.canCraft('123');
  assert(!result.canCraft);
  craftingTimeDelayService.clearCooldowns('123');
});

test('handles numeric string recipe IDs', () => {
  mockRecipes['12345'] = { id: '12345', name: 'Numeric Recipe', rarity: 'common' };
  resetState();
  const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, '12345');
  assert(result.success);
  delete mockRecipes['12345'];
});

test('cooldown state persists across calls', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  const check1 = craftingTimeDelayService.canCraft(CHAR_1);
  const check2 = craftingTimeDelayService.canCraft(CHAR_1);
  assert(!check1.canCraft);
  assert(!check2.canCraft);
  assert(check2.remainingMs <= check1.remainingMs);
});

test('getCooldownState creates state for new character', () => {
  const state = craftingTimeDelayService.getCooldownState(99999);
  assert(state !== undefined);
  assertEqual(state.lastCraftTime, 0);
  assert(state.recipeCooldowns !== undefined);
});

// ==========================================
// Integration
// ==========================================
console.log('\n--- Integration Tests ---');

test('multiple characters craft independently', () => {
  resetState();
  craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
  craftingTimeDelayService.recordCraftingAction(CHAR_2, 'steel-dagger');
  const cooldowns1 = craftingTimeDelayService.getCooldowns(CHAR_1);
  const cooldowns2 = craftingTimeDelayService.getCooldowns(CHAR_2);
  assert(cooldowns1.recipes['iron-sword'] !== undefined);
  assertEqual(cooldowns1.recipes['steel-dagger'], undefined);
  assert(cooldowns2.recipes['steel-dagger'] !== undefined);
  assertEqual(cooldowns2.recipes['iron-sword'], undefined);
});

// Restore original getRecipe
recipeDiscoveryService.getRecipe = originalGetRecipe;

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
