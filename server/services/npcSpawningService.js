/**
 * NPC Spawning Service
 * Manages NPC definitions, instances, and location-based spawning
 */

/**
 * NPC types
 */
const NPC_TYPES = {
  MERCHANT: 'merchant',
  QUEST_GIVER: 'quest_giver',
  GUARD: 'guard',
  ENEMY: 'enemy',
  TRAINER: 'trainer',
  INNKEEPER: 'innkeeper',
  GENERIC: 'generic'
};

const VALID_NPC_TYPES = Object.values(NPC_TYPES);

/**
 * NPC result codes
 */
const NPC_RESULTS = {
  SUCCESS: 'success',
  NPC_NOT_FOUND: 'npc_not_found',
  INSTANCE_NOT_FOUND: 'instance_not_found',
  INVALID_DATA: 'invalid_data',
  INVALID_TYPE: 'invalid_type',
  INVALID_LOCATION: 'invalid_location',
  DUPLICATE_NPC: 'duplicate_npc'
};

/**
 * NPC spawning events
 */
const NPC_EVENTS = {
  NPC_DEFINED: 'npc_defined',
  NPC_SPAWNED: 'npc_spawned',
  NPC_DESPAWNED: 'npc_despawned',
  NPC_MOVED: 'npc_moved'
};

/**
 * NPC definition registry: npcId -> npcDefinition
 * @type {Map<number, Object>}
 */
let npcDefinitions = new Map();

/**
 * NPC instances: instanceId -> npcInstance
 * @type {Map<string, Object>}
 */
let npcInstances = new Map();

/**
 * Location index: locationId -> Set of instanceIds
 * @type {Map<string, Set<string>>}
 */
let instancesByLocation = new Map();

/**
 * NPC ID counter
 */
let npcIdCounter = 0;

/**
 * Instance ID counter
 */
let instanceIdCounter = 0;

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function generateNpcId() {
  npcIdCounter++;
  return npcIdCounter;
}

function generateInstanceId() {
  instanceIdCounter++;
  return `npc_instance_${instanceIdCounter}`;
}

function validateNpcData(data) {
  if (!data || typeof data !== 'object') return { code: NPC_RESULTS.INVALID_DATA, reason: 'NPC data must be an object' };
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) return { code: NPC_RESULTS.INVALID_DATA, reason: 'name is required' };
  if (data.type !== undefined && !VALID_NPC_TYPES.includes(data.type)) return { code: NPC_RESULTS.INVALID_TYPE, reason: `type must be one of: ${VALID_NPC_TYPES.join(', ')}` };
  if (data.level !== undefined && (!Number.isInteger(data.level) || data.level < 1)) return { code: NPC_RESULTS.INVALID_DATA, reason: 'level must be a positive integer' };
  if (data.maxHealth !== undefined && (!Number.isInteger(data.maxHealth) || data.maxHealth < 1)) return { code: NPC_RESULTS.INVALID_DATA, reason: 'maxHealth must be a positive integer' };
  if (data.minHealth !== undefined && (!Number.isInteger(data.minHealth) || data.minHealth < 0)) return { code: NPC_RESULTS.INVALID_DATA, reason: 'minHealth must be a non-negative integer' };
  return null;
}

// ==========================================
// Public API
// ==========================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Define an NPC template
 * @param {Object} data - NPC definition
 * @param {string} data.name
 * @param {string} [data.type='generic']
 * @param {string} [data.description='']
 * @param {number} [data.level=1]
 * @param {number} [data.maxHealth=100]
 * @param {boolean} [data.isHostile=false]
 * @param {boolean} [data.isActive=true]
 * @param {Object} [data.stats={}]
 * @param {string[]} [data.dialogue=[]]
 * @returns {{ success: boolean, npc?, errorCode?, reason? }}
 */
function defineNpc(data) {
  const error = validateNpcData(data);
  if (error) return { success: false, reason: error.reason, errorCode: error.code };

  const id = generateNpcId();
  const npc = {
    id,
    name: data.name.trim(),
    type: data.type || NPC_TYPES.GENERIC,
    description: typeof data.description === 'string' ? data.description : '',
    level: Number.isInteger(data.level) ? data.level : 1,
    maxHealth: Number.isInteger(data.maxHealth) ? data.maxHealth : 100,
    isHostile: data.isHostile === true,
    isActive: data.isActive !== false,
    stats: (data.stats && typeof data.stats === 'object') ? { ...data.stats } : {},
    dialogue: Array.isArray(data.dialogue) ? [...data.dialogue] : [],
    createdAt: Date.now()
  };

  npcDefinitions.set(id, npc);
  emitEvent(NPC_EVENTS.NPC_DEFINED, { npc: { ...npc } });
  return { success: true, npc: { ...npc } };
}

/**
 * Get NPC definition by ID
 * @param {number} npcId
 * @returns {{ success: boolean, npc?, errorCode?, reason? }}
 */
function getNpcById(npcId) {
  const npc = npcDefinitions.get(npcId);
  if (!npc) return { success: false, reason: `NPC ${npcId} not found`, errorCode: NPC_RESULTS.NPC_NOT_FOUND };
  return { success: true, npc: { ...npc } };
}

/**
 * Get all NPC definitions
 * @returns {{ npcs: Object[], total: number }}
 */
function getAllNpcs() {
  const npcs = [...npcDefinitions.values()].map(n => ({ ...n }));
  return { npcs, total: npcs.length };
}

/**
 * Get NPCs by type
 * @param {string} type
 * @returns {{ success: boolean, npcs?, errorCode?, reason? }}
 */
function getNpcsByType(type) {
  if (!VALID_NPC_TYPES.includes(type)) {
    return { success: false, reason: `Invalid type: ${type}`, errorCode: NPC_RESULTS.INVALID_TYPE };
  }
  const npcs = [...npcDefinitions.values()].filter(n => n.type === type).map(n => ({ ...n }));
  return { success: true, npcs };
}

/**
 * Spawn an NPC instance at a location
 * @param {number} npcId - NPC definition ID
 * @param {string} locationId - location to spawn at
 * @param {Object} [options={}]
 * @param {number} [options.health] - starting health (defaults to maxHealth)
 * @returns {{ success: boolean, instance?, errorCode?, reason? }}
 */
function spawnNpc(npcId, locationId, options = {}) {
  if (!Number.isInteger(npcId) || npcId <= 0) {
    return { success: false, reason: 'Invalid npcId', errorCode: NPC_RESULTS.INVALID_DATA };
  }
  if (!locationId || typeof locationId !== 'string' || !locationId.trim()) {
    return { success: false, reason: 'locationId is required', errorCode: NPC_RESULTS.INVALID_LOCATION };
  }

  const npcResult = getNpcById(npcId);
  if (!npcResult.success) return { success: false, reason: npcResult.reason, errorCode: NPC_RESULTS.NPC_NOT_FOUND };

  const npc = npcResult.npc;
  const instanceId = generateInstanceId();
  const startingHealth = (Number.isInteger(options.health) && options.health >= 0)
    ? Math.min(options.health, npc.maxHealth)
    : npc.maxHealth;

  const instance = {
    instanceId,
    npcId,
    name: npc.name,
    type: npc.type,
    locationId: locationId.trim(),
    health: startingHealth,
    maxHealth: npc.maxHealth,
    isAlive: startingHealth > 0,
    isHostile: npc.isHostile,
    level: npc.level,
    spawnedAt: Date.now()
  };

  npcInstances.set(instanceId, instance);

  const loc = locationId.trim();
  if (!instancesByLocation.has(loc)) instancesByLocation.set(loc, new Set());
  instancesByLocation.get(loc).add(instanceId);

  emitEvent(NPC_EVENTS.NPC_SPAWNED, { instance: { ...instance } });
  return { success: true, instance: { ...instance } };
}

/**
 * Despawn an NPC instance
 * @param {string} instanceId
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function despawnNpc(instanceId) {
  const instance = npcInstances.get(instanceId);
  if (!instance) {
    return { success: false, reason: `Instance ${instanceId} not found`, errorCode: NPC_RESULTS.INSTANCE_NOT_FOUND };
  }

  // Remove from location index
  const locSet = instancesByLocation.get(instance.locationId);
  if (locSet) {
    locSet.delete(instanceId);
    if (locSet.size === 0) instancesByLocation.delete(instance.locationId);
  }

  npcInstances.delete(instanceId);
  emitEvent(NPC_EVENTS.NPC_DESPAWNED, { instanceId, npcId: instance.npcId, locationId: instance.locationId });
  return { success: true };
}

/**
 * Get all NPC instances at a location
 * @param {string} locationId
 * @returns {{ success: boolean, instances?, errorCode?, reason? }}
 */
function getNpcsAtLocation(locationId) {
  if (!locationId || typeof locationId !== 'string' || !locationId.trim()) {
    return { success: false, reason: 'locationId is required', errorCode: NPC_RESULTS.INVALID_LOCATION };
  }

  const loc = locationId.trim();
  const instanceIds = instancesByLocation.get(loc) || new Set();
  const instances = [...instanceIds].map(id => ({ ...npcInstances.get(id) })).filter(Boolean);
  return { success: true, instances };
}

/**
 * Get a specific NPC instance
 * @param {string} instanceId
 * @returns {{ success: boolean, instance?, errorCode?, reason? }}
 */
function getNpcInstance(instanceId) {
  const instance = npcInstances.get(instanceId);
  if (!instance) {
    return { success: false, reason: `Instance ${instanceId} not found`, errorCode: NPC_RESULTS.INSTANCE_NOT_FOUND };
  }
  return { success: true, instance: { ...instance } };
}

/**
 * Move an NPC instance to a different location
 * @param {string} instanceId
 * @param {string} newLocationId
 * @returns {{ success: boolean, instance?, errorCode?, reason? }}
 */
function moveNpcInstance(instanceId, newLocationId) {
  if (!newLocationId || typeof newLocationId !== 'string' || !newLocationId.trim()) {
    return { success: false, reason: 'newLocationId is required', errorCode: NPC_RESULTS.INVALID_LOCATION };
  }

  const instance = npcInstances.get(instanceId);
  if (!instance) {
    return { success: false, reason: `Instance ${instanceId} not found`, errorCode: NPC_RESULTS.INSTANCE_NOT_FOUND };
  }

  const oldLocation = instance.locationId;
  const newLoc = newLocationId.trim();

  // Update location index
  const oldSet = instancesByLocation.get(oldLocation);
  if (oldSet) {
    oldSet.delete(instanceId);
    if (oldSet.size === 0) instancesByLocation.delete(oldLocation);
  }

  instance.locationId = newLoc;
  if (!instancesByLocation.has(newLoc)) instancesByLocation.set(newLoc, new Set());
  instancesByLocation.get(newLoc).add(instanceId);

  emitEvent(NPC_EVENTS.NPC_MOVED, { instanceId, from: oldLocation, to: newLoc });
  return { success: true, instance: { ...instance } };
}

/**
 * Get all active instances
 * @returns {{ instances: Object[], total: number }}
 */
function getAllInstances() {
  const instances = [...npcInstances.values()].map(i => ({ ...i }));
  return { instances, total: instances.length };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  npcDefinitions.clear();
  npcInstances.clear();
  instancesByLocation.clear();
  eventListeners.clear();
  npcIdCounter = 0;
  instanceIdCounter = 0;
}

module.exports = {
  // Constants
  NPC_TYPES,
  NPC_RESULTS,
  NPC_EVENTS,

  // Events
  on,
  off,

  // NPC definitions
  defineNpc,
  getNpcById,
  getAllNpcs,
  getNpcsByType,

  // Spawning
  spawnNpc,
  despawnNpc,
  getNpcsAtLocation,
  getNpcInstance,
  moveNpcInstance,
  getAllInstances,

  // Testing
  reset
};
