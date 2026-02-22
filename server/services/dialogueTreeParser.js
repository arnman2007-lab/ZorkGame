/**
 * Dialogue Tree Parser (JSON-based)
 * Parses and validates dialogue tree definitions from JSON strings or objects
 * Produces normalized trees consumable by npcDialogueService
 */

/**
 * Parser result codes
 */
const PARSER_RESULTS = {
  SUCCESS: 'success',
  INVALID_JSON: 'invalid_json',
  INVALID_STRUCTURE: 'invalid_structure',
  MISSING_FIELD: 'missing_field',
  INVALID_NODE: 'invalid_node',
  ORPHAN_NODE: 'orphan_node',
  CIRCULAR_REFERENCE: 'circular_reference',
  DANGLING_REFERENCE: 'dangling_reference'
};

// ==========================================
// Internal helpers
// ==========================================

/**
 * Validate a single node definition
 */
function validateNode(node, nodeIndex) {
  const prefix = `Node[${nodeIndex}]`;

  if (!node || typeof node !== 'object') {
    return { valid: false, reason: `${prefix} must be an object`, code: PARSER_RESULTS.INVALID_NODE };
  }
  if (!node.id || typeof node.id !== 'string' || !node.id.trim()) {
    return { valid: false, reason: `${prefix} must have a non-empty string id`, code: PARSER_RESULTS.MISSING_FIELD };
  }
  if (typeof node.text !== 'string') {
    return { valid: false, reason: `${prefix} "${node.id}" must have a string text`, code: PARSER_RESULTS.INVALID_NODE };
  }
  if (node.choices !== undefined && !Array.isArray(node.choices)) {
    return { valid: false, reason: `${prefix} "${node.id}" choices must be an array`, code: PARSER_RESULTS.INVALID_NODE };
  }

  // Validate choices
  const choices = node.choices || [];
  const choiceIds = new Set();
  for (let i = 0; i < choices.length; i++) {
    const choice = choices[i];
    const choicePrefix = `${prefix}("${node.id}").choice[${i}]`;
    if (!choice || typeof choice !== 'object') {
      return { valid: false, reason: `${choicePrefix} must be an object`, code: PARSER_RESULTS.INVALID_NODE };
    }
    if (!choice.id || typeof choice.id !== 'string' || !choice.id.trim()) {
      return { valid: false, reason: `${choicePrefix} must have a non-empty string id`, code: PARSER_RESULTS.MISSING_FIELD };
    }
    if (typeof choice.text !== 'string') {
      return { valid: false, reason: `${choicePrefix} "${choice.id}" must have a string text`, code: PARSER_RESULTS.INVALID_NODE };
    }
    if (choiceIds.has(choice.id)) {
      return { valid: false, reason: `${choicePrefix} duplicate choice id "${choice.id}"`, code: PARSER_RESULTS.INVALID_NODE };
    }
    choiceIds.add(choice.id);
    // nextNodeId can be null (ends conversation) or a string
    if (choice.nextNodeId !== null && choice.nextNodeId !== undefined && typeof choice.nextNodeId !== 'string') {
      return { valid: false, reason: `${choicePrefix} nextNodeId must be string or null`, code: PARSER_RESULTS.INVALID_NODE };
    }
  }

  return { valid: true };
}

/**
 * Detect circular references using DFS
 * Returns the cycle path if found, null otherwise
 */
function detectCircularReferences(nodes, rootNodeId) {
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const visited = new Set();
  const inStack = new Set();

  function dfs(nodeId) {
    if (!nodeMap.has(nodeId)) return null; // dangling ref handled elsewhere
    if (inStack.has(nodeId)) return [nodeId];

    visited.add(nodeId);
    inStack.add(nodeId);

    const node = nodeMap.get(nodeId);
    const choices = node.choices || [];
    for (const choice of choices) {
      if (choice.nextNodeId && typeof choice.nextNodeId === 'string') {
        const cycle = dfs(choice.nextNodeId);
        if (cycle) {
          cycle.unshift(nodeId);
          return cycle;
        }
      }
    }

    inStack.delete(nodeId);
    return null;
  }

  return dfs(rootNodeId);
}

/**
 * Find all reachable nodes from root
 */
function findReachableNodes(nodes, rootNodeId) {
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const reachable = new Set();
  const queue = [rootNodeId];

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (reachable.has(nodeId) || !nodeMap.has(nodeId)) continue;
    reachable.add(nodeId);

    const node = nodeMap.get(nodeId);
    const choices = node.choices || [];
    for (const choice of choices) {
      if (choice.nextNodeId && !reachable.has(choice.nextNodeId)) {
        queue.push(choice.nextNodeId);
      }
    }
  }

  return reachable;
}

// ==========================================
// Public API
// ==========================================

/**
 * Parse a dialogue tree from a JSON string
 * @param {string} jsonString
 * @returns {{ success: boolean, tree?, errors?, errorCode?, reason? }}
 */
function parseFromString(jsonString) {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return { success: false, reason: 'JSON string is required', errorCode: PARSER_RESULTS.INVALID_JSON };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch (e) {
    return { success: false, reason: `JSON parse error: ${e.message}`, errorCode: PARSER_RESULTS.INVALID_JSON };
  }

  return parseFromObject(parsed);
}

/**
 * Parse and validate a dialogue tree from a plain object
 * @param {Object} obj
 * @returns {{ success: boolean, tree?, errors?, warnings?, errorCode?, reason? }}
 */
function parseFromObject(obj) {
  if (!obj || typeof obj !== 'object') {
    return { success: false, reason: 'Dialogue tree must be an object', errorCode: PARSER_RESULTS.INVALID_STRUCTURE };
  }

  const errors = [];
  const warnings = [];

  // Required top-level fields
  if (!Number.isInteger(obj.npcId) || obj.npcId <= 0) {
    errors.push({ field: 'npcId', reason: 'npcId must be a positive integer', code: PARSER_RESULTS.MISSING_FIELD });
  }
  if (!obj.rootNodeId || typeof obj.rootNodeId !== 'string') {
    errors.push({ field: 'rootNodeId', reason: 'rootNodeId must be a non-empty string', code: PARSER_RESULTS.MISSING_FIELD });
  }
  if (!Array.isArray(obj.nodes) || obj.nodes.length === 0) {
    errors.push({ field: 'nodes', reason: 'nodes must be a non-empty array', code: PARSER_RESULTS.MISSING_FIELD });
  }

  if (errors.length > 0) {
    return { success: false, errors, reason: errors[0].reason, errorCode: errors[0].code };
  }

  // Validate individual nodes
  const nodeIds = new Set();
  for (let i = 0; i < obj.nodes.length; i++) {
    const validation = validateNode(obj.nodes[i], i);
    if (!validation.valid) {
      errors.push({ field: `nodes[${i}]`, reason: validation.reason, code: validation.code });
    } else {
      const nodeId = obj.nodes[i].id;
      if (nodeIds.has(nodeId)) {
        errors.push({ field: `nodes[${i}]`, reason: `Duplicate node id: "${nodeId}"`, code: PARSER_RESULTS.INVALID_NODE });
      }
      nodeIds.add(nodeId);
    }
  }

  if (errors.length > 0) {
    return { success: false, errors, reason: errors[0].reason, errorCode: errors[0].code };
  }

  // Validate rootNodeId exists
  if (!nodeIds.has(obj.rootNodeId)) {
    return {
      success: false,
      errors: [{ field: 'rootNodeId', reason: `rootNodeId "${obj.rootNodeId}" not found in nodes`, code: PARSER_RESULTS.DANGLING_REFERENCE }],
      reason: `rootNodeId "${obj.rootNodeId}" not found in nodes`,
      errorCode: PARSER_RESULTS.DANGLING_REFERENCE
    };
  }

  // Validate all choice nextNodeId references
  for (const node of obj.nodes) {
    const choices = node.choices || [];
    for (const choice of choices) {
      if (choice.nextNodeId && !nodeIds.has(choice.nextNodeId)) {
        errors.push({
          field: `node "${node.id}" choice "${choice.id}"`,
          reason: `nextNodeId "${choice.nextNodeId}" references unknown node`,
          code: PARSER_RESULTS.DANGLING_REFERENCE
        });
      }
    }
  }

  if (errors.length > 0) {
    return { success: false, errors, reason: errors[0].reason, errorCode: errors[0].code };
  }

  // Detect circular references
  const cycle = detectCircularReferences(obj.nodes, obj.rootNodeId);
  if (cycle) {
    return {
      success: false,
      errors: [{ field: 'nodes', reason: `Circular reference detected: ${cycle.join(' -> ')}`, code: PARSER_RESULTS.CIRCULAR_REFERENCE }],
      reason: `Circular reference: ${cycle.join(' -> ')}`,
      errorCode: PARSER_RESULTS.CIRCULAR_REFERENCE
    };
  }

  // Warn about orphan nodes (not reachable from root)
  const reachable = findReachableNodes(obj.nodes, obj.rootNodeId);
  for (const node of obj.nodes) {
    if (!reachable.has(node.id)) {
      warnings.push({ field: `node "${node.id}"`, reason: `Node "${node.id}" is not reachable from rootNodeId` });
    }
  }

  // Build normalized tree
  const tree = {
    npcId: obj.npcId,
    rootNodeId: obj.rootNodeId,
    nodes: obj.nodes.map(node => ({
      id: node.id.trim(),
      text: node.text,
      choices: (node.choices || []).map(c => ({
        id: c.id.trim(),
        text: c.text,
        nextNodeId: c.nextNodeId || null,
        condition: c.condition || null // preserve for conditional dialogue
      })),
      isEnd: !node.choices || node.choices.length === 0 || node.isEnd === true,
      metadata: node.metadata || null // preserve arbitrary metadata
    }))
  };

  return { success: true, tree, warnings, nodeCount: tree.nodes.length };
}

/**
 * Serialize a parsed tree back to JSON string
 * @param {Object} tree - normalized tree from parseFromObject
 * @returns {{ success: boolean, json?, errorCode?, reason? }}
 */
function serializeToString(tree) {
  if (!tree || typeof tree !== 'object') {
    return { success: false, reason: 'Tree must be an object', errorCode: PARSER_RESULTS.INVALID_STRUCTURE };
  }
  try {
    const json = JSON.stringify(tree, null, 2);
    return { success: true, json };
  } catch (e) {
    return { success: false, reason: `Serialization error: ${e.message}`, errorCode: PARSER_RESULTS.INVALID_STRUCTURE };
  }
}

/**
 * Get statistics about a parsed tree
 * @param {Object} tree - normalized tree
 * @returns {{ nodeCount, choiceCount, endNodeCount, maxDepth }}
 */
function getTreeStats(tree) {
  if (!tree || !Array.isArray(tree.nodes)) return { nodeCount: 0, choiceCount: 0, endNodeCount: 0, maxDepth: 0 };

  const nodeMap = new Map(tree.nodes.map(n => [n.id, n]));
  let choiceCount = 0;
  let endNodeCount = 0;

  for (const node of tree.nodes) {
    choiceCount += node.choices.length;
    if (node.isEnd) endNodeCount++;
  }

  // BFS for max depth
  let maxDepth = 0;
  const depths = new Map([[tree.rootNodeId, 0]]);
  const queue = [tree.rootNodeId];
  const visited = new Set();

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const depth = depths.get(nodeId) || 0;
    if (depth > maxDepth) maxDepth = depth;

    const node = nodeMap.get(nodeId);
    if (!node) continue;
    for (const choice of node.choices) {
      if (choice.nextNodeId && !visited.has(choice.nextNodeId)) {
        depths.set(choice.nextNodeId, depth + 1);
        queue.push(choice.nextNodeId);
      }
    }
  }

  return { nodeCount: tree.nodes.length, choiceCount, endNodeCount, maxDepth };
}

module.exports = {
  // Constants
  PARSER_RESULTS,

  // Parsing
  parseFromString,
  parseFromObject,
  serializeToString,

  // Analysis
  getTreeStats
};
