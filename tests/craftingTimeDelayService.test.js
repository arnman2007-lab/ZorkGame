/**
 * Tests for Crafting Time Delay Service
 * Tests cooldown management, delay calculations, and rate limiting
 */

const craftingTimeDelayService = require('../server/services/craftingTimeDelayService');
const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

// ============================================
// Test Helpers
// ============================================

// Mock character IDs
const CHAR_1 = 1001;
const CHAR_2 = 1002;

// Mock recipe data
const mockRecipes = {
  'iron-sword': {
    id: 'iron-sword',
    name: 'Iron Sword',
    rarity: 'common',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 5
  },
  'steel-dagger': {
    id: 'steel-dagger',
    name: 'Steel Dagger',
    rarity: 'uncommon',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 10
  },
  'mithril-blade': {
    id: 'mithril-blade',
    name: 'Mithril Blade',
    rarity: 'rare',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 20
  },
  'legendary-axe': {
    id: 'legendary-axe',
    name: 'Legendary Axe',
    rarity: 'legendary',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 50
  },
  'health-potion': {
    id: 'health-potion',
    name: 'Health Potion',
    rarity: 'common',
    skillRequired: 'alchemy',
    skillLevelRequired: 1
  }
};

// Store original getRecipe
let originalGetRecipe;

// ============================================
// Setup and Teardown
// ============================================

beforeAll(() => {
  // Mock recipeDiscoveryService.getRecipe
  originalGetRecipe = recipeDiscoveryService.getRecipe;
  recipeDiscoveryService.getRecipe = (recipeId) => {
    return mockRecipes[recipeId] || null;
  };
});

afterAll(() => {
  // Restore original getRecipe
  recipeDiscoveryService.getRecipe = originalGetRecipe;
});

beforeEach(() => {
  // Clear all cooldowns before each test
  craftingTimeDelayService.clearCooldowns(CHAR_1);
  craftingTimeDelayService.clearCooldowns(CHAR_2);
  // Reset config
  craftingTimeDelayService.resetDelayConfig();
});

// ============================================
// Constants Tests
// ============================================

describe('Constants', () => {
  test('TIME constants are correct', () => {
    const { TIME } = craftingTimeDelayService;
    expect(TIME.SECOND).toBe(1000);
    expect(TIME.MINUTE).toBe(60000);
    expect(TIME.HOUR).toBe(3600000);
  });

  test('DELAY_CONFIG has expected values', () => {
    const config = craftingTimeDelayService.getDelayConfig();
    expect(config.globalCooldown).toBe(2000);
    expect(config.sameRecipeCooldown).toBe(5000);
    expect(config.maxCraftsPerMinute).toBe(20);
    expect(config.minDelay).toBe(1000);
    expect(config.maxDelay).toBe(30000);
  });

  test('COOLDOWN_TYPE has all types', () => {
    const { COOLDOWN_TYPE } = craftingTimeDelayService;
    expect(COOLDOWN_TYPE.GLOBAL).toBe('global');
    expect(COOLDOWN_TYPE.RECIPE).toBe('recipe');
    expect(COOLDOWN_TYPE.SKILL).toBe('skill');
  });
});

// ============================================
// calculateBaseDelay Tests
// ============================================

describe('calculateBaseDelay', () => {
  test('returns global cooldown for null recipe', () => {
    const delay = craftingTimeDelayService.calculateBaseDelay(null);
    expect(delay).toBe(2000); // globalCooldown
  });

  test('returns correct delay for common recipe', () => {
    const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['iron-sword']);
    expect(delay).toBe(5000); // sameRecipeCooldown * 1.0
  });

  test('returns correct delay for uncommon recipe', () => {
    const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['steel-dagger']);
    expect(delay).toBe(6250); // 5000 * 1.25
  });

  test('returns correct delay for rare recipe', () => {
    const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['mithril-blade']);
    expect(delay).toBe(7500); // 5000 * 1.5
  });

  test('returns correct delay for legendary recipe', () => {
    const delay = craftingTimeDelayService.calculateBaseDelay(mockRecipes['legendary-axe']);
    expect(delay).toBe(15000); // 5000 * 3.0
  });

  test('handles recipe without rarity', () => {
    const recipe = { id: 'test', name: 'Test' };
    const delay = craftingTimeDelayService.calculateBaseDelay(recipe);
    expect(delay).toBe(5000); // default common multiplier
  });
});

// ============================================
// calculateSkillReduction Tests
// ============================================

describe('calculateSkillReduction', () => {
  test('returns 1.0 when skill equals requirement', () => {
    const reduction = craftingTimeDelayService.calculateSkillReduction(10, 10);
    expect(reduction).toBe(1.0);
  });

  test('returns 1.0 when skill is below requirement', () => {
    const reduction = craftingTimeDelayService.calculateSkillReduction(5, 10);
    expect(reduction).toBe(1.0);
  });

  test('reduces delay when skill exceeds requirement', () => {
    const reduction = craftingTimeDelayService.calculateSkillReduction(15, 10);
    expect(reduction).toBeLessThan(1.0);
    expect(reduction).toBeGreaterThan(0.5);
  });

  test('caps reduction at maxSkillReduction', () => {
    const reduction = craftingTimeDelayService.calculateSkillReduction(100, 10);
    expect(reduction).toBeGreaterThanOrEqual(0.5); // 1 - maxSkillReduction
  });
});

// ============================================
// calculateCraftingDelay Tests
// ============================================

describe('calculateCraftingDelay', () => {
  test('calculates delay for basic recipe', () => {
    const result = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['iron-sword'],
      skillLevel: 5
    });

    expect(result.delayMs).toBeGreaterThan(0);
    expect(result.delaySeconds).toBeGreaterThan(0);
    expect(result.breakdown).toBeDefined();
    expect(result.recipe.id).toBe('iron-sword');
  });

  test('reduces delay with higher skill level', () => {
    const lowSkill = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['iron-sword'],
      skillLevel: 5
    });

    const highSkill = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['iron-sword'],
      skillLevel: 25
    });

    expect(highSkill.delayMs).toBeLessThan(lowSkill.delayMs);
  });

  test('increases delay with batch quantity', () => {
    const single = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['health-potion'],
      skillLevel: 5,
      quantity: 1
    });

    const batch = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['health-potion'],
      skillLevel: 5,
      quantity: 5
    });

    expect(batch.delayMs).toBeGreaterThan(single.delayMs);
    expect(batch.breakdown.batchDelay).toBeDefined();
  });

  test('applies speed bonus', () => {
    const noBonus = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['iron-sword'],
      skillLevel: 5
    });

    const withBonus = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['iron-sword'],
      skillLevel: 5,
      bonuses: { speed: 0.2 }
    });

    expect(withBonus.delayMs).toBeLessThan(noBonus.delayMs);
    expect(withBonus.breakdown.speedBonus).toBe(0.2);
  });

  test('clamps delay to min/max', () => {
    const config = craftingTimeDelayService.getDelayConfig();

    const result = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['iron-sword'],
      skillLevel: 100, // Very high skill
      bonuses: { speed: 0.5 } // Max speed bonus
    });

    expect(result.delayMs).toBeGreaterThanOrEqual(config.minDelay);

    const longResult = craftingTimeDelayService.calculateCraftingDelay({
      recipe: mockRecipes['legendary-axe'],
      skillLevel: 1,
      quantity: 10
    });

    expect(longResult.delayMs).toBeLessThanOrEqual(config.maxDelay);
  });

  test('handles missing recipe gracefully', () => {
    const result = craftingTimeDelayService.calculateCraftingDelay({
      recipe: null,
      skillLevel: 5
    });

    expect(result.delayMs).toBeGreaterThan(0);
    expect(result.recipe).toBeNull();
  });
});

// ============================================
// canCraft Tests (Global Cooldown)
// ============================================

describe('canCraft', () => {
  test('allows crafting with no cooldown', () => {
    const result = craftingTimeDelayService.canCraft(CHAR_1);
    expect(result.canCraft).toBe(true);
    expect(result.craftsRemaining).toBe(20);
  });

  test('blocks crafting during global cooldown', () => {
    // Record a craft
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    // Check immediately
    const result = craftingTimeDelayService.canCraft(CHAR_1);
    expect(result.canCraft).toBe(false);
    expect(result.reason).toBe('global_cooldown');
    expect(result.remainingMs).toBeGreaterThan(0);
    expect(result.message).toContain('wait');
  });

  test('cooldowns are per-character', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    const char1Result = craftingTimeDelayService.canCraft(CHAR_1);
    const char2Result = craftingTimeDelayService.canCraft(CHAR_2);

    expect(char1Result.canCraft).toBe(false);
    expect(char2Result.canCraft).toBe(true);
  });
});

// ============================================
// canCraftRecipe Tests (Recipe Cooldown)
// ============================================

describe('canCraftRecipe', () => {
  test('allows crafting recipe with no cooldown', () => {
    const result = craftingTimeDelayService.canCraftRecipe(CHAR_1, 'iron-sword');
    expect(result.canCraft).toBe(true);
    expect(result.recipeId).toBe('iron-sword');
    expect(result.recipeName).toBe('Iron Sword');
  });

  test('blocks same recipe during cooldown', async () => {
    // Record initial craft
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    // Wait past global cooldown
    await new Promise(resolve => setTimeout(resolve, 2100));

    // Recipe should still be on cooldown
    const result = craftingTimeDelayService.canCraftRecipe(CHAR_1, 'iron-sword');
    expect(result.canCraft).toBe(false);
    expect(result.reason).toBe('recipe_cooldown');
  }, 10000);

  test('allows different recipe after global cooldown', async () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    // Wait past global cooldown
    await new Promise(resolve => setTimeout(resolve, 2100));

    const result = craftingTimeDelayService.canCraftRecipe(CHAR_1, 'health-potion');
    expect(result.canCraft).toBe(true);
  }, 10000);
});

// ============================================
// Rate Limiting Tests
// ============================================

describe('Rate Limiting', () => {
  test('tracks crafts per minute', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
    craftingTimeDelayService.clearCooldowns(CHAR_1, { clearGlobal: true, clearRecipes: true, clearRateLimit: false });

    const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
    expect(cooldowns.rateLimit.craftsThisMinute).toBe(1);
  });

  test('limits crafts per minute', () => {
    // Configure low limit for testing
    craftingTimeDelayService.updateDelayConfig({ maxCraftsPerMinute: 3, globalCooldown: 0 });

    // Record multiple crafts
    for (let i = 0; i < 3; i++) {
      craftingTimeDelayService.recordCraftingAction(CHAR_1, `recipe-${i}`);
    }

    const result = craftingTimeDelayService.canCraft(CHAR_1);
    expect(result.canCraft).toBe(false);
    expect(result.reason).toBe('rate_limited');
    expect(result.craftsThisMinute).toBe(3);
  });
});

// ============================================
// checkCraftingCooldowns Tests
// ============================================

describe('checkCraftingCooldowns', () => {
  test('returns success when can craft', () => {
    const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword', {
      skillLevel: 10
    });

    expect(result.success).toBe(true);
    expect(result.canCraft).toBe(true);
    expect(result.recipe).toBeDefined();
    expect(result.craftingDelay).toBeDefined();
  });

  test('returns error for unknown recipe', () => {
    const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'unknown-recipe');

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('RECIPE_NOT_FOUND');
  });

  test('returns cooldown info when blocked', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');

    expect(result.success).toBe(true);
    expect(result.canCraft).toBe(false);
    expect(result.cooldownType).toBe('global');
    expect(result.remainingMs).toBeGreaterThan(0);
  });
});

// ============================================
// recordCraftingAction Tests
// ============================================

describe('recordCraftingAction', () => {
  test('records craft and returns info', () => {
    const result = craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    expect(result.success).toBe(true);
    expect(result.characterId).toBe(String(CHAR_1));
    expect(result.recipeId).toBe('iron-sword');
    expect(result.craftedAt).toBeDefined();
    expect(result.globalCooldownEnds).toBeGreaterThan(result.craftedAt);
    expect(result.craftsThisMinute).toBe(1);
  });

  test('updates rate limit count', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
    craftingTimeDelayService.clearCooldowns(CHAR_1, { clearRateLimit: false });

    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'steel-dagger');
    craftingTimeDelayService.clearCooldowns(CHAR_1, { clearRateLimit: false });

    const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
    expect(cooldowns.rateLimit.craftsThisMinute).toBe(2);
  });
});

// ============================================
// clearCooldowns Tests
// ============================================

describe('clearCooldowns', () => {
  test('clears all cooldowns by default', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
    craftingTimeDelayService.clearCooldowns(CHAR_1);

    const result = craftingTimeDelayService.canCraft(CHAR_1);
    expect(result.canCraft).toBe(true);
  });

  test('can clear specific recipe only', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'steel-dagger');
    craftingTimeDelayService.clearCooldowns(CHAR_1, { clearGlobal: true, clearRecipes: true, recipeId: 'iron-sword' });

    const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
    // steel-dagger should still be on cooldown
    expect(cooldowns.recipes['steel-dagger']).toBeDefined();
    expect(cooldowns.recipes['iron-sword']).toBeUndefined();
  });

  test('can selectively clear components', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    craftingTimeDelayService.clearCooldowns(CHAR_1, {
      clearGlobal: true,
      clearRecipes: false,
      clearRateLimit: false
    });

    const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);
    expect(cooldowns.global.onCooldown).toBe(false);
    expect(cooldowns.recipes['iron-sword']).toBeDefined();
    expect(cooldowns.rateLimit.craftsThisMinute).toBe(1);
  });

  test('handles non-existent character', () => {
    const result = craftingTimeDelayService.clearCooldowns(9999);
    expect(result.success).toBe(true);
  });
});

// ============================================
// getCooldowns Tests
// ============================================

describe('getCooldowns', () => {
  test('returns all cooldown info', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);

    expect(cooldowns.characterId).toBe(String(CHAR_1));
    expect(cooldowns.timestamp).toBeDefined();
    expect(cooldowns.global).toBeDefined();
    expect(cooldowns.recipes).toBeDefined();
    expect(cooldowns.rateLimit).toBeDefined();
    expect(cooldowns.rateLimit.maxPerMinute).toBe(20);
  });

  test('shows active recipe cooldowns', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);

    expect(cooldowns.recipeCount).toBeGreaterThan(0);
    expect(cooldowns.recipes['iron-sword']).toBeDefined();
    expect(cooldowns.recipes['iron-sword'].recipeName).toBe('Iron Sword');
  });

  test('returns empty cooldowns for new character', () => {
    const cooldowns = craftingTimeDelayService.getCooldowns(9999);

    expect(cooldowns.global.onCooldown).toBe(false);
    expect(cooldowns.recipeCount).toBe(0);
    expect(cooldowns.rateLimit.craftsThisMinute).toBe(0);
  });
});

// ============================================
// calculateBatchDelay Tests
// ============================================

describe('calculateBatchDelay', () => {
  test('calculates batch delay', () => {
    const result = craftingTimeDelayService.calculateBatchDelay('health-potion', 5, {
      skillLevel: 10
    });

    expect(result.success).toBe(true);
    expect(result.quantity).toBe(5);
    expect(result.totalDelayMs).toBeGreaterThan(0);
    expect(result.perItemDelayMs).toBeGreaterThan(0);
  });

  test('returns error for unknown recipe', () => {
    const result = craftingTimeDelayService.calculateBatchDelay('unknown', 5);
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('RECIPE_NOT_FOUND');
  });

  test('returns error for invalid quantity', () => {
    const result = craftingTimeDelayService.calculateBatchDelay('health-potion', 0);
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('INVALID_QUANTITY');
  });

  test('scales with quantity', () => {
    const small = craftingTimeDelayService.calculateBatchDelay('health-potion', 2);
    const large = craftingTimeDelayService.calculateBatchDelay('health-potion', 10);

    expect(large.totalDelayMs).toBeGreaterThan(small.totalDelayMs);
  });
});

// ============================================
// Formatting Tests
// ============================================

describe('Formatting Functions', () => {
  describe('formatCooldownTime', () => {
    test('formats ready state', () => {
      expect(craftingTimeDelayService.formatCooldownTime(0)).toBe('Ready');
      expect(craftingTimeDelayService.formatCooldownTime(-100)).toBe('Ready');
    });

    test('formats seconds', () => {
      expect(craftingTimeDelayService.formatCooldownTime(5000)).toBe('5s');
      expect(craftingTimeDelayService.formatCooldownTime(1500)).toBe('2s');
    });

    test('formats minutes and seconds', () => {
      expect(craftingTimeDelayService.formatCooldownTime(65000)).toBe('1m 5s');
      expect(craftingTimeDelayService.formatCooldownTime(120000)).toBe('2m');
    });
  });

  describe('formatCooldownStatus', () => {
    test('formats cooldown status', () => {
      craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
      const cooldowns = craftingTimeDelayService.getCooldowns(CHAR_1);

      const formatted = craftingTimeDelayService.formatCooldownStatus(cooldowns);

      expect(formatted).toContain('Crafting Cooldowns');
      expect(formatted).toContain('Global:');
      expect(formatted).toContain('Crafts:');
    });
  });

  describe('formatCraftCheck', () => {
    test('formats ready to craft', () => {
      const checkResult = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');
      const formatted = craftingTimeDelayService.formatCraftCheck(checkResult);

      expect(formatted).toContain('Ready to craft');
      expect(formatted).toContain('Iron Sword');
    });

    test('formats cooldown message', () => {
      craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
      const checkResult = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');

      const formatted = craftingTimeDelayService.formatCraftCheck(checkResult);
      expect(formatted).toContain('wait');
    });
  });
});

// ============================================
// Configuration Tests
// ============================================

describe('Configuration', () => {
  describe('getDelayConfig', () => {
    test('returns config copy', () => {
      const config = craftingTimeDelayService.getDelayConfig();
      expect(config.globalCooldown).toBeDefined();
      expect(config.maxCraftsPerMinute).toBeDefined();
    });
  });

  describe('updateDelayConfig', () => {
    test('updates valid config values', () => {
      const result = craftingTimeDelayService.updateDelayConfig({
        globalCooldown: 5000,
        maxCraftsPerMinute: 10
      });

      expect(result.success).toBe(true);
      expect(result.applied.globalCooldown).toBe(5000);

      const config = craftingTimeDelayService.getDelayConfig();
      expect(config.globalCooldown).toBe(5000);
      expect(config.maxCraftsPerMinute).toBe(10);
    });

    test('updates rarity multipliers', () => {
      const result = craftingTimeDelayService.updateDelayConfig({
        rarityMultipliers: {
          epic: 3.0
        }
      });

      expect(result.success).toBe(true);

      const config = craftingTimeDelayService.getDelayConfig();
      expect(config.rarityMultipliers.epic).toBe(3.0);
    });

    test('ignores invalid config values', () => {
      const originalConfig = craftingTimeDelayService.getDelayConfig();

      craftingTimeDelayService.updateDelayConfig({
        invalidKey: 123,
        globalCooldown: 'not a number'
      });

      const config = craftingTimeDelayService.getDelayConfig();
      expect(config.globalCooldown).toBe(originalConfig.globalCooldown);
    });

    test('returns error for invalid input', () => {
      const result = craftingTimeDelayService.updateDelayConfig(null);
      expect(result.success).toBe(false);
    });
  });

  describe('resetDelayConfig', () => {
    test('resets config to defaults', () => {
      craftingTimeDelayService.updateDelayConfig({
        globalCooldown: 99999,
        maxCraftsPerMinute: 1
      });

      const result = craftingTimeDelayService.resetDelayConfig();

      expect(result.success).toBe(true);
      expect(result.config.globalCooldown).toBe(2000);
      expect(result.config.maxCraftsPerMinute).toBe(20);
    });
  });
});

// ============================================
// Edge Cases Tests
// ============================================

describe('Edge Cases', () => {
  test('handles string character IDs', () => {
    craftingTimeDelayService.recordCraftingAction('123', 'iron-sword');
    const result = craftingTimeDelayService.canCraft('123');
    expect(result.canCraft).toBe(false);
  });

  test('handles numeric string recipe IDs', () => {
    // Create a numeric recipe mock
    mockRecipes['12345'] = {
      id: '12345',
      name: 'Numeric Recipe',
      rarity: 'common'
    };

    const result = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, '12345');
    expect(result.success).toBe(true);

    delete mockRecipes['12345'];
  });

  test('cooldown state persists across calls', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');

    const check1 = craftingTimeDelayService.canCraft(CHAR_1);
    const check2 = craftingTimeDelayService.canCraft(CHAR_1);

    expect(check1.canCraft).toBe(false);
    expect(check2.canCraft).toBe(false);
    expect(check2.remainingMs).toBeLessThanOrEqual(check1.remainingMs);
  });

  test('getCooldownState creates state for new character', () => {
    const state = craftingTimeDelayService.getCooldownState(99999);
    expect(state).toBeDefined();
    expect(state.lastCraftTime).toBe(0);
    expect(state.recipeCooldowns).toBeDefined();
  });
});

// ============================================
// Integration Tests
// ============================================

describe('Integration', () => {
  test('full crafting workflow', async () => {
    // Check if can craft
    const preCheck = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'health-potion', {
      skillLevel: 5
    });
    expect(preCheck.canCraft).toBe(true);

    // Record the craft
    const record = craftingTimeDelayService.recordCraftingAction(CHAR_1, 'health-potion');
    expect(record.success).toBe(true);

    // Check cooldowns
    const postCheck = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'health-potion');
    expect(postCheck.canCraft).toBe(false);

    // Wait for global cooldown
    await new Promise(resolve => setTimeout(resolve, 2100));

    // Can craft different recipe
    const diffRecipe = craftingTimeDelayService.checkCraftingCooldowns(CHAR_1, 'iron-sword');
    expect(diffRecipe.canCraft).toBe(true);
  }, 10000);

  test('multiple characters crafting independently', () => {
    craftingTimeDelayService.recordCraftingAction(CHAR_1, 'iron-sword');
    craftingTimeDelayService.recordCraftingAction(CHAR_2, 'steel-dagger');

    const cooldowns1 = craftingTimeDelayService.getCooldowns(CHAR_1);
    const cooldowns2 = craftingTimeDelayService.getCooldowns(CHAR_2);

    expect(cooldowns1.recipes['iron-sword']).toBeDefined();
    expect(cooldowns1.recipes['steel-dagger']).toBeUndefined();

    expect(cooldowns2.recipes['steel-dagger']).toBeDefined();
    expect(cooldowns2.recipes['iron-sword']).toBeUndefined();
  });
});
