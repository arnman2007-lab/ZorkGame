/**
 * Party Experience Service
 * Handles experience sharing among party members
 * When a party member gains experience, it can be shared with nearby party members
 */

const partyService = require('./partyService');
const experienceGainService = require('./experienceGainService');
const db = require('../database');

// ============================================
// Constants
// ============================================

/**
 * Experience sharing modes
 */
const SHARING_MODES = {
  EQUAL: 'equal',           // Split equally among all members
  PROXIMITY: 'proximity',   // Only share with nearby members
  CONTRIBUTION: 'contribution' // Share based on contribution (combat)
};

/**
 * Experience sharing result codes
 */
const SHARING_RESULTS = {
  SUCCESS: 'success',
  NOT_IN_PARTY: 'not_in_party',
  PARTY_NOT_FOUND: 'party_not_found',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_EXPERIENCE: 'invalid_experience',
  NO_ELIGIBLE_MEMBERS: 'no_eligible_members',
  DATABASE_ERROR: 'database_error'
};

/**
 * Default configuration for experience sharing
 */
const DEFAULT_CONFIG = {
  // Default sharing mode
  sharingMode: SHARING_MODES.EQUAL,

  // Base party bonus per additional member (10% per member)
  partyBonusPerMember: 0.10,

  // Maximum total party bonus (50% max)
  maxPartyBonus: 0.50,

  // Minimum share percentage each member receives (10%)
  minSharePercentage: 0.10,

  // Level range for experience sharing
  // Members outside this range get reduced/no exp
  levelRangeForFullExp: 5,

  // Reduction per level outside range (10% per level)
  levelRangePenaltyPerLevel: 0.10,

  // Maximum level difference to receive any exp
  maxLevelDifference: 10,

  // Minimum level difference where penalty kicks in
  levelDifferenceThreshold: 5,

  // Range for proximity sharing (same map only if true)
  requireSameMap: true,

  // Maximum distance for proximity sharing (grid units)
  proximityRange: 20
};

/**
 * Current configuration
 */
let config = { ...DEFAULT_CONFIG };

// ============================================
// Configuration
// ============================================

/**
 * Configure the party experience service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset configuration to defaults
 */
function resetConfig() {
  config = { ...DEFAULT_CONFIG };
}

// ============================================
// Party Bonus Calculation
// ============================================

/**
 * Calculate party bonus multiplier based on party size
 * @param {number} partySize - Number of party members
 * @returns {number} Bonus multiplier (e.g., 1.3 for 30% bonus)
 */
function calculatePartyBonus(partySize) {
  if (!partySize || partySize <= 1) {
    return 1.0;
  }

  // Additional members beyond the first
  const additionalMembers = partySize - 1;

  // Calculate bonus (capped at max)
  const bonus = Math.min(
    additionalMembers * config.partyBonusPerMember,
    config.maxPartyBonus
  );

  return 1.0 + bonus;
}

/**
 * Calculate level-based share modifier
 * Higher/lower level members may receive reduced experience
 * @param {number} memberLevel - Level of the member receiving exp
 * @param {number} sourceLevel - Level of the character who earned the exp
 * @returns {number} Share modifier (0.0 to 1.0)
 */
function calculateLevelShareModifier(memberLevel, sourceLevel) {
  if (!memberLevel || !sourceLevel) {
    return 1.0;
  }

  const levelDiff = Math.abs(memberLevel - sourceLevel);

  // No penalty within threshold
  if (levelDiff <= config.levelDifferenceThreshold) {
    return 1.0;
  }

  // Beyond max difference, no exp
  if (levelDiff > config.maxLevelDifference) {
    return 0.0;
  }

  // Calculate penalty for levels outside threshold
  const penaltyLevels = levelDiff - config.levelDifferenceThreshold;
  const penalty = penaltyLevels * config.levelRangePenaltyPerLevel;

  return Math.max(0.0, 1.0 - penalty);
}

// ============================================
// Share Calculation
// ============================================

/**
 * Calculate how experience should be distributed among party members
 * @param {number} baseExperience - Base experience earned
 * @param {Array} members - Array of party members with levels
 * @param {Object} options - Sharing options
 * @param {number} options.sourceCharacterId - ID of character who earned exp
 * @param {number} options.sourceLevel - Level of source character
 * @param {Object} [options.contributions] - Map of characterId -> contribution percentage
 * @returns {Object} Share calculation result
 */
function calculateExperienceShares(baseExperience, members, options = {}) {
  if (!baseExperience || baseExperience <= 0) {
    return {
      success: false,
      error: 'Invalid experience amount',
      errorCode: SHARING_RESULTS.INVALID_EXPERIENCE
    };
  }

  if (!members || !Array.isArray(members) || members.length === 0) {
    return {
      success: false,
      error: 'No eligible members',
      errorCode: SHARING_RESULTS.NO_ELIGIBLE_MEMBERS
    };
  }

  const { sourceCharacterId, sourceLevel = 1, contributions = {} } = options;
  const partySize = members.length;

  // Calculate party bonus
  const partyBonus = calculatePartyBonus(partySize);
  const bonusExp = Math.floor(baseExperience * partyBonus);

  // Calculate shares for each member
  const shares = [];
  let totalDistributed = 0;

  for (const member of members) {
    const memberId = member.characterId || member.id;
    const memberLevel = member.level || 1;

    // Calculate base share
    let sharePercentage;

    if (config.sharingMode === SHARING_MODES.CONTRIBUTION && contributions[memberId]) {
      // Use contribution percentage if available
      sharePercentage = contributions[memberId];
    } else {
      // Equal share
      sharePercentage = 1 / partySize;
    }

    // Ensure minimum share
    sharePercentage = Math.max(sharePercentage, config.minSharePercentage / partySize);

    // Calculate level modifier
    const levelModifier = calculateLevelShareModifier(memberLevel, sourceLevel);

    // Calculate final experience for this member
    let memberExp = Math.floor(bonusExp * sharePercentage * levelModifier);

    // Ensure at least 1 exp if they qualify at all
    if (levelModifier > 0 && memberExp < 1) {
      memberExp = 1;
    }

    shares.push({
      characterId: memberId,
      characterName: member.characterName || member.name,
      level: memberLevel,
      sharePercentage: parseFloat((sharePercentage * 100).toFixed(1)),
      levelModifier: parseFloat(levelModifier.toFixed(2)),
      experience: memberExp,
      isSource: memberId === sourceCharacterId
    });

    totalDistributed += memberExp;
  }

  return {
    success: true,
    baseExperience,
    partySize,
    partyBonus: parseFloat(partyBonus.toFixed(2)),
    bonusExperience: bonusExp,
    totalDistributed,
    shares,
    sharingMode: config.sharingMode
  };
}

// ============================================
// Experience Distribution
// ============================================

/**
 * Distribute experience to all party members
 * @param {number} characterId - Character who earned the experience
 * @param {number} experience - Amount of experience earned
 * @param {string} source - Source of experience (combat, quest, crafting)
 * @param {Object} [metadata={}] - Additional metadata
 * @returns {Promise<Object>} Distribution result
 */
async function distributePartyExperience(characterId, experience, source, metadata = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: SHARING_RESULTS.INVALID_CHARACTER
    };
  }

  // Validate experience
  if (!experience || experience <= 0) {
    return {
      success: false,
      error: 'Invalid experience amount',
      errorCode: SHARING_RESULTS.INVALID_EXPERIENCE
    };
  }

  // Check if character is in a party
  const party = partyService.getCharacterParty(characterId);
  if (!party) {
    // Not in party - award full experience to just this character
    return await awardSoloExperience(characterId, experience, source, metadata);
  }

  // Get party members with their levels
  const membersResult = partyService.getPartyMembers(party.id);
  if (!membersResult.success || !membersResult.members || membersResult.members.length === 0) {
    return {
      success: false,
      error: 'Failed to get party members',
      errorCode: SHARING_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Get level data for all members
  const membersWithLevels = await getPartyMembersWithLevels(membersResult.members);
  if (membersWithLevels.length === 0) {
    return {
      success: false,
      error: 'No eligible members found',
      errorCode: SHARING_RESULTS.NO_ELIGIBLE_MEMBERS
    };
  }

  // Get source character's level
  const sourceCharacter = membersWithLevels.find(m => m.characterId === characterId);
  const sourceLevel = sourceCharacter ? sourceCharacter.level : 1;

  // Calculate shares
  const shareCalculation = calculateExperienceShares(experience, membersWithLevels, {
    sourceCharacterId: characterId,
    sourceLevel,
    contributions: metadata.contributions || {}
  });

  if (!shareCalculation.success) {
    return shareCalculation;
  }

  // Award experience to each member
  const results = [];
  let successCount = 0;

  for (const share of shareCalculation.shares) {
    if (share.experience > 0) {
      const awardResult = await experienceGainService.awardExperience(
        share.characterId,
        share.experience,
        source,
        {
          ...metadata,
          partyShare: true,
          partyId: party.id,
          sourceCharacterId: characterId,
          sharePercentage: share.sharePercentage
        }
      );

      results.push({
        characterId: share.characterId,
        characterName: share.characterName,
        experience: share.experience,
        success: awardResult.success,
        isSource: share.isSource,
        newExp: awardResult.newExp
      });

      if (awardResult.success) {
        successCount++;
      }
    }
  }

  return {
    success: successCount > 0,
    partyId: party.id,
    partyName: party.name,
    baseExperience: experience,
    partyBonus: shareCalculation.partyBonus,
    bonusExperience: shareCalculation.bonusExperience,
    totalDistributed: shareCalculation.totalDistributed,
    source,
    results,
    successCount,
    memberCount: membersWithLevels.length,
    message: formatDistributionMessage(shareCalculation, results)
  };
}

/**
 * Award experience to a solo player (not in party)
 * @param {number} characterId - Character ID
 * @param {number} experience - Experience amount
 * @param {string} source - Experience source
 * @param {Object} metadata - Additional metadata
 * @returns {Promise<Object>} Award result
 */
async function awardSoloExperience(characterId, experience, source, metadata) {
  const result = await experienceGainService.awardExperience(
    characterId,
    experience,
    source,
    { ...metadata, partyShare: false }
  );

  return {
    success: result.success,
    partyId: null,
    partyName: null,
    baseExperience: experience,
    partyBonus: 1.0,
    bonusExperience: experience,
    totalDistributed: result.success ? experience : 0,
    source,
    results: [{
      characterId,
      characterName: result.characterName,
      experience,
      success: result.success,
      isSource: true,
      newExp: result.newExp
    }],
    successCount: result.success ? 1 : 0,
    memberCount: 1,
    message: result.message
  };
}

/**
 * Get party members with their character levels
 * @param {Array} members - Party members from partyService
 * @returns {Promise<Array>} Members with level data
 */
async function getPartyMembersWithLevels(members) {
  if (!members || members.length === 0) {
    return [];
  }

  const memberIds = members.map(m => m.characterId);

  try {
    // Query character levels from database
    const placeholders = memberIds.map(() => '?').join(',');
    const characters = await db.query(
      `SELECT id, name, level FROM characters WHERE id IN (${placeholders})`,
      memberIds
    );

    // Map levels to members
    const levelMap = new Map();
    for (const char of characters) {
      levelMap.set(char.id, { level: char.level, name: char.name });
    }

    return members.map(m => ({
      characterId: m.characterId,
      characterName: m.characterName,
      level: levelMap.get(m.characterId)?.level || 1,
      isLeader: m.isLeader
    }));
  } catch (error) {
    console.error('[PartyExperience] Error getting member levels:', error);
    // Return members with default level 1
    return members.map(m => ({
      characterId: m.characterId,
      characterName: m.characterName,
      level: 1,
      isLeader: m.isLeader
    }));
  }
}

// ============================================
// Formatting
// ============================================

/**
 * Format experience distribution message
 * @param {Object} calculation - Share calculation result
 * @param {Array} results - Award results
 * @returns {string} Formatted message
 */
function formatDistributionMessage(calculation, results) {
  if (!calculation || !results || !Array.isArray(results) || results.length === 0) {
    return '';
  }

  const lines = [];

  // Header
  lines.push('*** PARTY EXPERIENCE ***');

  // Show bonus
  if (calculation.partyBonus > 1.0) {
    const bonusPct = Math.round((calculation.partyBonus - 1) * 100);
    lines.push(`Party bonus: +${bonusPct}% (${calculation.partySize} members)`);
  }

  // Show distribution
  lines.push(`Experience shared:`);
  for (const result of results) {
    if (result.success) {
      const marker = result.isSource ? '*' : ' ';
      lines.push(`${marker} ${result.characterName}: +${result.experience} XP`);
    }
  }

  return lines.join('\n');
}

/**
 * Format compact distribution message
 * @param {Object} result - Distribution result
 * @returns {string} Compact message
 */
function formatDistributionCompact(result) {
  if (!result || !result.success) {
    return '';
  }

  const sourceResult = result.results.find(r => r.isSource);
  if (sourceResult) {
    return `+${sourceResult.experience} XP (Party: ${result.memberCount})`;
  }

  return `Party XP distributed to ${result.successCount}/${result.memberCount} members`;
}

// ============================================
// Preview Functions
// ============================================

/**
 * Preview experience distribution without awarding
 * @param {number} characterId - Character ID
 * @param {number} experience - Experience amount
 * @returns {Object} Preview of distribution
 */
function previewDistribution(characterId, experience) {
  // Check if character is in a party
  const party = partyService.getCharacterParty(characterId);
  if (!party) {
    return {
      inParty: false,
      characterId,
      experience,
      partyBonus: 1.0,
      shares: [{
        characterId,
        sharePercentage: 100,
        experience
      }]
    };
  }

  // Get party members
  const membersResult = partyService.getPartyMembers(party.id);
  if (!membersResult.success) {
    return {
      inParty: true,
      partyId: party.id,
      error: 'Failed to get party members'
    };
  }

  // Create mock members with default levels for preview
  const mockMembers = membersResult.members.map(m => ({
    characterId: m.characterId,
    characterName: m.characterName,
    level: 1 // Default level for preview
  }));

  // Calculate shares
  const calculation = calculateExperienceShares(experience, mockMembers, {
    sourceCharacterId: characterId,
    sourceLevel: 1
  });

  return {
    inParty: true,
    partyId: party.id,
    partyName: party.name,
    ...calculation
  };
}

// ============================================
// Reset
// ============================================

/**
 * Reset service state (for testing)
 */
function reset() {
  resetConfig();
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  SHARING_MODES,
  SHARING_RESULTS,
  DEFAULT_CONFIG,

  // Configuration
  configure,
  getConfig,
  resetConfig,

  // Calculation functions
  calculatePartyBonus,
  calculateLevelShareModifier,
  calculateExperienceShares,

  // Distribution functions
  distributePartyExperience,
  awardSoloExperience,
  getPartyMembersWithLevels,

  // Formatting
  formatDistributionMessage,
  formatDistributionCompact,

  // Preview
  previewDistribution,

  // Reset
  reset
};
