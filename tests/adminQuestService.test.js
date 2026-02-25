/**
 * Tests for adminQuestService.js
 */

const quest = require('../server/services/adminQuestService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── createQuest ──────────────────────────────────────────────────────────────

section('createQuest - valid');
quest.reset();

let r = quest.createQuest('admin1', { name: 'Slay the Goblin King', quest_type: 'kill', min_level: 5, repeatable: false });
assert(r.success, 'creates valid quest');
assert(r.quest !== undefined, 'returns quest');
assert(typeof r.quest.id === 'number', 'id is number');
assertEqual(r.quest.name, 'Slay the Goblin King', 'name stored');
assertEqual(r.quest.quest_type, 'kill', 'type stored');
assertEqual(r.quest.min_level, 5, 'min_level stored');
assertEqual(r.quest.repeatable, false, 'repeatable stored');
assertEqual(r.quest.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.quest.createdAt === 'string', 'createdAt set');

// Defaults
r = quest.createQuest('admin1', { name: 'Minimal Quest' });
assert(r.success, 'creates with minimal data');
assertEqual(r.quest.quest_type, 'generic', 'default type is generic');
assertEqual(r.quest.min_level, 1, 'default min_level is 1');
assertEqual(r.quest.repeatable, false, 'default repeatable is false');
assert(Array.isArray(r.quest.chain_quest_ids), 'chain_quest_ids is array');
assertEqual(r.quest.chain_quest_ids.length, 0, 'chain_quest_ids defaults to empty');

// ─── createQuest - validation ─────────────────────────────────────────────────

section('createQuest - validation');
quest.reset();

r = quest.createQuest('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, quest.QUEST_ERRORS.MISSING_NAME, 'error is name_required');

r = quest.createQuest('a', {});
assert(!r.success, 'rejects missing name');

r = quest.createQuest('a', { name: 'x', quest_type: 'dragon_hunt' });
assert(!r.success, 'rejects invalid type');
assertEqual(r.error, quest.QUEST_ERRORS.INVALID_TYPE, 'error is invalid_quest_type');

r = quest.createQuest('a', { name: 'x', min_level: 0 });
assert(!r.success, 'rejects min_level 0');
assertEqual(r.error, quest.QUEST_ERRORS.INVALID_VALUE, 'error is invalid_value');

// Duplicate name
quest.createQuest('a', { name: 'Unique Quest' });
r = quest.createQuest('a', { name: 'Unique Quest' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, quest.QUEST_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

r = quest.createQuest('a', { name: 'UNIQUE QUEST' });
assert(!r.success, 'rejects case-insensitive duplicate');

// ─── updateQuest ──────────────────────────────────────────────────────────────

section('updateQuest');
quest.reset();

r = quest.createQuest('admin1', { name: 'Old Quest', quest_type: 'kill', min_level: 3 });
const id1 = r.quest.id;

r = quest.updateQuest('admin1', id1, { name: 'New Quest', min_level: 10 });
assert(r.success, 'updateQuest succeeds');
assertEqual(r.quest.name, 'New Quest', 'name updated');
assertEqual(r.quest.min_level, 10, 'min_level updated');
assertEqual(r.quest.quest_type, 'kill', 'type unchanged');
assertEqual(r.quest.lastEditedBy, 'admin1', 'lastEditedBy set');

// Not found
r = quest.updateQuest('admin1', 9999, { name: 'x' });
assert(!r.success, 'updateQuest fails for unknown id');
assertEqual(r.error, quest.QUEST_ERRORS.NOT_FOUND, 'error is quest_not_found');

// Duplicate name on update
quest.createQuest('admin1', { name: 'Other Quest' });
r = quest.updateQuest('admin1', id1, { name: 'Other Quest' });
assert(!r.success, 'rejects rename to existing name');

// Same name is fine
r = quest.updateQuest('admin1', id1, { name: 'New Quest' });
assert(r.success, 'same name update succeeds');

// ─── deleteQuest ──────────────────────────────────────────────────────────────

section('deleteQuest');
quest.reset();
r = quest.createQuest('a', { name: 'Delete Me' });
const delId = r.quest.id;

r = quest.deleteQuest('a', delId);
assert(r.success, 'deleteQuest succeeds');
assert(quest.getQuest(delId) === null, 'quest removed after delete');

r = quest.deleteQuest('a', delId);
assert(!r.success, 'deleteQuest fails for unknown id');

// ─── getQuest / listQuests / countQuests ──────────────────────────────────────

section('getQuest / listQuests / countQuests');
quest.reset();
quest.createQuest('a', { name: 'Kill Quest A', quest_type: 'kill', repeatable: false });
quest.createQuest('a', { name: 'Daily Quest B', quest_type: 'daily', repeatable: true });
quest.createQuest('a', { name: 'Delivery Quest C', quest_type: 'delivery' });

let quests = quest.listQuests();
assertEqual(quests.length, 3, 'listQuests returns all 3');
assertEqual(quest.countQuests(), 3, 'countQuests is 3');

quests = quest.listQuests({ search: 'kill' });
assertEqual(quests.length, 1, 'search returns 1');

quests = quest.listQuests({ quest_type: 'daily' });
assertEqual(quests.length, 1, 'type filter returns 1');

quests = quest.listQuests({ repeatable: true });
assertEqual(quests.length, 1, 'repeatable filter returns 1');

quests = quest.listQuests({ repeatable: false });
assertEqual(quests.length, 2, 'non-repeatable filter returns 2');

assertEqual(quest.countQuests('daily'), 1, 'countQuests with search');
assertEqual(quest.countQuests('', 'delivery'), 1, 'countQuests with type');

// ─── JSON fields ──────────────────────────────────────────────────────────────

section('JSON fields');
quest.reset();
r = quest.createQuest('a', {
  name: 'Rich Quest',
  quest_type: 'kill',
  requirements_json: { kills: { goblin: 10 } },
  rewards_json: { exp: 500, gold: 25 },
  chain_quest_ids: [1, 2, 3]
});
assert(r.success, 'creates with JSON fields');
assertEqual(r.quest.requirements_json.kills.goblin, 10, 'requirements_json stored');
assertEqual(r.quest.rewards_json.exp, 500, 'rewards_json stored');
assert(Array.isArray(r.quest.chain_quest_ids), 'chain_quest_ids is array');
assertEqual(r.quest.chain_quest_ids.length, 3, 'chain_quest_ids stored');

// ─── repeatable flag ─────────────────────────────────────────────────────────

section('repeatable flag');
quest.reset();
r = quest.createQuest('a', { name: 'Daily Task', quest_type: 'daily', repeatable: true });
assert(r.success, 'creates repeatable quest');
assertEqual(r.quest.repeatable, true, 'repeatable is true');

r = quest.updateQuest('a', r.quest.id, { repeatable: false });
assert(r.success, 'can toggle repeatable off');
assertEqual(r.quest.repeatable, false, 'repeatable toggled to false');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
quest.reset();
const fired = {};
quest.on(quest.EVENTS.QUEST_CREATED, () => { fired.created = true; });
quest.on(quest.EVENTS.QUEST_UPDATED, () => { fired.updated = true; });
quest.on(quest.EVENTS.QUEST_DELETED, () => { fired.deleted = true; });

r = quest.createQuest('a', { name: 'Event Quest' });
assert(fired.created, 'QUEST_CREATED fires');

quest.updateQuest('a', r.quest.id, { min_level: 2 });
assert(fired.updated, 'QUEST_UPDATED fires');

quest.deleteQuest('a', r.quest.id);
assert(fired.deleted, 'QUEST_DELETED fires');

// ─── QUEST_TYPES constant ─────────────────────────────────────────────────────

section('QUEST_TYPES');
assert(quest.QUEST_TYPES.includes('kill'), 'kill type exists');
assert(quest.QUEST_TYPES.includes('collection'), 'collection type exists');
assert(quest.QUEST_TYPES.includes('delivery'), 'delivery type exists');
assert(quest.QUEST_TYPES.includes('exploration'), 'exploration type exists');
assert(quest.QUEST_TYPES.includes('escort'), 'escort type exists');
assert(quest.QUEST_TYPES.includes('chain'), 'chain type exists');
assert(quest.QUEST_TYPES.includes('daily'), 'daily type exists');
assert(quest.QUEST_TYPES.includes('weekly'), 'weekly type exists');
assert(quest.QUEST_TYPES.length >= 8, 'at least 8 quest types');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
