/**
 * Tests for Stat Point Allocation Service
 */

const statPointAllocationService = require('../server/services/statPointAllocationService');
const levelUpHandler = require('../server/services/levelUpHandler');

// Mock database
jest.mock('../server/database', () => ({
  query: jest.fn(),
  queryOne: jest.fn()
}));

const db = require('../server/database');

describe('Stat Point Allocation Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================
  // Validation Tests
  // ==========================================
  describe('isValidStat', () => {
    test('should return true for valid stat names', () => {
      expect(statPointAllocationService.isValidStat('strength')).toBe(true);
      expect(statPointAllocationService.isValidStat('agility')).toBe(true);
      expect(statPointAllocationService.isValidStat('intelligence')).toBe(true);
      expect(statPointAllocationService.isValidStat('wisdom')).toBe(true);
      expect(statPointAllocationService.isValidStat('constitution')).toBe(true);
      expect(statPointAllocationService.isValidStat('charisma')).toBe(true);
    });

    test('should return false for invalid stat names', () => {
      expect(statPointAllocationService.isValidStat('power')).toBe(false);
      expect(statPointAllocationService.isValidStat('luck')).toBe(false);
      expect(statPointAllocationService.isValidStat('')).toBe(false);
      expect(statPointAllocationService.isValidStat(null)).toBe(false);
      expect(statPointAllocationService.isValidStat(undefined)).toBe(false);
    });

    test('should be case insensitive', () => {
      expect(statPointAllocationService.isValidStat('STRENGTH')).toBe(true);
      expect(statPointAllocationService.isValidStat('Agility')).toBe(true);
    });
  });

  describe('normalizeStat', () => {
    test('should normalize full stat names', () => {
      expect(statPointAllocationService.normalizeStat('strength')).toBe('strength');
      expect(statPointAllocationService.normalizeStat('STRENGTH')).toBe('strength');
      expect(statPointAllocationService.normalizeStat('Strength')).toBe('strength');
    });

    test('should handle abbreviations', () => {
      expect(statPointAllocationService.normalizeStat('str')).toBe('strength');
      expect(statPointAllocationService.normalizeStat('STR')).toBe('strength');
      expect(statPointAllocationService.normalizeStat('agi')).toBe('agility');
      expect(statPointAllocationService.normalizeStat('int')).toBe('intelligence');
      expect(statPointAllocationService.normalizeStat('wis')).toBe('wisdom');
      expect(statPointAllocationService.normalizeStat('con')).toBe('constitution');
      expect(statPointAllocationService.normalizeStat('cha')).toBe('charisma');
    });

    test('should handle partial matches (3+ chars)', () => {
      expect(statPointAllocationService.normalizeStat('stre')).toBe('strength');
      expect(statPointAllocationService.normalizeStat('intel')).toBe('intelligence');
      expect(statPointAllocationService.normalizeStat('const')).toBe('constitution');
    });

    test('should return null for invalid stats', () => {
      expect(statPointAllocationService.normalizeStat('power')).toBe(null);
      expect(statPointAllocationService.normalizeStat('')).toBe(null);
      expect(statPointAllocationService.normalizeStat(null)).toBe(null);
    });
  });

  describe('validateAllocation', () => {
    const mockCharacter = {
      stat_points: 10,
      allocated_stats_json: JSON.stringify({ strength: 5 })
    };

    test('should validate correct allocations', () => {
      const result = statPointAllocationService.validateAllocation(mockCharacter, 'strength', 5);
      expect(result.valid).toBe(true);
      expect(result.normalizedStat).toBe('strength');
    });

    test('should reject invalid stat names', () => {
      const result = statPointAllocationService.validateAllocation(mockCharacter, 'power', 5);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Invalid stat'))).toBe(true);
    });

    test('should reject negative points', () => {
      const result = statPointAllocationService.validateAllocation(mockCharacter, 'strength', -1);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('positive integer'))).toBe(true);
    });

    test('should reject insufficient points', () => {
      const result = statPointAllocationService.validateAllocation(mockCharacter, 'strength', 20);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Not enough stat points'))).toBe(true);
    });

    test('should reject if would exceed stat cap', () => {
      const charNearCap = {
        stat_points: 50,
        allocated_stats_json: JSON.stringify({ strength: 190 })
      };
      const result = statPointAllocationService.validateAllocation(charNearCap, 'strength', 20);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Cannot exceed'))).toBe(true);
    });
  });

  // ==========================================
  // Core Allocation Tests
  // ==========================================
  describe('getStatStatus', () => {
    test('should return stat status for valid character', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        level: 10,
        exp: 5000,
        race: 'human',
        class: 'warrior',
        stat_points: 25,
        allocated_stats_json: JSON.stringify({ strength: 10, constitution: 5 }),
        max_health: 125,
        max_mana: 50,
        health: 100,
        mana: 40
      });

      const result = await statPointAllocationService.getStatStatus(1);

      expect(result.success).toBe(true);
      expect(result.characterName).toBe('TestChar');
      expect(result.unallocatedPoints).toBe(25);
      expect(result.allocatedStats.strength).toBe(10);
      expect(result.allocatedStats.constitution).toBe(5);
      expect(result.totalAllocated).toBe(15);
      expect(result.statDetails).toBeDefined();
      expect(result.statDetails.strength.allocated).toBe(10);
    });

    test('should return error for invalid character ID', async () => {
      const result = await statPointAllocationService.getStatStatus(0);
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('INVALID_CHARACTER');
    });

    test('should return error for non-existent character', async () => {
      db.queryOne.mockResolvedValue(null);

      const result = await statPointAllocationService.getStatStatus(999);
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('CHARACTER_NOT_FOUND');
    });
  });

  describe('allocateStat', () => {
    const mockCharacter = {
      id: 1,
      name: 'TestChar',
      stat_points: 10,
      allocated_stats_json: null,
      max_health: 100,
      max_mana: 50
    };

    test('should allocate points to a stat', async () => {
      db.queryOne.mockResolvedValue(mockCharacter);
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateStat(1, 'strength', 5);

      expect(result.success).toBe(true);
      expect(result.stat).toBe('strength');
      expect(result.pointsAllocated).toBe(5);
      expect(result.previousValue).toBe(0);
      expect(result.newValue).toBe(5);
      expect(result.remainingPoints).toBe(5);
    });

    test('should update derived stats for constitution', async () => {
      db.queryOne.mockResolvedValue(mockCharacter);
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateStat(1, 'constitution', 3);

      expect(result.success).toBe(true);
      expect(result.derivedStatChanges.maxHealth).toEqual({
        change: 15, // 5 per con point
        newValue: 115
      });
    });

    test('should update derived stats for wisdom', async () => {
      db.queryOne.mockResolvedValue(mockCharacter);
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateStat(1, 'wisdom', 4);

      expect(result.success).toBe(true);
      expect(result.derivedStatChanges.maxMana).toEqual({
        change: 12, // 3 per wis point
        newValue: 62
      });
    });

    test('should update derived stats for intelligence', async () => {
      db.queryOne.mockResolvedValue(mockCharacter);
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateStat(1, 'intelligence', 5);

      expect(result.success).toBe(true);
      expect(result.derivedStatChanges.maxMana).toEqual({
        change: 10, // 2 per int point
        newValue: 60
      });
    });

    test('should reject insufficient points', async () => {
      db.queryOne.mockResolvedValue({
        ...mockCharacter,
        stat_points: 3
      });

      const result = await statPointAllocationService.allocateStat(1, 'strength', 5);

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('VALIDATION_ERROR');
    });

    test('should handle abbreviations', async () => {
      db.queryOne.mockResolvedValue(mockCharacter);
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateStat(1, 'str', 2);

      expect(result.success).toBe(true);
      expect(result.stat).toBe('strength');
    });
  });

  describe('allocateMultipleStats', () => {
    test('should allocate to multiple stats', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 20,
        allocated_stats_json: null,
        max_health: 100,
        max_mana: 50
      });
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateMultipleStats(1, {
        strength: 5,
        agility: 3,
        constitution: 2
      });

      expect(result.success).toBe(true);
      expect(result.totalPointsAllocated).toBe(10);
      expect(result.remainingPoints).toBe(10);
      expect(result.changes.strength.newValue).toBe(5);
      expect(result.changes.agility.newValue).toBe(3);
      expect(result.changes.constitution.newValue).toBe(2);
    });

    test('should reject if total exceeds available points', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 5,
        allocated_stats_json: null,
        max_health: 100,
        max_mana: 50
      });

      const result = await statPointAllocationService.allocateMultipleStats(1, {
        strength: 3,
        agility: 3
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('INSUFFICIENT_POINTS');
    });

    test('should reject empty allocations object', async () => {
      const result = await statPointAllocationService.allocateMultipleStats(1, {});

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('INVALID_ALLOCATIONS');
    });
  });

  // ==========================================
  // Preview Tests
  // ==========================================
  describe('previewAllocation', () => {
    test('should preview valid allocation', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        level: 10,
        stat_points: 15,
        allocated_stats_json: JSON.stringify({ strength: 5 }),
        max_health: 100,
        max_mana: 50
      });

      const result = await statPointAllocationService.previewAllocation(1, {
        strength: 5,
        agility: 3
      });

      expect(result.success).toBe(true);
      expect(result.isPreview).toBe(true);
      expect(result.canAllocate).toBe(true);
      expect(result.pointsNeeded).toBe(8);
      expect(result.changes.strength.current).toBe(5);
      expect(result.changes.strength.afterAllocation).toBe(10);
    });

    test('should indicate when cannot allocate', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 5,
        allocated_stats_json: null,
        max_health: 100,
        max_mana: 50
      });

      const result = await statPointAllocationService.previewAllocation(1, {
        strength: 10
      });

      expect(result.success).toBe(true);
      expect(result.canAllocate).toBe(false);
      expect(result.insufficientPoints).toBe(true);
    });
  });

  // ==========================================
  // Build Template Tests
  // ==========================================
  describe('getBuildTemplates', () => {
    test('should return all templates', () => {
      const templates = statPointAllocationService.getBuildTemplates();

      expect(templates).toBeDefined();
      expect(templates.warrior).toBeDefined();
      expect(templates.tank).toBeDefined();
      expect(templates.mage).toBeDefined();
      expect(templates.healer).toBeDefined();
      expect(templates.rogue).toBeDefined();
      expect(templates.balanced).toBeDefined();
    });

    test('each template should have name, description, distribution', () => {
      const templates = statPointAllocationService.getBuildTemplates();

      for (const template of Object.values(templates)) {
        expect(template.name).toBeDefined();
        expect(template.description).toBeDefined();
        expect(template.distribution).toBeDefined();
        expect(typeof template.distribution).toBe('object');
      }
    });
  });

  describe('getBuildTemplate', () => {
    test('should get specific template', () => {
      const warrior = statPointAllocationService.getBuildTemplate('warrior');

      expect(warrior).toBeDefined();
      expect(warrior.name).toBe('Warrior');
      expect(warrior.distribution.strength).toBeGreaterThan(0);
    });

    test('should be case insensitive', () => {
      expect(statPointAllocationService.getBuildTemplate('WARRIOR')).toBeDefined();
      expect(statPointAllocationService.getBuildTemplate('Mage')).toBeDefined();
    });

    test('should return null for unknown template', () => {
      expect(statPointAllocationService.getBuildTemplate('ninja')).toBe(null);
      expect(statPointAllocationService.getBuildTemplate('')).toBe(null);
    });
  });

  describe('allocateByTemplate', () => {
    test('should allocate points by template distribution', async () => {
      db.queryOne
        .mockResolvedValueOnce({
          id: 1,
          name: 'TestChar',
          stat_points: 12,
          allocated_stats_json: null,
          max_health: 100,
          max_mana: 50
        })
        .mockResolvedValueOnce({
          id: 1,
          name: 'TestChar',
          stat_points: 12,
          allocated_stats_json: null,
          max_health: 100,
          max_mana: 50
        });
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.allocateByTemplate(1, 'warrior');

      expect(result.success).toBe(true);
      expect(result.templateUsed).toBe('Warrior');
      expect(result.totalPointsAllocated).toBe(12);
    });

    test('should reject unknown template', async () => {
      const result = await statPointAllocationService.allocateByTemplate(1, 'ninja');

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('UNKNOWN_TEMPLATE');
    });

    test('should reject if no points available', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 0,
        allocated_stats_json: null,
        max_health: 100,
        max_mana: 50
      });

      const result = await statPointAllocationService.allocateByTemplate(1, 'warrior');

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('NO_POINTS');
    });
  });

  // ==========================================
  // Respec Tests
  // ==========================================
  describe('calculateRespecCost', () => {
    test('should return free for first respec', () => {
      const cost = statPointAllocationService.calculateRespecCost(10, 0);

      expect(cost.isFree).toBe(true);
      expect(cost.cost).toBe(0);
      expect(cost.freeRespecsRemaining).toBe(1);
    });

    test('should return cost after free respecs used', () => {
      const cost = statPointAllocationService.calculateRespecCost(20, 1);

      expect(cost.isFree).toBe(false);
      expect(cost.cost).toBeGreaterThan(0);
      expect(cost.freeRespecsRemaining).toBe(0);
    });

    test('should scale cost with level', () => {
      const costLow = statPointAllocationService.calculateRespecCost(10, 1);
      const costHigh = statPointAllocationService.calculateRespecCost(50, 1);

      expect(costHigh.cost).toBeGreaterThan(costLow.cost);
    });
  });

  describe('respecStats', () => {
    test('should reset all allocated stats', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        level: 10,
        stat_points: 0,
        allocated_stats_json: JSON.stringify({ strength: 20, agility: 10, constitution: 15 }),
        max_health: 175, // base 100 + 15*5
        max_mana: 50,
        copper: 50000,
        respec_count: 0,
        last_respec_at: null
      });
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.respecStats(1);

      expect(result.success).toBe(true);
      expect(result.pointsRefunded).toBe(45);
      expect(result.newStatPoints).toBe(45);
      expect(result.wasFree).toBe(true);
      expect(result.derivedStatChanges.maxHealth.change).toBe(-75); // lost 15 con * 5
    });

    test('should reject if nothing to reset', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 20,
        allocated_stats_json: null,
        max_health: 100,
        max_mana: 50,
        copper: 10000,
        respec_count: 0,
        last_respec_at: null
      });

      const result = await statPointAllocationService.respecStats(1);

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('NOTHING_TO_RESET');
    });

    test('should respect cooldown', async () => {
      const recentRespec = new Date();
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 0,
        allocated_stats_json: JSON.stringify({ strength: 10 }),
        max_health: 100,
        max_mana: 50,
        copper: 50000,
        respec_count: 1,
        last_respec_at: recentRespec
      });

      const result = await statPointAllocationService.respecStats(1);

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('RESPEC_COOLDOWN');
    });

    test('should allow respec with force flag', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        stat_points: 0,
        allocated_stats_json: JSON.stringify({ strength: 10 }),
        max_health: 100,
        max_mana: 50,
        copper: 0, // No gold
        respec_count: 5,
        last_respec_at: new Date() // On cooldown
      });
      db.query.mockResolvedValue({ affectedRows: 1 });

      const result = await statPointAllocationService.respecStats(1, true);

      expect(result.success).toBe(true);
    });
  });

  describe('getRespecInfo', () => {
    test('should return respec info', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        level: 20,
        stat_points: 0,
        allocated_stats_json: JSON.stringify({ strength: 30 }),
        copper: 50000,
        respec_count: 0,
        last_respec_at: null
      });

      const result = await statPointAllocationService.getRespecInfo(1);

      expect(result.success).toBe(true);
      expect(result.totalAllocated).toBe(30);
      expect(result.canRespec).toBe(true);
      expect(result.cost.isFree).toBe(true);
      expect(result.onCooldown).toBe(false);
    });
  });

  // ==========================================
  // Effective Stats Tests
  // ==========================================
  describe('getEffectiveStats', () => {
    beforeEach(() => {
      // Mock class and race services
      jest.mock('../server/services/classService', () => ({
        getClassByName: jest.fn().mockResolvedValue({
          startingStats: { strength: 14, agility: 12, constitution: 12 }
        }),
        calculateStartingStats: jest.fn().mockReturnValue({
          strength: 14, agility: 12, intelligence: 10,
          wisdom: 10, constitution: 12, charisma: 10
        })
      }));

      jest.mock('../server/services/raceService', () => ({
        getRaceByName: jest.fn().mockResolvedValue({
          statBonuses: { strength: 2, constitution: 1 }
        })
      }));
    });

    test('should return effective stats combining all sources', async () => {
      db.queryOne.mockResolvedValue({
        id: 1,
        name: 'TestChar',
        race: 'human',
        class: 'warrior',
        level: 10,
        allocated_stats_json: JSON.stringify({ strength: 10, agility: 5 }),
        max_health: 150,
        max_mana: 60
      });

      const result = await statPointAllocationService.getEffectiveStats(1);

      expect(result.success).toBe(true);
      expect(result.effectiveStats).toBeDefined();
      expect(result.breakdown).toBeDefined();
      expect(result.maxHealth).toBe(150);
      expect(result.maxMana).toBe(60);
    });

    test('should return error for invalid character', async () => {
      const result = await statPointAllocationService.getEffectiveStats(0);
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('INVALID_CHARACTER');
    });
  });

  // ==========================================
  // Formatting Tests
  // ==========================================
  describe('formatAllocationResult', () => {
    test('should format single stat allocation', () => {
      const result = {
        success: true,
        stat: 'strength',
        statDisplayName: 'Strength',
        pointsAllocated: 5,
        previousValue: 10,
        newValue: 15,
        remainingPoints: 20,
        derivedStatChanges: {}
      };

      const formatted = statPointAllocationService.formatAllocationResult(result);

      expect(formatted).toContain('Strength');
      expect(formatted).toContain('10');
      expect(formatted).toContain('15');
      expect(formatted).toContain('+5');
    });

    test('should format multiple stat allocation', () => {
      const result = {
        success: true,
        changes: {
          strength: { displayName: 'Strength', previousValue: 0, newValue: 5, pointsAdded: 5 },
          agility: { displayName: 'Agility', previousValue: 0, newValue: 3, pointsAdded: 3 }
        },
        remainingPoints: 12,
        derivedStatChanges: {}
      };

      const formatted = statPointAllocationService.formatAllocationResult(result);

      expect(formatted).toContain('Strength');
      expect(formatted).toContain('Agility');
    });

    test('should include derived stat changes', () => {
      const result = {
        success: true,
        stat: 'constitution',
        statDisplayName: 'Constitution',
        pointsAllocated: 4,
        previousValue: 0,
        newValue: 4,
        remainingPoints: 16,
        derivedStatChanges: {
          maxHealth: { change: 20, newValue: 120 }
        }
      };

      const formatted = statPointAllocationService.formatAllocationResult(result);

      expect(formatted).toContain('Max Health');
      expect(formatted).toContain('+20');
    });
  });

  describe('formatStatStatus', () => {
    test('should format stat status', () => {
      const status = {
        success: true,
        characterName: 'TestHero',
        level: 15,
        race: 'elf',
        class: 'ranger',
        unallocatedPoints: 25,
        allocatedStats: { strength: 10, agility: 15 },
        totalAllocated: 25,
        statDetails: {
          strength: { abbreviation: 'STR', allocated: 10 },
          agility: { abbreviation: 'AGI', allocated: 15 },
          intelligence: { abbreviation: 'INT', allocated: 0 },
          wisdom: { abbreviation: 'WIS', allocated: 0 },
          constitution: { abbreviation: 'CON', allocated: 0 },
          charisma: { abbreviation: 'CHA', allocated: 0 }
        },
        maxHealth: 100,
        maxMana: 50
      };

      const formatted = statPointAllocationService.formatStatStatus(status);

      expect(formatted).toContain('TestHero');
      expect(formatted).toContain('25 UNALLOCATED');
      expect(formatted).toContain('STR');
      expect(formatted).toContain('AGI');
    });
  });

  describe('generateStatBar', () => {
    test('should generate visual bar', () => {
      const bar = statPointAllocationService.generateStatBar(50, 100, 10);
      expect(bar).toBe('[█████░░░░░]');
    });

    test('should handle zero value', () => {
      const bar = statPointAllocationService.generateStatBar(0, 100, 10);
      expect(bar).toBe('[░░░░░░░░░░]');
    });

    test('should handle max value', () => {
      const bar = statPointAllocationService.generateStatBar(100, 100, 10);
      expect(bar).toBe('[██████████]');
    });
  });

  // ==========================================
  // Stat Info Tests
  // ==========================================
  describe('getStatInfo', () => {
    test('should return stat info for valid stat', () => {
      const info = statPointAllocationService.getStatInfo('strength');

      expect(info).toBeDefined();
      expect(info.name).toBe('strength');
      expect(info.displayName).toBe('Strength');
      expect(info.abbreviation).toBe('STR');
      expect(info.description).toBeDefined();
    });

    test('should handle abbreviations', () => {
      const info = statPointAllocationService.getStatInfo('con');
      expect(info.name).toBe('constitution');
    });

    test('should return null for invalid stat', () => {
      expect(statPointAllocationService.getStatInfo('power')).toBe(null);
    });
  });

  describe('getAllStats', () => {
    test('should return all stat info objects', () => {
      const stats = statPointAllocationService.getAllStats();

      expect(stats).toHaveLength(6);
      expect(stats.every(s => s.name && s.displayName && s.abbreviation)).toBe(true);
    });
  });

  // ==========================================
  // Configuration Tests
  // ==========================================
  describe('getConfig', () => {
    test('should return configuration', () => {
      const config = statPointAllocationService.getConfig();

      expect(config.maxPointsPerStat).toBeDefined();
      expect(config.allocatableStats).toBeDefined();
      expect(config.buildTemplates).toBeDefined();
    });

    test('should return a copy (not reference)', () => {
      const config1 = statPointAllocationService.getConfig();
      const config2 = statPointAllocationService.getConfig();

      config1.maxPointsPerStat = 999;
      expect(config2.maxPointsPerStat).not.toBe(999);
    });
  });

  // ==========================================
  // Currency Formatting Tests
  // ==========================================
  describe('formatCurrency', () => {
    test('should format copper only', () => {
      expect(statPointAllocationService.formatCurrency(50)).toBe('50 copper');
    });

    test('should format silver and copper', () => {
      expect(statPointAllocationService.formatCurrency(350)).toBe('3 silver, 50 copper');
    });

    test('should format gold, silver, copper', () => {
      expect(statPointAllocationService.formatCurrency(12345)).toBe('1 gold, 23 silver, 45 copper');
    });

    test('should handle zero', () => {
      expect(statPointAllocationService.formatCurrency(0)).toBe('0 copper');
    });
  });
});
