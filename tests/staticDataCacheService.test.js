/**
 * Tests for staticDataCacheService.js
 */

'use strict';

const cache = require('../server/services/staticDataCacheService');

// ── Helpers ───────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function assertEqual(a, b, msg) {
  if (a !== b) throw new Error(msg || `Expected ${b}, got ${a}`);
}

function assertDeepEqual(a, b, msg) {
  const aStr = JSON.stringify(a);
  const bStr = JSON.stringify(b);
  if (aStr !== bStr) throw new Error(msg || `Expected ${bStr}, got ${aStr}`);
}

// ── Sample data ───────────────────────────────────────────────────────────────

const sampleItems = [
  { id: 1, name: 'Iron Sword', description: 'A basic sword', type: 'weapon', weight: 5, value_copper: 100, stats_json: '{"attack":10}' },
  { id: 2, name: 'Leather Armor', description: 'Light armor', type: 'armor', weight: 8, value_copper: 80, stats_json: '{"defense":5}' },
  { id: 3, name: 'Health Potion', description: 'Restores health', type: 'potion', weight: 1, value_copper: 50, stats_json: null },
  { id: 4, name: 'Oak Staff', description: 'A wooden staff', type: 'weapon', weight: 3, value_copper: 120, stats_json: '{"magic_attack":8}' }
];

const sampleSkills = [
  { skillName: 'swords', displayName: 'Swords', category: 'combat', maxLevel: 100, description: 'Proficiency with swords' },
  { skillName: 'alchemy', displayName: 'Alchemy', category: 'crafting', maxLevel: 100, description: 'Craft potions and elixirs' },
  { skillName: 'mining', displayName: 'Mining', category: 'gathering', maxLevel: 100, description: 'Extract ore from rock' },
  { skillName: 'fire_magic', displayName: 'Fire Magic', category: 'magic', maxLevel: 100, description: 'Command the power of fire' },
  { skillName: 'lockpicking', displayName: 'Lockpicking', category: 'utility', maxLevel: 100, description: 'Open locked containers' }
];

// ── Test runner ───────────────────────────────────────────────────────────────

async function runTests() {
  console.log('\n=== staticDataCacheService tests ===\n');

  // ── Items: loading ────────────────────────────────────────────────────────

  console.log('Items: loading');

  await testAsync('loadItems with loader function caches all items', async () => {
    cache.reset();
    const count = await cache.loadItems(async () => sampleItems);
    assertEqual(count, 4, 'should cache 4 items');
    assert(cache.isItemCacheLoaded(), 'isItemCacheLoaded should be true');
  });

  await testAsync('loadItems with DB-like object uses query method', async () => {
    cache.reset();
    const mockDb = {
      query: async () => sampleItems
    };
    const count = await cache.loadItems(mockDb);
    assertEqual(count, 4);
  });

  await testAsync('loadItems parses stats_json string to object', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const sword = cache.getItem(1);
    assertDeepEqual(sword.statsJson, { attack: 10 });
  });

  await testAsync('loadItems handles null stats_json', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const potion = cache.getItem(3);
    assertDeepEqual(potion.statsJson, {});
  });

  await testAsync('loadItems replaces existing cache on reload', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    // Reload with fewer items
    const count = await cache.loadItems(async () => [sampleItems[0]]);
    assertEqual(count, 1);
    assertEqual(cache.getAllItems().length, 1);
  });

  // ── Items: retrieval ──────────────────────────────────────────────────────

  console.log('\nItems: retrieval');

  await testAsync('getItem returns correct item by numeric id', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const sword = cache.getItem(1);
    assert(sword !== null, 'item should not be null');
    assertEqual(sword.name, 'Iron Sword');
    assertEqual(sword.type, 'weapon');
    assertEqual(sword.valueCopper, 100);
  });

  await testAsync('getItem accepts string id', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const armor = cache.getItem('2');
    assert(armor !== null);
    assertEqual(armor.name, 'Leather Armor');
  });

  await testAsync('getItem returns null for unknown id', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const item = cache.getItem(999);
    assertEqual(item, null);
  });

  await testAsync('getAllItems returns all cached items', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const items = cache.getAllItems();
    assertEqual(items.length, 4);
  });

  await testAsync('getAllItems returns empty array when cache is empty', () => {
    cache.reset();
    const items = cache.getAllItems();
    assertEqual(items.length, 0);
  });

  await testAsync('getItemsByType filters correctly', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const weapons = cache.getItemsByType('weapon');
    assertEqual(weapons.length, 2);
    assert(weapons.every(i => i.type === 'weapon'));
  });

  await testAsync('getItemsByType returns empty array for unknown type', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const results = cache.getItemsByType('nonexistent');
    assertEqual(results.length, 0);
  });

  // ── Items: invalidation & upsert ──────────────────────────────────────────

  console.log('\nItems: invalidation & upsert');

  await testAsync('invalidateItem removes item from cache', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const existed = cache.invalidateItem(1);
    assert(existed, 'should return true when item existed');
    assertEqual(cache.getItem(1), null);
  });

  await testAsync('invalidateItem returns false for non-existent item', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    const existed = cache.invalidateItem(999);
    assert(!existed, 'should return false when item did not exist');
  });

  await testAsync('upsertItem adds new item', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    cache.upsertItem({ id: 10, name: 'Magic Ring', description: '', type: 'accessory', weight: 0, value_copper: 500, stats_json: null });
    const ring = cache.getItem(10);
    assert(ring !== null);
    assertEqual(ring.name, 'Magic Ring');
  });

  await testAsync('upsertItem updates existing item', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    cache.upsertItem({ id: 1, name: 'Steel Sword', description: 'Upgraded', type: 'weapon', weight: 5, value_copper: 200, stats_json: null });
    const sword = cache.getItem(1);
    assertEqual(sword.name, 'Steel Sword');
    assertEqual(sword.valueCopper, 200);
  });

  // ── Skills: loading ───────────────────────────────────────────────────────

  console.log('\nSkills: loading');

  await testAsync('loadSkills with loader function caches all skills', async () => {
    cache.reset();
    const count = await cache.loadSkills(async () => sampleSkills);
    assertEqual(count, 5);
    assert(cache.isSkillCacheLoaded());
  });

  await testAsync('loadSkills with DB-like object uses query method', async () => {
    cache.reset();
    const dbRows = sampleSkills.map(s => ({ skill_name: s.skillName }));
    const mockDb = { query: async () => dbRows };
    const count = await cache.loadSkills(mockDb);
    assertEqual(count, 5);
    // displayName should be auto-generated
    const skill = cache.getSkill('swords');
    assert(skill !== null);
    assertEqual(skill.displayName, 'Swords');
  });

  await testAsync('loadSkills replaces existing cache on reload', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    const count = await cache.loadSkills(async () => [sampleSkills[0]]);
    assertEqual(count, 1);
    assertEqual(cache.getAllSkills().length, 1);
  });

  // ── Skills: retrieval ─────────────────────────────────────────────────────

  console.log('\nSkills: retrieval');

  await testAsync('getSkill returns correct skill by name', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    const alchemy = cache.getSkill('alchemy');
    assert(alchemy !== null);
    assertEqual(alchemy.category, 'crafting');
    assertEqual(alchemy.displayName, 'Alchemy');
  });

  await testAsync('getSkill returns null for unknown skill', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    assertEqual(cache.getSkill('nonexistent'), null);
  });

  await testAsync('getAllSkills returns all cached skills', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    assertEqual(cache.getAllSkills().length, 5);
  });

  await testAsync('getSkillsByCategory filters correctly', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    const craftingSkills = cache.getSkillsByCategory('crafting');
    assertEqual(craftingSkills.length, 1);
    assertEqual(craftingSkills[0].skillName, 'alchemy');
  });

  await testAsync('getSkillsByCategory returns empty array for unknown category', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    assertEqual(cache.getSkillsByCategory('unknown').length, 0);
  });

  // ── Skills: invalidation & upsert ─────────────────────────────────────────

  console.log('\nSkills: invalidation & upsert');

  await testAsync('invalidateSkill removes skill from cache', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    const existed = cache.invalidateSkill('mining');
    assert(existed);
    assertEqual(cache.getSkill('mining'), null);
  });

  await testAsync('invalidateSkill returns false for non-existent skill', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    assert(!cache.invalidateSkill('nonexistent'));
  });

  await testAsync('upsertSkill adds new skill', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    cache.upsertSkill({ skillName: 'archery', displayName: 'Archery', category: 'combat', maxLevel: 100, description: '' });
    const skill = cache.getSkill('archery');
    assert(skill !== null);
    assertEqual(skill.category, 'combat');
  });

  await testAsync('upsertSkill updates existing skill', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    cache.upsertSkill({ skillName: 'swords', displayName: 'Master Swords', category: 'combat', maxLevel: 200, description: '' });
    const skill = cache.getSkill('swords');
    assertEqual(skill.displayName, 'Master Swords');
    assertEqual(skill.maxLevel, 200);
  });

  // ── Combined loading ──────────────────────────────────────────────────────

  console.log('\nCombined loading');

  await testAsync('loadAll loads items and skills in parallel', async () => {
    cache.reset();
    const result = await cache.loadAll({
      items: async () => sampleItems,
      skills: async () => sampleSkills
    });
    assertEqual(result.items, 4);
    assertEqual(result.skills, 5);
    assert(cache.isItemCacheLoaded());
    assert(cache.isSkillCacheLoaded());
  });

  // ── clear ─────────────────────────────────────────────────────────────────

  console.log('\nClear');

  await testAsync('clear empties both caches', async () => {
    cache.reset();
    await cache.loadAll({
      items: async () => sampleItems,
      skills: async () => sampleSkills
    });
    cache.clear();
    assertEqual(cache.getAllItems().length, 0);
    assertEqual(cache.getAllSkills().length, 0);
    assert(!cache.isItemCacheLoaded());
    assert(!cache.isSkillCacheLoaded());
  });

  // ── Stats ─────────────────────────────────────────────────────────────────

  console.log('\nStats');

  await testAsync('getStats tracks item hits and misses', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    cache.getItem(1);  // hit
    cache.getItem(1);  // hit
    cache.getItem(999); // miss
    const s = cache.getStats();
    assertEqual(s.items.hits, 2);
    assertEqual(s.items.misses, 1);
    assertEqual(s.items.loads, 1);
    assertEqual(s.items.cachedCount, 4);
    assert(Math.abs(s.items.hitRate - 2 / 3) < 0.001);
  });

  await testAsync('getStats tracks skill hits and misses', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    cache.getSkill('swords');    // hit
    cache.getSkill('unknown');   // miss
    const s = cache.getStats();
    assertEqual(s.skills.hits, 1);
    assertEqual(s.skills.misses, 1);
    assertEqual(s.skills.loads, 1);
    assert(Math.abs(s.skills.hitRate - 0.5) < 0.001);
  });

  await testAsync('getStats hitRate is 0 when no lookups', () => {
    cache.reset();
    const s = cache.getStats();
    assertEqual(s.items.hitRate, 0);
    assertEqual(s.skills.hitRate, 0);
  });

  // ── Events ────────────────────────────────────────────────────────────────

  console.log('\nEvents');

  await testAsync('emits ITEMS_LOADED event after loadItems', async () => {
    cache.reset();
    let eventFired = false;
    cache.on(cache.CACHE_EVENTS.ITEMS_LOADED, (data) => {
      eventFired = true;
      assertEqual(data.count, 4);
    });
    await cache.loadItems(async () => sampleItems);
    assert(eventFired, 'ITEMS_LOADED event should fire');
  });

  await testAsync('emits SKILLS_LOADED event after loadSkills', async () => {
    cache.reset();
    let eventFired = false;
    cache.on(cache.CACHE_EVENTS.SKILLS_LOADED, (data) => {
      eventFired = true;
      assertEqual(data.count, 5);
    });
    await cache.loadSkills(async () => sampleSkills);
    assert(eventFired, 'SKILLS_LOADED event should fire');
  });

  await testAsync('emits ITEM_INVALIDATED event on invalidateItem', async () => {
    cache.reset();
    await cache.loadItems(async () => sampleItems);
    let eventData = null;
    cache.on(cache.CACHE_EVENTS.ITEM_INVALIDATED, (data) => { eventData = data; });
    cache.invalidateItem(2);
    assert(eventData !== null, 'ITEM_INVALIDATED should fire');
    assertEqual(eventData.id, 2);
  });

  await testAsync('emits SKILL_INVALIDATED event on invalidateSkill', async () => {
    cache.reset();
    await cache.loadSkills(async () => sampleSkills);
    let eventData = null;
    cache.on(cache.CACHE_EVENTS.SKILL_INVALIDATED, (data) => { eventData = data; });
    cache.invalidateSkill('alchemy');
    assert(eventData !== null, 'SKILL_INVALIDATED should fire');
    assertEqual(eventData.skillName, 'alchemy');
  });

  await testAsync('emits CACHE_CLEARED event on clear', async () => {
    cache.reset();
    let fired = false;
    cache.on(cache.CACHE_EVENTS.CACHE_CLEARED, () => { fired = true; });
    cache.clear();
    assert(fired, 'CACHE_CLEARED should fire');
  });

  await testAsync('emits ITEMS_REFRESHED on refreshItems', async () => {
    cache.reset();
    let fired = false;
    cache.on(cache.CACHE_EVENTS.ITEMS_REFRESHED, () => { fired = true; });
    await cache.refreshItems(async () => sampleItems);
    assert(fired);
  });

  await testAsync('emits SKILLS_REFRESHED on refreshSkills', async () => {
    cache.reset();
    let fired = false;
    cache.on(cache.CACHE_EVENTS.SKILLS_REFRESHED, () => { fired = true; });
    await cache.refreshSkills(async () => sampleSkills);
    assert(fired);
  });

  // ── Configuration ─────────────────────────────────────────────────────────

  console.log('\nConfiguration');

  test('configure updates config', () => {
    cache.reset();
    cache.configure({ autoRefreshInterval: 60000, logActivity: true });
    const cfg = cache.getConfig();
    assertEqual(cfg.autoRefreshInterval, 60000);
    assertEqual(cfg.logActivity, true);
  });

  test('getConfig returns a copy (not reference)', () => {
    cache.reset();
    const cfg = cache.getConfig();
    cfg.autoRefreshInterval = 99999;
    assertEqual(cache.getConfig().autoRefreshInterval, 0);
  });

  // ── Auto-refresh ──────────────────────────────────────────────────────────

  console.log('\nAuto-refresh');

  await testAsync('startAutoRefresh triggers reload after interval', async () => {
    cache.reset();
    let loadCount = 0;
    const loaders = {
      items: async () => { loadCount++; return sampleItems; },
      skills: async () => sampleSkills
    };
    cache.startAutoRefresh(loaders, 50); // 50ms interval
    await new Promise(resolve => setTimeout(resolve, 130)); // allow ~2-3 ticks
    cache.stopAutoRefresh();
    assert(loadCount >= 2, `expected at least 2 reloads, got ${loadCount}`);
  });

  await testAsync('stopAutoRefresh stops the timer', async () => {
    cache.reset();
    let loadCount = 0;
    const loaders = {
      items: async () => { loadCount++; return sampleItems; },
      skills: async () => sampleSkills
    };
    cache.startAutoRefresh(loaders, 30);
    cache.stopAutoRefresh();
    await new Promise(resolve => setTimeout(resolve, 100));
    assertEqual(loadCount, 0, 'no loads should occur after stop');
  });

  await testAsync('startAutoRefresh does nothing when intervalMs is 0', async () => {
    cache.reset();
    let loadCount = 0;
    const loaders = {
      items: async () => { loadCount++; return sampleItems; },
      skills: async () => sampleSkills
    };
    cache.startAutoRefresh(loaders, 0);
    await new Promise(resolve => setTimeout(resolve, 80));
    assertEqual(loadCount, 0);
  });

  // ── reset ─────────────────────────────────────────────────────────────────

  console.log('\nReset');

  await testAsync('reset clears all state, config, and stats', async () => {
    await cache.loadAll({
      items: async () => sampleItems,
      skills: async () => sampleSkills
    });
    cache.getItem(1);
    cache.configure({ logActivity: true });
    cache.reset();
    assertEqual(cache.getAllItems().length, 0);
    assertEqual(cache.getAllSkills().length, 0);
    assert(!cache.isItemCacheLoaded());
    assert(!cache.isSkillCacheLoaded());
    const s = cache.getStats();
    assertEqual(s.items.hits, 0);
    assertEqual(s.items.loads, 0);
    assertEqual(cache.getConfig().logActivity, false);
  });

  // ── displayName helper ────────────────────────────────────────────────────

  console.log('\nDisplayName formatting');

  await testAsync('skill loaded from DB gets auto-generated displayName from skill_name', async () => {
    cache.reset();
    const dbRows = [{ skill_name: 'fire_magic' }];
    const mockDb = { query: async () => dbRows };
    await cache.loadSkills(mockDb);
    const skill = cache.getSkill('fire_magic');
    assertEqual(skill.displayName, 'Fire Magic');
  });

  // ── Summary ───────────────────────────────────────────────────────────────

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner crashed:', err);
  process.exit(1);
});
