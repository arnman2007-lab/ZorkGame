/**
 * NPC Schedule Service
 * Manages time-based NPC schedules - what NPCs do during different time periods.
 * Integrates with timeOfDayService to provide dynamic NPC availability and activities.
 */

const timeSvc = require('./timeOfDayService');

// Time periods (mirrors timeOfDayService TIME_PERIODS)
const TIME_PERIODS = {
  MIDNIGHT:  'midnight',
  DAWN:      'dawn',
  MORNING:   'morning',
  AFTERNOON: 'afternoon',
  EVENING:   'evening',
  NIGHT:     'night'
};

// NPC schedule type identifiers
const NPC_SCHEDULE_TYPES = {
  MERCHANT:    'merchant',
  GUARD:       'guard',
  INNKEEPER:   'innkeeper',
  FARMER:      'farmer',
  WANDERER:    'wanderer',
  QUEST_GIVER: 'quest_giver',
  HEALER:      'healer',
  BANKER:      'banker',
  BLACKSMITH:  'blacksmith',
  ENTERTAINER: 'entertainer'
};

// Activity types
const ACTIVITIES = {
  SLEEPING:   'sleeping',
  WORKING:    'working',
  RESTING:    'resting',
  WANDERING:  'wandering',
  PATROLLING: 'patrolling',
  EATING:     'eating',
  PREPARING:  'preparing',
  PERFORMING: 'performing',
  CLOSED:     'closed',
  TRAINING:   'training'
};

// Whether each activity allows player interaction
const ACTIVITY_AVAILABILITY = {
  [ACTIVITIES.SLEEPING]:   { available: false, reason: 'is sleeping' },
  [ACTIVITIES.WORKING]:    { available: true,  reason: 'is available' },
  [ACTIVITIES.RESTING]:    { available: true,  reason: 'is resting but can talk' },
  [ACTIVITIES.WANDERING]:  { available: true,  reason: 'is wandering nearby' },
  [ACTIVITIES.PATROLLING]: { available: true,  reason: 'is on patrol' },
  [ACTIVITIES.EATING]:     { available: false, reason: 'is eating' },
  [ACTIVITIES.PREPARING]:  { available: false, reason: 'is not ready yet' },
  [ACTIVITIES.PERFORMING]: { available: true,  reason: 'is performing' },
  [ACTIVITIES.CLOSED]:     { available: false, reason: 'is closed for the night' },
  [ACTIVITIES.TRAINING]:   { available: false, reason: 'is training and cannot be disturbed' }
};

// Helper to build a schedule entry
function entry(activity, description) {
  return { activity, description };
}

// NPC schedules: type -> period -> { activity, description }
const NPC_SCHEDULES = {
  [NPC_SCHEDULE_TYPES.MERCHANT]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,  'The merchant is fast asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.SLEEPING,  'The merchant is still sleeping.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,   'The merchant is open for business.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,   'The merchant is busy with customers.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.CLOSED,    'The merchant is closing up shop for the night.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.RESTING,   'The merchant has retired for the evening.')
  },
  [NPC_SCHEDULE_TYPES.GUARD]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.PATROLLING, 'The guard is on night watch.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.PATROLLING, 'The guard patrols as dawn breaks.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.PATROLLING, 'The guard is on morning patrol.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.PATROLLING, 'The guard is keeping watch.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.PATROLLING, 'The guard patrols as evening falls.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.PATROLLING, 'The guard is on night patrol.')
  },
  [NPC_SCHEDULE_TYPES.INNKEEPER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,  'The innkeeper is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.SLEEPING,  'The innkeeper is still resting.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,   'The innkeeper is preparing breakfast.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,   'The innkeeper is tending the common room.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.WORKING,   'The innkeeper is serving the evening crowd.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.WORKING,   'The innkeeper keeps a late watch for weary travellers.')
  },
  [NPC_SCHEDULE_TYPES.FARMER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,  'The farmer is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.PREPARING, 'The farmer is preparing for the day\'s work.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,   'The farmer is tending the fields.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,   'The farmer is busy with the harvest.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.RESTING,   'The farmer is resting after a hard day.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.SLEEPING,  'The farmer has retired for the night.')
  },
  [NPC_SCHEDULE_TYPES.WANDERER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.WANDERING, 'The wanderer roams in the dark.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.WANDERING, 'The wanderer watches the sunrise.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WANDERING, 'The wanderer drifts through the area.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WANDERING, 'The wanderer passes through.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.WANDERING, 'The wanderer wanders as dusk falls.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.WANDERING, 'The wanderer moves through the darkness.')
  },
  [NPC_SCHEDULE_TYPES.QUEST_GIVER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,  'The quest giver is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.SLEEPING,  'The quest giver is still in bed.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,   'The quest giver is ready to assign tasks.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,   'The quest giver awaits worthy adventurers.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.RESTING,   'The quest giver is winding down for the day.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.RESTING,   'The quest giver is resting but may speak briefly.')
  },
  [NPC_SCHEDULE_TYPES.HEALER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,  'The healer is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.PREPARING, 'The healer is preparing morning remedies.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,   'The healer\'s clinic is open.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,   'The healer tends to patients.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.CLOSED,    'The healer\'s clinic is closed for the night.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.SLEEPING,  'The healer is asleep but may wake for emergencies.')
  },
  [NPC_SCHEDULE_TYPES.BANKER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING, 'The banker is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.SLEEPING, 'The banker has not yet arrived.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,  'The bank is open for transactions.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,  'The banker handles transactions.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.CLOSED,   'The bank is closed for the day.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.CLOSED,   'The bank vault is sealed for the night.')
  },
  [NPC_SCHEDULE_TYPES.BLACKSMITH]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,  'The blacksmith is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.PREPARING, 'The blacksmith is lighting the forge.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.WORKING,   'The blacksmith\'s forge is roaring.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.WORKING,   'The blacksmith hammers at the anvil.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.CLOSED,    'The blacksmith is banking the forge for the night.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.RESTING,   'The blacksmith rests after a long day at the forge.')
  },
  [NPC_SCHEDULE_TYPES.ENTERTAINER]: {
    [TIME_PERIODS.MIDNIGHT]:  entry(ACTIVITIES.SLEEPING,   'The entertainer is asleep.'),
    [TIME_PERIODS.DAWN]:      entry(ACTIVITIES.SLEEPING,   'The entertainer sleeps late.'),
    [TIME_PERIODS.MORNING]:   entry(ACTIVITIES.RESTING,    'The entertainer is relaxing before the show.'),
    [TIME_PERIODS.AFTERNOON]: entry(ACTIVITIES.PREPARING,  'The entertainer is rehearsing.'),
    [TIME_PERIODS.EVENING]:   entry(ACTIVITIES.PERFORMING, 'The entertainer performs for the crowd.'),
    [TIME_PERIODS.NIGHT]:     entry(ACTIVITIES.PERFORMING, 'The entertainer gives a late-night performance.')
  }
};

// Registered NPC instances: npcId -> { scheduleType, npcName }
let registeredNpcs = new Map();

// Schedule change listeners
let scheduleChangeListeners = [];

// ==========================================
// Event integration with timeOfDayService
// ==========================================

function _handlePeriodChanged({ oldPeriod, newPeriod }) {
  if (!oldPeriod || !newPeriod) return;
  registeredNpcs.forEach((data, npcId) => {
    const schedule = NPC_SCHEDULES[data.scheduleType];
    if (!schedule) return;
    const prevEntry = schedule[oldPeriod];
    const newEntry  = schedule[newPeriod];
    if (prevEntry && newEntry && prevEntry.activity !== newEntry.activity) {
      const payload = {
        npcId,
        npcName:          data.npcName,
        scheduleType:     data.scheduleType,
        previousPeriod:   oldPeriod,
        newPeriod,
        previousActivity: prevEntry.activity,
        newActivity:      newEntry.activity,
        description:      newEntry.description
      };
      scheduleChangeListeners.forEach(cb => cb(payload));
    }
  });
}

timeSvc.on('period_changed', _handlePeriodChanged);

// ==========================================
// Public API — schedule lookups
// ==========================================

/**
 * Get all NPC schedule type names
 * @returns {string[]}
 */
function getAllScheduleTypes() {
  return Object.values(NPC_SCHEDULE_TYPES);
}

/**
 * Get the full schedule (all periods) for an NPC type
 * @param {string} npcType
 * @returns {Object|null}
 */
function getSchedule(npcType) {
  return NPC_SCHEDULES[npcType] || null;
}

/**
 * Get the schedule entry for a specific NPC type and time period
 * @param {string} npcType
 * @param {string} period
 * @returns {{ activity: string, description: string }|null}
 */
function getScheduleForPeriod(npcType, period) {
  const schedule = NPC_SCHEDULES[npcType];
  if (!schedule) return null;
  return schedule[period] || null;
}

/**
 * Get the activity name for an NPC type at a given period
 * @param {string} npcType
 * @param {string} period
 * @returns {string|null}
 */
function getNpcActivity(npcType, period) {
  const e = getScheduleForPeriod(npcType, period);
  return e ? e.activity : null;
}

/**
 * Check if an NPC type is available for player interaction at a given period
 * @param {string} npcType
 * @param {string} period
 * @returns {boolean}
 */
function isNpcAvailable(npcType, period) {
  const activity = getNpcActivity(npcType, period);
  if (!activity) return false;
  const avail = ACTIVITY_AVAILABILITY[activity];
  return avail ? avail.available : false;
}

/**
 * Get the availability reason for an NPC type at a given period
 * @param {string} npcType
 * @param {string} period
 * @returns {string}
 */
function getAvailabilityReason(npcType, period) {
  const activity = getNpcActivity(npcType, period);
  if (!activity) return 'is unavailable';
  const avail = ACTIVITY_AVAILABILITY[activity];
  return avail ? avail.reason : 'is unavailable';
}

// ==========================================
// Public API — current-time helpers
// ==========================================

/**
 * Get the current time period from timeOfDayService
 * @returns {string}
 */
function getCurrentPeriod() {
  return timeSvc.getCurrentPeriod();
}

/**
 * Get current activity for an NPC type (uses current game time)
 * @param {string} npcType
 * @returns {string|null}
 */
function getCurrentActivity(npcType) {
  return getNpcActivity(npcType, getCurrentPeriod());
}

/**
 * Check if an NPC type is available for interaction right now
 * @param {string} npcType
 * @returns {boolean}
 */
function isAvailableNow(npcType) {
  return isNpcAvailable(npcType, getCurrentPeriod());
}

/**
 * Format current status of an NPC type as a text string
 * @param {string} npcType
 * @returns {string}
 */
function formatNpcScheduleStatus(npcType) {
  const period = getCurrentPeriod();
  const e = getScheduleForPeriod(npcType, period);
  if (!e) return 'Status unknown.';
  const avail = ACTIVITY_AVAILABILITY[e.activity];
  const suffix = avail && !avail.available ? ' (unavailable)' : '';
  return `${e.description}${suffix}`;
}

// ==========================================
// Public API — NPC instance registration
// ==========================================

/**
 * Register an NPC instance with a schedule type
 * @param {string|number} npcId
 * @param {string} scheduleType
 * @param {Object} [options] - { npcName }
 * @returns {boolean} true if registered successfully
 */
function registerNpc(npcId, scheduleType, options = {}) {
  if (npcId == null || !scheduleType) return false;
  if (!NPC_SCHEDULES[scheduleType]) return false;
  registeredNpcs.set(String(npcId), {
    scheduleType,
    npcName: options.npcName || `NPC ${npcId}`
  });
  return true;
}

/**
 * Unregister an NPC instance
 * @param {string|number} npcId
 * @returns {boolean} true if removed
 */
function unregisterNpc(npcId) {
  const key = String(npcId);
  if (!registeredNpcs.has(key)) return false;
  registeredNpcs.delete(key);
  return true;
}

/**
 * Get current status for a registered NPC
 * @param {string|number} npcId
 * @returns {Object|null}
 */
function getNpcStatus(npcId) {
  const data = registeredNpcs.get(String(npcId));
  if (!data) return null;
  const period = getCurrentPeriod();
  const e = getScheduleForPeriod(data.scheduleType, period);
  if (!e) return null;
  const avail = ACTIVITY_AVAILABILITY[e.activity];
  return {
    npcId:              String(npcId),
    npcName:            data.npcName,
    scheduleType:       data.scheduleType,
    period,
    activity:           e.activity,
    description:        e.description,
    available:          avail ? avail.available : false,
    availabilityReason: avail ? avail.reason : 'is unavailable'
  };
}

/**
 * Get count of registered NPCs
 * @returns {number}
 */
function getRegisteredNpcCount() {
  return registeredNpcs.size;
}

// ==========================================
// Public API — events
// ==========================================

/**
 * Subscribe to NPC schedule change events (fires when an NPC changes activity due to time)
 * @param {Function} cb
 */
function onScheduleChange(cb) {
  if (typeof cb === 'function') scheduleChangeListeners.push(cb);
}

/**
 * Remove schedule change listener
 * @param {Function} cb
 */
function offScheduleChange(cb) {
  scheduleChangeListeners = scheduleChangeListeners.filter(l => l !== cb);
}

// ==========================================
// Reset (for testing)
// ==========================================

/**
 * Reset all state — call timeSvc.reset() BEFORE this when both need resetting
 */
function reset() {
  registeredNpcs.clear();
  scheduleChangeListeners = [];
  timeSvc.off('period_changed', _handlePeriodChanged);
  timeSvc.on('period_changed', _handlePeriodChanged);
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  NPC_SCHEDULE_TYPES,
  ACTIVITIES,
  ACTIVITY_AVAILABILITY,
  NPC_SCHEDULES,
  TIME_PERIODS,
  // Schedule lookups
  getAllScheduleTypes,
  getSchedule,
  getScheduleForPeriod,
  getNpcActivity,
  isNpcAvailable,
  getAvailabilityReason,
  // Current-time helpers
  getCurrentPeriod,
  getCurrentActivity,
  isAvailableNow,
  formatNpcScheduleStatus,
  // NPC instance registration
  registerNpc,
  unregisterNpc,
  getNpcStatus,
  getRegisteredNpcCount,
  // Events
  onScheduleChange,
  offScheduleChange,
  // Testing
  reset
};
