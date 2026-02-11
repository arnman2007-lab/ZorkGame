/**
 * Tests for Stats Command
 */

const statsCommand = require('../server/commands/statsCommand');
const statPointAllocationService = require('../server/services/statPointAllocationService');

// Mock the stat point allocation service
jest.mock('../server/services/statPointAllocationService');

describe('Stats Command', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================
  // isStatsCommand Tests
  // ==========================================
  describe('isStatsCommand', () => {
    test('should recognize stats viewing commands', () => {
      expect(statsCommand.isStatsCommand('stats')).toBe(true);
      expect(statsCommand.isStatsCommand('stat')).toBe(true);
      expect(statsCommand.isStatsCommand('attributes')).toBe(true);
      expect(statsCommand.isStatsCommand('attrs')).toBe(true);
      expect(statsCommand.isStatsCommand('my stats')).toBe(true);
    });

    test('should recognize allocate commands', () => {
      expect(statsCommand.isStatsCommand('allocate')).toBe(true);
      expect(statsCommand.isStatsCommand('alloc')).toBe(true);
      expect(statsCommand.isStatsCommand('spend')).toBe(true);
      expect(statsCommand.isStatsCommand('allocate strength 5')).toBe(true);
    });

    test('should recognize respec commands', () => {
      expect(statsCommand.isStatsCommand('respec')).toBe(true);
      expect(statsCommand.isStatsCommand('reset')).toBe(true);
      expect(statsCommand.isStatsCommand('reset stats')).toBe(true);
    });

    test('should be case insensitive', () => {
      expect(statsCommand.isStatsCommand('STATS')).toBe(true);
      expect(statsCommand.isStatsCommand('Allocate')).toBe(true);
      expect(statsCommand.isStatsCommand('RESPEC')).toBe(true);
    });

    test('should reject non-stats commands', () => {
      expect(statsCommand.isStatsCommand('inventory')).toBe(false);
      expect(statsCommand.isStatsCommand('look')).toBe(false);
      expect(statsCommand.isStatsCommand('attack')).toBe(false);
      expect(statsCommand.isStatsCommand('')).toBe(false);
      expect(statsCommand.isStatsCommand(null)).toBe(false);
    });
  });

  // ==========================================
  // parseStatsCommand Tests
  // ==========================================
  describe('parseStatsCommand', () => {
    describe('view commands', () => {
      test('should parse basic stats command', () => {
        const result = statsCommand.parseStatsCommand('stats');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.VIEW);
      });

      test('should parse stats effective command', () => {
        const result = statsCommand.parseStatsCommand('stats effective');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.EFFECTIVE);
      });

      test('should parse stats with specific stat', () => {
        statPointAllocationService.getStatInfo.mockReturnValue({
          name: 'strength',
          displayName: 'Strength'
        });

        const result = statsCommand.parseStatsCommand('stats strength');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.VIEW);
        expect(result.viewStat).toBe('strength');
      });
    });

    describe('allocate commands', () => {
      test('should parse allocate help', () => {
        const result = statsCommand.parseStatsCommand('allocate');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.HELP);
        expect(result.helpType).toBe('allocate');
      });

      test('should parse single stat allocation', () => {
        statPointAllocationService.getStatInfo.mockReturnValue({
          name: 'strength'
        });

        const result = statsCommand.parseStatsCommand('allocate strength 5');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.ALLOCATE);
        expect(result.singleStat).toBe('strength');
        expect(result.singlePoints).toBe(5);
      });

      test('should parse allocate all command', () => {
        statPointAllocationService.getStatInfo.mockReturnValue({
          name: 'constitution'
        });

        const result = statsCommand.parseStatsCommand('allocate all constitution');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.ALLOCATE);
        expect(result.allocateAll).toBe(true);
        expect(result.stat).toBe('constitution');
      });

      test('should parse allocate with abbreviation', () => {
        statPointAllocationService.getStatInfo.mockReturnValue({
          name: 'strength'
        });

        const result = statsCommand.parseStatsCommand('allocate str');
        expect(result.isStats).toBe(true);
        expect(result.singleStat).toBe('strength');
        expect(result.singlePoints).toBe(1);
      });

      test('should parse multiple allocations', () => {
        statPointAllocationService.getStatInfo
          .mockReturnValueOnce({ name: 'strength' })
          .mockReturnValueOnce({ name: 'agility' });

        const result = statsCommand.parseStatsCommand('allocate str 3 agi 2');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.ALLOCATE);
        expect(result.allocations).toEqual({
          strength: 3,
          agility: 2
        });
      });

      test('should parse reverse order (number first)', () => {
        statPointAllocationService.getStatInfo
          .mockReturnValueOnce(null)
          .mockReturnValueOnce({ name: 'strength' });

        const result = statsCommand.parseStatsCommand('allocate 5 str');
        expect(result.isStats).toBe(true);
        expect(result.allocations).toEqual({ strength: 5 });
      });

      test('should handle allocate template', () => {
        const result = statsCommand.parseStatsCommand('allocate template warrior');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.TEMPLATE);
        expect(result.templateName).toBe('warrior');
        expect(result.applyTemplate).toBe(true);
      });
    });

    describe('respec commands', () => {
      test('should parse respec command', () => {
        const result = statsCommand.parseStatsCommand('respec');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.RESPEC);
      });

      test('should parse reset command', () => {
        const result = statsCommand.parseStatsCommand('reset');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.RESPEC);
      });

      test('should parse stats respec', () => {
        const result = statsCommand.parseStatsCommand('stats respec');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.RESPEC);
      });
    });

    describe('template commands', () => {
      test('should parse stats templates', () => {
        const result = statsCommand.parseStatsCommand('stats templates');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.TEMPLATE);
        expect(result.showTemplates).toBe(true);
      });

      test('should parse stats template <name>', () => {
        const result = statsCommand.parseStatsCommand('stats template mage');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.TEMPLATE);
        expect(result.templateName).toBe('mage');
      });
    });

    describe('preview commands', () => {
      test('should parse stats preview', () => {
        statPointAllocationService.getStatInfo.mockReturnValue({ name: 'strength' });

        const result = statsCommand.parseStatsCommand('stats preview str 5');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.PREVIEW);
        expect(result.allocations).toBeDefined();
      });
    });

    describe('help commands', () => {
      test('should parse stats help', () => {
        const result = statsCommand.parseStatsCommand('stats help');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.HELP);
      });

      test('should show help for unknown args', () => {
        statPointAllocationService.getStatInfo.mockReturnValue(null);

        const result = statsCommand.parseStatsCommand('stats blahblah');
        expect(result.isStats).toBe(true);
        expect(result.subcommand).toBe(statsCommand.SUBCOMMAND_TYPES.HELP);
        expect(result.unknownArg).toBe('blahblah');
      });
    });
  });

  // ==========================================
  // parseAllocationArgs Tests
  // ==========================================
  describe('parseAllocationArgs', () => {
    beforeEach(() => {
      statPointAllocationService.getStatInfo.mockImplementation((stat) => {
        const stats = {
          str: { name: 'strength' },
          strength: { name: 'strength' },
          agi: { name: 'agility' },
          agility: { name: 'agility' },
          con: { name: 'constitution' },
          constitution: { name: 'constitution' }
        };
        return stats[stat?.toLowerCase()] || null;
      });
    });

    test('should parse stat with no points (default 1)', () => {
      const result = statsCommand.parseAllocationArgs('str');
      expect(result.parsed).toEqual({ strength: 1 });
      expect(result.singleStat).toBe('strength');
      expect(result.singlePoints).toBe(1);
    });

    test('should parse stat with points', () => {
      const result = statsCommand.parseAllocationArgs('str 5');
      expect(result.parsed).toEqual({ strength: 5 });
    });

    test('should parse multiple stats', () => {
      const result = statsCommand.parseAllocationArgs('str 3 agi 2 con 1');
      expect(result.parsed).toEqual({
        strength: 3,
        agility: 2,
        constitution: 1
      });
      expect(result.singleStat).toBe(null);
    });

    test('should handle points before stat', () => {
      const result = statsCommand.parseAllocationArgs('5 str');
      expect(result.parsed).toEqual({ strength: 5 });
    });

    test('should accumulate same stat', () => {
      const result = statsCommand.parseAllocationArgs('str 3 str 2');
      expect(result.parsed).toEqual({ strength: 5 });
    });

    test('should return error for unknown stat', () => {
      const result = statsCommand.parseAllocationArgs('power 5');
      expect(result.error).toBeDefined();
    });

    test('should return error for empty input', () => {
      const result = statsCommand.parseAllocationArgs('');
      expect(result.error).toBeDefined();
    });
  });

  // ==========================================
  // executeStatsCommand Tests
  // ==========================================
  describe('executeStatsCommand', () => {
    test('should reject invalid character ID', async () => {
      const parsed = { isStats: true, subcommand: 'view' };
      const result = await statsCommand.executeStatsCommand(0, parsed);
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('INVALID_CHARACTER');
    });

    test('should execute view command', async () => {
      statPointAllocationService.getStatStatus.mockResolvedValue({
        success: true,
        characterName: 'TestChar',
        unallocatedPoints: 10
      });

      const parsed = { isStats: true, subcommand: 'view' };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(result.isStatsCommand).toBe(true);
    });

    test('should execute allocate command', async () => {
      statPointAllocationService.allocateStat.mockResolvedValue({
        success: true,
        stat: 'strength',
        newValue: 5
      });

      const parsed = {
        isStats: true,
        subcommand: 'allocate',
        singleStat: 'strength',
        singlePoints: 5
      };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(statPointAllocationService.allocateStat).toHaveBeenCalledWith(1, 'strength', 5);
    });

    test('should execute allocate all command', async () => {
      statPointAllocationService.getStatStatus.mockResolvedValue({
        success: true,
        unallocatedPoints: 20
      });
      statPointAllocationService.allocateStat.mockResolvedValue({
        success: true,
        stat: 'constitution',
        newValue: 20
      });

      const parsed = {
        isStats: true,
        subcommand: 'allocate',
        allocateAll: true,
        stat: 'constitution'
      };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(statPointAllocationService.allocateStat).toHaveBeenCalledWith(1, 'constitution', 20);
    });

    test('should execute multiple allocations', async () => {
      statPointAllocationService.allocateMultipleStats.mockResolvedValue({
        success: true,
        totalPointsAllocated: 10
      });

      const parsed = {
        isStats: true,
        subcommand: 'allocate',
        allocations: { strength: 5, agility: 5 }
      };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(statPointAllocationService.allocateMultipleStats).toHaveBeenCalledWith(1, {
        strength: 5,
        agility: 5
      });
    });

    test('should execute respec command', async () => {
      statPointAllocationService.getRespecInfo.mockResolvedValue({
        success: true,
        canRespec: true,
        totalAllocated: 30
      });
      statPointAllocationService.respecStats.mockResolvedValue({
        success: true,
        pointsRefunded: 30
      });

      const parsed = { isStats: true, subcommand: 'respec' };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(statPointAllocationService.respecStats).toHaveBeenCalledWith(1);
    });

    test('should execute preview command', async () => {
      statPointAllocationService.previewAllocation.mockResolvedValue({
        success: true,
        isPreview: true,
        canAllocate: true,
        pointsNeeded: 5
      });

      const parsed = {
        isStats: true,
        subcommand: 'preview',
        allocations: { strength: 5 }
      };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(result.isPreview).toBe(true);
    });

    test('should execute template show command', async () => {
      statPointAllocationService.getBuildTemplates.mockReturnValue({
        warrior: { name: 'Warrior' }
      });

      const parsed = {
        isStats: true,
        subcommand: 'template',
        showTemplates: true
      };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(result.templates).toBeDefined();
    });

    test('should execute template apply command', async () => {
      statPointAllocationService.getBuildTemplate.mockReturnValue({
        name: 'Warrior',
        distribution: { strength: 3 }
      });
      statPointAllocationService.allocateByTemplate.mockResolvedValue({
        success: true,
        templateUsed: 'Warrior'
      });

      const parsed = {
        isStats: true,
        subcommand: 'template',
        templateName: 'warrior',
        applyTemplate: true
      };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(statPointAllocationService.allocateByTemplate).toHaveBeenCalledWith(1, 'warrior');
    });

    test('should execute effective stats command', async () => {
      statPointAllocationService.getEffectiveStats.mockResolvedValue({
        success: true,
        effectiveStats: { strength: 20 }
      });

      const parsed = { isStats: true, subcommand: 'effective' };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(result.effectiveStats).toBeDefined();
    });

    test('should execute help command', async () => {
      const parsed = { isStats: true, subcommand: 'help' };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(true);
      expect(result.subcommand).toBe('help');
    });
  });

  // ==========================================
  // formatStatsResult Tests
  // ==========================================
  describe('formatStatsResult', () => {
    test('should format view result', () => {
      statPointAllocationService.formatStatStatus.mockReturnValue('Formatted stats');

      const result = {
        success: true,
        subcommand: 'view'
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(statPointAllocationService.formatStatStatus).toHaveBeenCalled();
    });

    test('should format allocate result', () => {
      statPointAllocationService.formatAllocationResult.mockReturnValue('Allocated');

      const result = {
        success: true,
        subcommand: 'allocate'
      };

      statsCommand.formatStatsResult(result);
      expect(statPointAllocationService.formatAllocationResult).toHaveBeenCalled();
    });

    test('should format respec result', () => {
      statPointAllocationService.formatRespecResult.mockReturnValue('Reset');

      const result = {
        success: true,
        subcommand: 'respec'
      };

      statsCommand.formatStatsResult(result);
      expect(statPointAllocationService.formatRespecResult).toHaveBeenCalled();
    });

    test('should format help result', () => {
      const result = {
        success: true,
        subcommand: 'help',
        helpType: 'general'
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(formatted).toContain('Stats Commands');
    });

    test('should format allocate help', () => {
      const result = {
        success: true,
        subcommand: 'help',
        helpType: 'allocate'
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(formatted).toContain('Allocation Help');
    });

    test('should format template list', () => {
      statPointAllocationService.capitalize.mockImplementation(s =>
        s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
      );

      const result = {
        success: true,
        subcommand: 'template',
        showTemplates: true,
        templates: {
          warrior: { name: 'Warrior', description: 'Strong', distribution: { strength: 3 } }
        }
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(formatted).toContain('Build Templates');
      expect(formatted).toContain('Warrior');
    });

    test('should format preview result', () => {
      const result = {
        success: true,
        subcommand: 'preview',
        canAllocate: true,
        currentPoints: 20,
        pointsNeeded: 10,
        pointsAfter: 10,
        changes: {
          strength: { displayName: 'Strength', current: 5, afterAllocation: 10, pointsToAdd: 5 }
        },
        derivedStatChanges: {}
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(formatted).toContain('Preview');
      expect(formatted).toContain('Strength');
    });

    test('should format effective stats', () => {
      statPointAllocationService.getConfig.mockReturnValue({
        allocatableStats: ['strength', 'agility']
      });

      const result = {
        success: true,
        subcommand: 'effective',
        characterName: 'TestChar',
        level: 10,
        race: 'human',
        class: 'warrior',
        effectiveStats: { strength: 20 },
        breakdown: {
          strength: { abbreviation: 'STR', base: 14, raceBonus: 2, allocated: 4, total: 20 },
          agility: { abbreviation: 'AGI', base: 10, raceBonus: 0, allocated: 0, total: 10 }
        },
        maxHealth: 150,
        maxMana: 60
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(formatted).toContain('Effective Stats');
      expect(formatted).toContain('STR');
      expect(formatted).toContain('Max Health');
    });

    test('should return error message on failure', () => {
      const result = {
        success: false,
        error: 'Something went wrong'
      };

      const formatted = statsCommand.formatStatsResult(result);
      expect(formatted).toBe('Something went wrong');
    });
  });

  // ==========================================
  // Edge Cases
  // ==========================================
  describe('edge cases', () => {
    test('should handle null input gracefully', () => {
      const result = statsCommand.parseStatsCommand(null);
      expect(result.isStats).toBe(false);
    });

    test('should handle empty string', () => {
      const result = statsCommand.parseStatsCommand('');
      expect(result.isStats).toBe(false);
    });

    test('should handle whitespace only', () => {
      const result = statsCommand.parseStatsCommand('   ');
      expect(result.isStats).toBe(false);
    });

    test('should handle parse error in executeStatsCommand', async () => {
      const parsed = {
        isStats: true,
        error: 'Parse error occurred'
      };

      const result = await statsCommand.executeStatsCommand(1, parsed);
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('PARSE_ERROR');
    });

    test('should handle respec when cannot respec', async () => {
      statPointAllocationService.getRespecInfo.mockResolvedValue({
        success: true,
        canRespec: false,
        totalAllocated: 0
      });

      const parsed = { isStats: true, subcommand: 'respec' };
      const result = await statsCommand.executeStatsCommand(1, parsed);

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('NOTHING_TO_RESET');
    });
  });
});
