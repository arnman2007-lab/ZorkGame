/**
 * Level-Up Notification Service
 * Handles sending level-up notifications and celebrations to players
 *
 * Features:
 * - Personal level-up notifications with stat info
 * - Room-wide celebration broadcasts
 * - Milestone celebration effects (ASCII art, special messages)
 * - Configurable celebration intensity
 * - Pending notification queue for offline players
 */

// ============================================
// Notification Types
// ============================================

const NOTIFICATION_TYPES = {
  LEVEL_UP: 'level_up',
  MILESTONE_REACHED: 'milestone_reached',
  STAT_POINTS_EARNED: 'stat_points_earned',
  MAX_LEVEL_REACHED: 'max_level_reached',
  MULTI_LEVEL_UP: 'multi_level_up',
  CELEBRATION_BROADCAST: 'celebration_broadcast'
};

// ============================================
// Celebration Configuration
// ============================================

const CELEBRATION_CONFIG = {
  // Enable/disable celebrations
  enabled: true,

  // Broadcast level-ups to room
  broadcastToRoom: true,

  // Only broadcast milestone levels to room
  onlyBroadcastMilestones: false,

  // Milestone levels that get special treatment
  milestoneLevels: [10, 25, 50, 75, 100],

  // Levels that get extra special celebration
  majorMilestones: [50, 100],

  // Max pending notifications per player
  maxPendingNotifications: 50
};

let config = { ...CELEBRATION_CONFIG };

// ============================================
// ASCII Art Templates
// ============================================

const ASCII_ART = {
  // Simple level-up banner
  simple: [
    '╔══════════════════════════════════════╗',
    '║           ★ LEVEL UP! ★              ║',
    '╚══════════════════════════════════════╝'
  ],

  // Standard level-up celebration
  standard: [
    '╔══════════════════════════════════════╗',
    '║     ✦ ✦ ✦   LEVEL UP!   ✦ ✦ ✦       ║',
    '║            ～～～～～～～               ║',
    '╚══════════════════════════════════════╝'
  ],

  // Milestone celebration (level 10, 25, etc)
  milestone: [
    '╔══════════════════════════════════════════════╗',
    '║   ★ ═══════════════════════════════════ ★   ║',
    '║   ║     ✦ MILESTONE ACHIEVED! ✦         ║   ║',
    '║   ║         ～～～～～～～～～               ║   ║',
    '║   ★ ═══════════════════════════════════ ★   ║',
    '╚══════════════════════════════════════════════╝'
  ],

  // Major milestone celebration (level 50, 100)
  major: [
    '╔══════════════════════════════════════════════════════╗',
    '║  ★ ★ ★ ═══════════════════════════════════ ★ ★ ★   ║',
    '║  ★     ╔═══════════════════════════════╗       ★   ║',
    '║  ★     ║   ✦ ✦ ✦ LEGENDARY! ✦ ✦ ✦      ║       ★   ║',
    '║  ★     ║      MAJOR MILESTONE          ║       ★   ║',
    '║  ★     ╚═══════════════════════════════╝       ★   ║',
    '║  ★ ★ ★ ═══════════════════════════════════ ★ ★ ★   ║',
    '╚══════════════════════════════════════════════════════╝'
  ],

  // Max level reached
  maxLevel: [
    '╔══════════════════════════════════════════════════════════╗',
    '║  ✦ ✦ ✦ ✦ ═══════════════════════════════════ ✦ ✦ ✦ ✦   ║',
    '║  ✦       ╔═════════════════════════════════╗       ✦   ║',
    '║  ✦       ║     ★ ★ ★ MAXIMUM LEVEL ★ ★ ★   ║       ✦   ║',
    '║  ✦       ║        CONGRATULATIONS!          ║       ✦   ║',
    '║  ✦       ║      You have reached the        ║       ✦   ║',
    '║  ✦       ║       pinnacle of power!         ║       ✦   ║',
    '║  ✦       ╚═════════════════════════════════╝       ✦   ║',
    '║  ✦ ✦ ✦ ✦ ═══════════════════════════════════ ✦ ✦ ✦ ✦   ║',
    '╚══════════════════════════════════════════════════════════╝'
  ]
};

// ============================================
// Celebration Messages
// ============================================

const CELEBRATION_MESSAGES = {
  // Random level-up messages
  levelUp: [
    'Your power grows stronger!',
    'You feel a surge of energy!',
    'Experience transforms into power!',
    'Your skills have improved!',
    'You grow more powerful!',
    'The path to mastery continues!',
    'Your training pays off!',
    'Power courses through your veins!'
  ],

  // Milestone messages
  milestone: [
    'A significant milestone in your journey!',
    'Your legend grows!',
    'The realm takes notice of your power!',
    'Your name echoes across the land!',
    'Few have achieved such heights!',
    'Your dedication is rewarded!'
  ],

  // Major milestone messages
  major: [
    'Your legend will be told for generations!',
    'The gods themselves take notice!',
    'You stand among the realm\'s mightiest!',
    'Tales of your power spread far and wide!',
    'You have achieved the extraordinary!'
  ],

  // Max level messages
  maxLevel: [
    'You have reached the pinnacle of mortal power!',
    'No greater heights remain to climb!',
    'You stand at the apex of all adventurers!',
    'The ultimate level of mastery is yours!',
    'You have become a living legend!'
  ]
};

// ============================================
// State Management
// ============================================

/**
 * Character-to-client mapping
 * Maps character IDs to WebSocket client IDs
 */
const characterToClient = new Map();

/**
 * Pending notifications for offline players
 * Maps character ID to array of notifications
 */
const pendingNotifications = new Map();

/**
 * WebSocket server reference
 */
let wss = null;

/**
 * Room occupancy tracker reference (for broadcast)
 */
let roomTracker = null;

// ============================================
// Configuration Functions
// ============================================

/**
 * Configure celebration settings
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Copy of current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset configuration to defaults
 */
function resetConfig() {
  config = { ...CELEBRATION_CONFIG };
}

// ============================================
// WebSocket & Room Setup
// ============================================

/**
 * Set the WebSocket server instance
 * @param {WebSocket.Server} webSocketServer - WebSocket server instance
 */
function setWebSocketServer(webSocketServer) {
  wss = webSocketServer;
}

/**
 * Get the WebSocket server instance
 * @returns {WebSocket.Server|null} WebSocket server or null if not set
 */
function getWebSocketServer() {
  return wss;
}

/**
 * Set the room occupancy tracker
 * @param {Object} tracker - Room occupancy tracker instance
 */
function setRoomTracker(tracker) {
  roomTracker = tracker;
}

/**
 * Get the room tracker
 * @returns {Object|null} Room tracker or null if not set
 */
function getRoomTracker() {
  return roomTracker;
}

// ============================================
// Character Registration
// ============================================

/**
 * Register a character's WebSocket connection
 * @param {number} characterId - Character ID
 * @param {string} clientId - WebSocket client ID
 */
function registerCharacter(characterId, clientId) {
  if (!characterId || !clientId) {
    return;
  }

  unregisterCharacter(characterId);
  characterToClient.set(characterId, clientId);
  deliverPendingNotifications(characterId);
}

/**
 * Unregister a character's WebSocket connection
 * @param {number} characterId - Character ID
 */
function unregisterCharacter(characterId) {
  if (!characterId) {
    return;
  }
  characterToClient.delete(characterId);
}

/**
 * Check if a character is online
 * @param {number} characterId - Character ID
 * @returns {boolean} True if character has an active connection
 */
function isCharacterOnline(characterId) {
  return characterToClient.has(characterId);
}

/**
 * Get the client ID for a character
 * @param {number} characterId - Character ID
 * @returns {string|null} Client ID or null
 */
function getClientIdForCharacter(characterId) {
  return characterToClient.get(characterId) || null;
}

// ============================================
// Notification Sending
// ============================================

/**
 * Send a notification to a character
 * If character is offline, stores the notification for later delivery
 * @param {number} characterId - Character ID to notify
 * @param {Object} notification - Notification message
 * @returns {Object} Result with delivery status
 */
function sendNotification(characterId, notification) {
  if (!characterId || !notification) {
    return { success: false, error: 'Invalid character ID or notification' };
  }

  if (!config.enabled) {
    return { success: false, error: 'Celebrations are disabled' };
  }

  const clientId = characterToClient.get(characterId);

  if (clientId && wss) {
    try {
      wss.sendToClient(clientId, notification);
      return {
        success: true,
        delivered: true,
        characterId,
        notificationType: notification.type
      };
    } catch (error) {
      queueNotification(characterId, notification);
      return {
        success: true,
        delivered: false,
        queued: true,
        characterId,
        notificationType: notification.type,
        error: error.message
      };
    }
  } else {
    queueNotification(characterId, notification);
    return {
      success: true,
      delivered: false,
      queued: true,
      characterId,
      notificationType: notification.type
    };
  }
}

/**
 * Queue a notification for later delivery
 * @param {number} characterId - Character ID
 * @param {Object} notification - Notification to queue
 */
function queueNotification(characterId, notification) {
  if (!pendingNotifications.has(characterId)) {
    pendingNotifications.set(characterId, []);
  }

  const queue = pendingNotifications.get(characterId);

  if (!notification.timestamp) {
    notification.timestamp = Date.now();
  }

  queue.push(notification);

  while (queue.length > config.maxPendingNotifications) {
    queue.shift();
  }
}

/**
 * Deliver pending notifications to a character
 * @param {number} characterId - Character ID
 * @returns {number} Number of notifications delivered
 */
function deliverPendingNotifications(characterId) {
  if (!pendingNotifications.has(characterId)) {
    return 0;
  }

  const queue = pendingNotifications.get(characterId);
  if (queue.length === 0) {
    return 0;
  }

  const clientId = characterToClient.get(characterId);
  if (!clientId || !wss) {
    return 0;
  }

  let delivered = 0;

  for (const notification of queue) {
    try {
      wss.sendToClient(clientId, notification);
      delivered++;
    } catch {
      break;
    }
  }

  if (delivered === queue.length) {
    pendingNotifications.delete(characterId);
  } else if (delivered > 0) {
    pendingNotifications.set(characterId, queue.slice(delivered));
  }

  return delivered;
}

/**
 * Get pending notifications for a character
 * @param {number} characterId - Character ID
 * @returns {Array} Array of pending notifications
 */
function getPendingNotifications(characterId) {
  return pendingNotifications.get(characterId) || [];
}

/**
 * Clear pending notifications for a character
 * @param {number} characterId - Character ID
 */
function clearPendingNotifications(characterId) {
  pendingNotifications.delete(characterId);
}

// ============================================
// Celebration Helpers
// ============================================

/**
 * Get a random message from an array
 * @param {string[]} messages - Array of messages
 * @returns {string} Random message
 */
function getRandomMessage(messages) {
  return messages[Math.floor(Math.random() * messages.length)];
}

/**
 * Determine celebration tier based on level
 * @param {number} level - The level reached
 * @param {boolean} isMaxLevel - Whether this is max level
 * @returns {string} Celebration tier: 'simple', 'standard', 'milestone', 'major', 'maxLevel'
 */
function getCelebrationTier(level, isMaxLevel = false) {
  if (isMaxLevel) {
    return 'maxLevel';
  }
  if (config.majorMilestones.includes(level)) {
    return 'major';
  }
  if (config.milestoneLevels.includes(level)) {
    return 'milestone';
  }
  return 'standard';
}

/**
 * Check if a level is a milestone
 * @param {number} level - Level to check
 * @returns {boolean} True if level is a milestone
 */
function isMilestoneLevel(level) {
  return config.milestoneLevels.includes(level) || config.majorMilestones.includes(level);
}

/**
 * Get ASCII art for celebration tier
 * @param {string} tier - Celebration tier
 * @returns {string[]} Array of ASCII art lines
 */
function getAsciiArt(tier) {
  return ASCII_ART[tier] || ASCII_ART.standard;
}

/**
 * Get celebration message for tier
 * @param {string} tier - Celebration tier
 * @returns {string} Random celebration message
 */
function getCelebrationMessage(tier) {
  switch (tier) {
    case 'maxLevel':
      return getRandomMessage(CELEBRATION_MESSAGES.maxLevel);
    case 'major':
      return getRandomMessage(CELEBRATION_MESSAGES.major);
    case 'milestone':
      return getRandomMessage(CELEBRATION_MESSAGES.milestone);
    default:
      return getRandomMessage(CELEBRATION_MESSAGES.levelUp);
  }
}

// ============================================
// Notification Creators
// ============================================

/**
 * Create a level-up notification
 * @param {Object} params - Notification parameters
 * @param {number} params.characterId - Character ID
 * @param {string} params.characterName - Character name
 * @param {number} params.oldLevel - Previous level
 * @param {number} params.newLevel - New level
 * @param {number} params.statPointsEarned - Stat points earned
 * @param {number} params.totalStatPoints - Total unallocated stat points
 * @param {boolean} params.isMaxLevel - Whether max level was reached
 * @param {Object} params.expProgress - Experience progress info
 * @returns {Object} Formatted notification
 */
function createLevelUpNotification({
  characterId,
  characterName,
  oldLevel,
  newLevel,
  statPointsEarned,
  totalStatPoints,
  isMaxLevel = false,
  expProgress = null
}) {
  const levelsGained = newLevel - oldLevel;
  const tier = getCelebrationTier(newLevel, isMaxLevel);
  const asciiArt = getAsciiArt(tier);
  const message = getCelebrationMessage(tier);

  const notification = {
    type: isMaxLevel ? NOTIFICATION_TYPES.MAX_LEVEL_REACHED :
          levelsGained > 1 ? NOTIFICATION_TYPES.MULTI_LEVEL_UP :
          NOTIFICATION_TYPES.LEVEL_UP,
    characterId,
    characterName,
    oldLevel,
    newLevel,
    levelsGained,
    statPointsEarned,
    totalStatPoints,
    tier,
    asciiArt,
    celebrationMessage: message,
    isMilestone: isMilestoneLevel(newLevel),
    isMaxLevel,
    expProgress,
    displayText: formatLevelUpDisplay({
      characterName,
      oldLevel,
      newLevel,
      levelsGained,
      statPointsEarned,
      totalStatPoints,
      tier,
      asciiArt,
      message,
      isMaxLevel,
      expProgress
    }),
    timestamp: Date.now()
  };

  return notification;
}

/**
 * Create a milestone notification
 * @param {Object} params - Notification parameters
 * @param {number} params.characterId - Character ID
 * @param {string} params.characterName - Character name
 * @param {number} params.level - Milestone level reached
 * @param {number} params.bonusPoints - Bonus stat points earned
 * @returns {Object} Formatted notification
 */
function createMilestoneNotification({
  characterId,
  characterName,
  level,
  bonusPoints
}) {
  const tier = getCelebrationTier(level);
  const isMajor = config.majorMilestones.includes(level);

  return {
    type: NOTIFICATION_TYPES.MILESTONE_REACHED,
    characterId,
    characterName,
    level,
    bonusPoints,
    tier,
    isMajor,
    displayText: `★ MILESTONE! Level ${level} reached! +${bonusPoints} bonus stat points!`,
    timestamp: Date.now()
  };
}

/**
 * Create a room broadcast notification for level-up
 * @param {Object} params - Notification parameters
 * @param {number} params.characterId - Character ID who leveled up
 * @param {string} params.characterName - Character name
 * @param {number} params.newLevel - New level
 * @param {boolean} params.isMilestone - Whether it's a milestone
 * @param {boolean} params.isMaxLevel - Whether max level was reached
 * @returns {Object} Formatted broadcast notification
 */
function createCelebrationBroadcast({
  characterId,
  characterName,
  newLevel,
  isMilestone = false,
  isMaxLevel = false
}) {
  let displayText;
  let effect = 'standard';

  if (isMaxLevel) {
    displayText = `★★★ ${characterName} has reached MAXIMUM LEVEL ${newLevel}! ★★★`;
    effect = 'legendary';
  } else if (config.majorMilestones.includes(newLevel)) {
    displayText = `★★ ${characterName} has achieved level ${newLevel}! A legendary milestone! ★★`;
    effect = 'major';
  } else if (isMilestone) {
    displayText = `★ ${characterName} has reached level ${newLevel}! ★`;
    effect = 'milestone';
  } else {
    displayText = `${characterName} has reached level ${newLevel}!`;
    effect = 'standard';
  }

  return {
    type: NOTIFICATION_TYPES.CELEBRATION_BROADCAST,
    characterId,
    characterName,
    newLevel,
    isMilestone,
    isMaxLevel,
    effect,
    displayText,
    timestamp: Date.now()
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format level-up display text
 * @param {Object} params - Display parameters
 * @returns {string} Formatted display text
 */
function formatLevelUpDisplay({
  characterName,
  oldLevel,
  newLevel,
  levelsGained,
  statPointsEarned,
  totalStatPoints,
  tier,
  asciiArt,
  message,
  isMaxLevel,
  expProgress
}) {
  const lines = [];

  // Add ASCII art
  lines.push('');
  lines.push(...asciiArt);
  lines.push('');

  // Level info
  if (levelsGained > 1) {
    lines.push(`You gained ${levelsGained} levels!`);
    lines.push(`Level ${oldLevel} → ${newLevel}`);
  } else {
    lines.push(`You are now level ${newLevel}!`);
  }

  lines.push('');

  // Celebration message
  lines.push(message);
  lines.push('');

  // Stat points
  lines.push(`+${statPointsEarned} stat points earned!`);
  lines.push(`Total unallocated: ${totalStatPoints}`);

  // Experience progress (if not max level)
  if (!isMaxLevel && expProgress) {
    lines.push('');
    lines.push(formatExpProgressBar(expProgress));
  }

  return lines.join('\n');
}

/**
 * Format experience progress bar
 * @param {Object} progress - Progress object from levelUpHandler
 * @returns {string} Formatted progress bar
 */
function formatExpProgressBar(progress) {
  if (!progress) {
    return '';
  }

  if (progress.isMaxLevel) {
    return `Level ${progress.currentLevel} (MAX) ★ ${progress.currentExp} XP`;
  }

  const barLength = 20;
  const filledLength = Math.floor((progress.percentage / 100) * barLength);
  const emptyLength = barLength - filledLength;
  const bar = '█'.repeat(filledLength) + '░'.repeat(emptyLength);

  return `Level ${progress.currentLevel} [${bar}] ${progress.percentage}% (${progress.expRemainingForNext} XP to next)`;
}

/**
 * Format a compact level-up message (for logs/chat)
 * @param {string} characterName - Character name
 * @param {number} oldLevel - Previous level
 * @param {number} newLevel - New level
 * @returns {string} Compact message
 */
function formatCompactLevelUp(characterName, oldLevel, newLevel) {
  const levelsGained = newLevel - oldLevel;
  if (levelsGained > 1) {
    return `${characterName} gained ${levelsGained} levels and is now level ${newLevel}!`;
  }
  return `${characterName} is now level ${newLevel}!`;
}

// ============================================
// High-Level Notification Functions
// ============================================

/**
 * Send a level-up celebration to a character
 * @param {Object} levelUpResult - Result from levelUpHandler.processLevelUp
 * @returns {Object} Notification result
 */
function notifyLevelUp(levelUpResult) {
  if (!levelUpResult || !levelUpResult.success || !levelUpResult.leveledUp) {
    return { success: false, error: 'Invalid level-up result' };
  }

  const notification = createLevelUpNotification({
    characterId: levelUpResult.characterId,
    characterName: levelUpResult.characterName,
    oldLevel: levelUpResult.oldLevel,
    newLevel: levelUpResult.newLevel,
    statPointsEarned: levelUpResult.statPointsEarned,
    totalStatPoints: levelUpResult.totalStatPoints,
    isMaxLevel: levelUpResult.newLevel >= 100,
    expProgress: levelUpResult.expProgress
  });

  return sendNotification(levelUpResult.characterId, notification);
}

/**
 * Send milestone notifications for a level-up
 * @param {Object} levelUpResult - Result from levelUpHandler.processLevelUp
 * @returns {Object[]} Array of notification results
 */
function notifyMilestones(levelUpResult) {
  if (!levelUpResult || !levelUpResult.milestonesReached || levelUpResult.milestonesReached.length === 0) {
    return [];
  }

  const results = [];

  for (const milestone of levelUpResult.milestonesReached) {
    const notification = createMilestoneNotification({
      characterId: levelUpResult.characterId,
      characterName: levelUpResult.characterName,
      level: milestone.level,
      bonusPoints: milestone.bonusPoints
    });

    results.push(sendNotification(levelUpResult.characterId, notification));
  }

  return results;
}

/**
 * Broadcast level-up to other players in the room
 * @param {Object} levelUpResult - Result from levelUpHandler.processLevelUp
 * @param {number} locationId - Current location ID
 * @returns {Object} Broadcast result
 */
function broadcastLevelUp(levelUpResult, locationId) {
  if (!levelUpResult || !levelUpResult.success || !levelUpResult.leveledUp) {
    return { success: false, error: 'Invalid level-up result' };
  }

  if (!config.enabled || !config.broadcastToRoom) {
    return { success: false, error: 'Room broadcasts disabled' };
  }

  const isMilestone = isMilestoneLevel(levelUpResult.newLevel);

  // Skip non-milestone broadcasts if configured
  if (config.onlyBroadcastMilestones && !isMilestone) {
    return { success: true, skipped: true, reason: 'Not a milestone level' };
  }

  const broadcast = createCelebrationBroadcast({
    characterId: levelUpResult.characterId,
    characterName: levelUpResult.characterName,
    newLevel: levelUpResult.newLevel,
    isMilestone,
    isMaxLevel: levelUpResult.newLevel >= 100
  });

  // If we have a room tracker and wss, broadcast to room
  if (roomTracker && wss && locationId) {
    const playersInRoom = roomTracker.getPlayersInLocation(locationId) || [];
    let sent = 0;

    for (const playerId of playersInRoom) {
      // Don't send to the player who leveled up (they get their own notification)
      if (playerId === levelUpResult.characterId) {
        continue;
      }

      const clientId = characterToClient.get(playerId);
      if (clientId) {
        try {
          wss.sendToClient(clientId, broadcast);
          sent++;
        } catch {
          // Ignore send errors
        }
      }
    }

    return {
      success: true,
      broadcast,
      locationId,
      playersSent: sent
    };
  }

  // No room tracker, return the broadcast for manual handling
  return {
    success: true,
    broadcast,
    manualBroadcastRequired: true
  };
}

/**
 * Complete level-up celebration (notify player + broadcast to room)
 * @param {Object} levelUpResult - Result from levelUpHandler.processLevelUp
 * @param {number} locationId - Current location ID for room broadcast
 * @returns {Object} Complete celebration result
 */
function celebrateLevelUp(levelUpResult, locationId = null) {
  const results = {
    playerNotification: null,
    milestoneNotifications: [],
    roomBroadcast: null
  };

  // Send main level-up notification
  results.playerNotification = notifyLevelUp(levelUpResult);

  // Send milestone notifications
  results.milestoneNotifications = notifyMilestones(levelUpResult);

  // Broadcast to room if applicable
  if (locationId) {
    results.roomBroadcast = broadcastLevelUp(levelUpResult, locationId);
  }

  return results;
}

// ============================================
// Statistics & Utilities
// ============================================

/**
 * Get statistics about notification state
 * @returns {Object} Statistics
 */
function getStats() {
  let totalPending = 0;
  for (const [, notifications] of pendingNotifications) {
    totalPending += notifications.length;
  }

  return {
    registeredCharacters: characterToClient.size,
    playersWithPendingNotifications: pendingNotifications.size,
    totalPendingNotifications: totalPending,
    enabled: config.enabled,
    broadcastToRoom: config.broadcastToRoom
  };
}

/**
 * Clear all state (useful for testing)
 */
function reset() {
  characterToClient.clear();
  pendingNotifications.clear();
  wss = null;
  roomTracker = null;
  config = { ...CELEBRATION_CONFIG };
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  NOTIFICATION_TYPES,
  ASCII_ART,
  CELEBRATION_MESSAGES,
  CELEBRATION_CONFIG,

  // Configuration
  configure,
  getConfig,
  resetConfig,

  // WebSocket & Room setup
  setWebSocketServer,
  getWebSocketServer,
  setRoomTracker,
  getRoomTracker,

  // Character registration
  registerCharacter,
  unregisterCharacter,
  isCharacterOnline,
  getClientIdForCharacter,

  // Core notification sending
  sendNotification,
  queueNotification,
  deliverPendingNotifications,
  getPendingNotifications,
  clearPendingNotifications,

  // Celebration helpers
  getRandomMessage,
  getCelebrationTier,
  isMilestoneLevel,
  getAsciiArt,
  getCelebrationMessage,

  // Notification creators
  createLevelUpNotification,
  createMilestoneNotification,
  createCelebrationBroadcast,

  // Formatting functions
  formatLevelUpDisplay,
  formatExpProgressBar,
  formatCompactLevelUp,

  // High-level notification functions
  notifyLevelUp,
  notifyMilestones,
  broadcastLevelUp,
  celebrateLevelUp,

  // Utilities
  getStats,
  reset
};
