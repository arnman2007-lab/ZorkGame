/**
 * NPC Greeting Randomizer Service
 * Manages multiple greeting templates per NPC and selects contextually appropriate ones.
 * Supports first-visit vs returning player greetings, weighted random selection,
 * and variable substitution in greeting text.
 */

// Greeting context types
const GREETING_CONTEXT = {
  FIRST_VISIT: 'first_visit',
  RETURNING: 'returning',
  AFTER_QUEST: 'after_quest',
  HOSTILE: 'hostile',
  FRIENDLY: 'friendly',
  DEFAULT: 'default'
};

// Variable placeholder pattern: {variableName}
const VARIABLE_PATTERN = /\{(\w+)\}/g;

/**
 * Greeting template registry: npcId -> context -> GreetingTemplate[]
 * @type {Map<string, Map<string, Array>>}
 */
let greetingRegistry = new Map();

/**
 * Visit tracker: `${characterId}:${npcId}` -> visitCount
 * @type {Map<string, number>}
 */
let visitCounts = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// Event types
const GREETING_EVENTS = {
  GREETING_SELECTED: 'greeting_selected',
  TEMPLATE_REGISTERED: 'template_registered',
  VISIT_RECORDED: 'visit_recorded'
};

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const listener of listeners) {
      try { listener(data); } catch (e) { /* ignore listener errors */ }
    }
  }
}

function getVisitKey(characterId, npcId) {
  return `${characterId}:${npcId}`;
}

/**
 * Select a greeting from a weighted list using weighted random selection
 * @param {Array} templates - Array of {text, weight} objects
 * @returns {Object|null} Selected template or null
 */
function weightedRandom(templates) {
  if (!templates || templates.length === 0) return null;
  const totalWeight = templates.reduce((sum, t) => sum + (t.weight || 1), 0);
  let rand = Math.random() * totalWeight;
  for (const template of templates) {
    rand -= (template.weight || 1);
    if (rand <= 0) return template;
  }
  return templates[templates.length - 1];
}

/**
 * Substitute variables in greeting text
 * @param {string} text - Template text with {variable} placeholders
 * @param {Object} variables - Key-value pairs for substitution
 * @returns {string} Text with variables replaced
 */
function substituteVariables(text, variables = {}) {
  if (!text || typeof text !== 'string') return text || '';
  return text.replace(VARIABLE_PATTERN, (match, varName) => {
    return variables.hasOwnProperty(varName) ? String(variables[varName]) : match;
  });
}

/**
 * Determine greeting context based on visit count and options
 * @param {number} visitCount
 * @param {Object} options
 * @returns {string} context key
 */
function determineContext(visitCount, options = {}) {
  if (options.context) return options.context;
  if (visitCount === 0) return GREETING_CONTEXT.FIRST_VISIT;
  return GREETING_CONTEXT.RETURNING;
}

// ==========================================
// Registry management
// ==========================================

/**
 * Register greeting templates for an NPC
 * @param {string} npcId
 * @param {string} context - GREETING_CONTEXT value
 * @param {Array<{text: string, weight?: number}>} templates
 * @returns {{success: boolean, error?: string, registered: number}}
 */
function registerGreetings(npcId, context, templates) {
  if (!npcId) return { success: false, error: 'npcId is required' };
  if (!context) return { success: false, error: 'context is required' };
  if (!Array.isArray(templates) || templates.length === 0) {
    return { success: false, error: 'templates must be a non-empty array' };
  }

  const validTemplates = templates.filter(t => t && typeof t.text === 'string' && t.text.trim());
  if (validTemplates.length === 0) {
    return { success: false, error: 'No valid templates provided (each must have a text string)' };
  }

  if (!greetingRegistry.has(npcId)) {
    greetingRegistry.set(npcId, new Map());
  }
  const npcGreetings = greetingRegistry.get(npcId);

  const normalized = validTemplates.map(t => ({
    text: t.text.trim(),
    weight: typeof t.weight === 'number' && t.weight > 0 ? t.weight : 1
  }));

  npcGreetings.set(context, normalized);

  emitEvent(GREETING_EVENTS.TEMPLATE_REGISTERED, { npcId, context, count: normalized.length });

  return { success: true, registered: normalized.length };
}

/**
 * Add a single greeting template to an existing context (or create context)
 * @param {string} npcId
 * @param {string} context
 * @param {string} text
 * @param {number} weight
 * @returns {{success: boolean, error?: string}}
 */
function addGreeting(npcId, context, text, weight = 1) {
  if (!npcId) return { success: false, error: 'npcId is required' };
  if (!context) return { success: false, error: 'context is required' };
  if (!text || typeof text !== 'string' || !text.trim()) {
    return { success: false, error: 'text must be a non-empty string' };
  }

  if (!greetingRegistry.has(npcId)) {
    greetingRegistry.set(npcId, new Map());
  }
  const npcGreetings = greetingRegistry.get(npcId);

  if (!npcGreetings.has(context)) {
    npcGreetings.set(context, []);
  }

  npcGreetings.get(context).push({
    text: text.trim(),
    weight: typeof weight === 'number' && weight > 0 ? weight : 1
  });

  emitEvent(GREETING_EVENTS.TEMPLATE_REGISTERED, { npcId, context, count: 1 });

  return { success: true };
}

/**
 * Get all registered greeting templates for an NPC
 * @param {string} npcId
 * @returns {Object} Map of context -> templates
 */
function getGreetingTemplates(npcId) {
  if (!npcId || !greetingRegistry.has(npcId)) return {};
  const npcGreetings = greetingRegistry.get(npcId);
  const result = {};
  for (const [ctx, templates] of npcGreetings) {
    result[ctx] = [...templates];
  }
  return result;
}

/**
 * Remove all greetings for an NPC
 * @param {string} npcId
 * @returns {boolean} true if NPC had greetings
 */
function removeNpcGreetings(npcId) {
  return greetingRegistry.delete(npcId);
}

// ==========================================
// Visit tracking
// ==========================================

/**
 * Record a visit from a character to an NPC
 * @param {string} characterId
 * @param {string} npcId
 * @returns {number} New visit count
 */
function recordVisit(characterId, npcId) {
  const key = getVisitKey(characterId, npcId);
  const count = (visitCounts.get(key) || 0) + 1;
  visitCounts.set(key, count);
  emitEvent(GREETING_EVENTS.VISIT_RECORDED, { characterId, npcId, visitCount: count });
  return count;
}

/**
 * Get visit count for character-NPC pair
 * @param {string} characterId
 * @param {string} npcId
 * @returns {number}
 */
function getVisitCount(characterId, npcId) {
  return visitCounts.get(getVisitKey(characterId, npcId)) || 0;
}

/**
 * Reset visit count for character-NPC pair
 * @param {string} characterId
 * @param {string} npcId
 */
function resetVisitCount(characterId, npcId) {
  visitCounts.delete(getVisitKey(characterId, npcId));
}

// ==========================================
// Greeting selection
// ==========================================

/**
 * Get a greeting for an NPC encounter
 * @param {string} npcId
 * @param {string} characterId
 * @param {Object} options
 * @param {string} [options.context] - Override context selection
 * @param {Object} [options.variables] - Variables for substitution {playerName, npcName, ...}
 * @param {boolean} [options.recordVisit=true] - Whether to record this as a visit
 * @returns {{success: boolean, text?: string, context?: string, visitCount?: number, error?: string}}
 */
function getGreeting(npcId, characterId, options = {}) {
  if (!npcId) return { success: false, error: 'npcId is required' };
  if (!characterId) return { success: false, error: 'characterId is required' };

  const shouldRecord = options.recordVisit !== false;
  const currentCount = getVisitCount(characterId, npcId);

  if (shouldRecord) {
    recordVisit(characterId, npcId);
  }

  const context = determineContext(currentCount, options);

  if (!greetingRegistry.has(npcId)) {
    return { success: false, error: `No greetings registered for NPC ${npcId}`, visitCount: currentCount };
  }

  const npcGreetings = greetingRegistry.get(npcId);

  // Try requested context first, fall back to DEFAULT
  let templates = npcGreetings.get(context);
  let usedContext = context;

  if (!templates || templates.length === 0) {
    templates = npcGreetings.get(GREETING_CONTEXT.DEFAULT);
    usedContext = GREETING_CONTEXT.DEFAULT;
  }

  if (!templates || templates.length === 0) {
    // Fall back to any available context
    for (const [ctx, tmpl] of npcGreetings) {
      if (tmpl && tmpl.length > 0) {
        templates = tmpl;
        usedContext = ctx;
        break;
      }
    }
  }

  if (!templates || templates.length === 0) {
    return { success: false, error: `No greeting templates available for NPC ${npcId}`, visitCount: currentCount };
  }

  const selected = weightedRandom(templates);
  const text = substituteVariables(selected.text, options.variables || {});

  emitEvent(GREETING_EVENTS.GREETING_SELECTED, {
    npcId, characterId, context: usedContext, text, visitCount: shouldRecord ? currentCount + 1 : currentCount
  });

  return {
    success: true,
    text,
    context: usedContext,
    visitCount: shouldRecord ? currentCount + 1 : currentCount
  };
}

/**
 * Get a greeting without recording a visit (preview mode)
 */
function previewGreeting(npcId, options = {}) {
  if (!npcId) return { success: false, error: 'npcId is required' };

  const context = options.context || GREETING_CONTEXT.DEFAULT;

  if (!greetingRegistry.has(npcId)) {
    return { success: false, error: `No greetings registered for NPC ${npcId}` };
  }

  const npcGreetings = greetingRegistry.get(npcId);
  let templates = npcGreetings.get(context);

  if (!templates || templates.length === 0) {
    templates = npcGreetings.get(GREETING_CONTEXT.DEFAULT);
  }

  if (!templates || templates.length === 0) {
    for (const [, tmpl] of npcGreetings) {
      if (tmpl && tmpl.length > 0) { templates = tmpl; break; }
    }
  }

  if (!templates || templates.length === 0) {
    return { success: false, error: `No templates available for context ${context}` };
  }

  const selected = weightedRandom(templates);
  const text = substituteVariables(selected.text, options.variables || {});

  return { success: true, text, context };
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format a greeting for display to player
 * @param {Object} result - Result from getGreeting()
 * @param {string} npcName - NPC's display name
 * @returns {string}
 */
function formatGreeting(result, npcName = 'NPC') {
  if (!result || !result.success) {
    return result ? result.error || 'No greeting available.' : 'No greeting available.';
  }
  return `${npcName} says: "${result.text}"`;
}

// ==========================================
// Event system
// ==========================================

function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

// ==========================================
// State reset (for testing)
// ==========================================

function reset() {
  greetingRegistry.clear();
  visitCounts.clear();
  eventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  GREETING_CONTEXT,
  GREETING_EVENTS,
  // Registry
  registerGreetings,
  addGreeting,
  getGreetingTemplates,
  removeNpcGreetings,
  // Visits
  recordVisit,
  getVisitCount,
  resetVisitCount,
  // Selection
  getGreeting,
  previewGreeting,
  // Formatting
  formatGreeting,
  // Internal utils (exported for testing)
  substituteVariables,
  weightedRandom,
  determineContext,
  // Events
  on,
  off,
  // Testing
  reset
};
