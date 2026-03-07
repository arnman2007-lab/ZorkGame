/**
 * Basic Enemies Seed
 * Defines 10 basic enemies for combat.
 *
 * Enemies are stored in the npcs table with is_hostile: true.
 * Combat stats, XP reward, currency reward, and loot table are stored in dialogue_json:
 *   {
 *     combatStats: { health, maxHealth, attack, defense, speed },
 *     experience_reward: number,
 *     currency_reward: { min, max },  // copper
 *     loot_table: [{ itemName, dropChance, minQty, maxQty }]
 *   }
 *
 * enemy_type: 'beast', 'humanoid', 'undead'
 * location_hint: human-readable key for resolving location_id at seed time
 */

const ENEMIES = [
  // --- Level 1 enemies (beginner) ---
  {
    name: 'Dungeon Rat',
    description: 'An oversized rat with mangy grey fur and yellow teeth, emboldened by generations of underground living. Individually harmless, but rarely encountered alone.',
    enemy_type: 'beast',
    location_hint: 'dungeon_level1',
    is_hostile: true,
    combatStats: {
      health: 12,
      maxHealth: 12,
      attack: 3,
      defense: 1,
      speed: 10
    },
    experience_reward: 8,
    currency_reward: { min: 0, max: 2 },
    loot_table: [
      { itemName: 'Bread', dropChance: 20, minQty: 1, maxQty: 1 }
    ]
  },
  {
    name: 'Cave Bat',
    description: 'A leathery-winged bat the size of a large cat, swooping silently through darkened tunnels. Its echolocation makes it nearly impossible to surprise.',
    enemy_type: 'beast',
    location_hint: 'cave_entrance',
    is_hostile: true,
    combatStats: {
      health: 15,
      maxHealth: 15,
      attack: 4,
      defense: 1,
      speed: 12
    },
    experience_reward: 10,
    currency_reward: { min: 0, max: 3 },
    loot_table: []
  },
  {
    name: 'Forest Wolf',
    description: 'A lean grey wolf with amber eyes and a deep, rumbling growl. It circles its prey patiently before lunging with startling speed. The wolf packs near Thornwick have grown dangerously bold.',
    enemy_type: 'beast',
    location_hint: 'forest_clearing',
    is_hostile: true,
    combatStats: {
      health: 30,
      maxHealth: 30,
      attack: 7,
      defense: 2,
      speed: 8
    },
    experience_reward: 25,
    currency_reward: { min: 0, max: 5 },
    loot_table: [
      { itemName: 'Small Health Potion', dropChance: 15, minQty: 1, maxQty: 1 }
    ]
  },

  // --- Level 2 enemies ---
  {
    name: 'Giant Spider',
    description: 'A bloated spider the size of a dog, with a glistening abdomen striped in black and yellow. Its bite carries a fast-acting venom that leaves limbs numb and movements sluggish.',
    enemy_type: 'beast',
    location_hint: 'forest_path',
    is_hostile: true,
    combatStats: {
      health: 25,
      maxHealth: 25,
      attack: 6,
      defense: 2,
      speed: 7
    },
    experience_reward: 20,
    currency_reward: { min: 1, max: 5 },
    loot_table: [
      { itemName: 'Antidote', dropChance: 30, minQty: 1, maxQty: 1 }
    ]
  },
  {
    name: 'Goblin Scout',
    description: 'A wiry green-skinned goblin clad in mismatched leather scraps, clutching a rusty dagger in each hand. Quick and cowardly — it prefers ambushes to fair fights.',
    enemy_type: 'humanoid',
    location_hint: 'forest_clearing',
    is_hostile: true,
    combatStats: {
      health: 28,
      maxHealth: 28,
      attack: 6,
      defense: 3,
      speed: 9
    },
    experience_reward: 22,
    currency_reward: { min: 2, max: 8 },
    loot_table: [
      { itemName: 'Iron Dagger', dropChance: 8, minQty: 1, maxQty: 1 },
      { itemName: 'Bread', dropChance: 15, minQty: 1, maxQty: 1 }
    ]
  },
  {
    name: 'Wild Boar',
    description: 'A massive tusked boar with bristled black fur and small, furious eyes. Once provoked it charges with reckless force, caring little for its own wounds.',
    enemy_type: 'beast',
    location_hint: 'forest_path',
    is_hostile: true,
    combatStats: {
      health: 38,
      maxHealth: 38,
      attack: 9,
      defense: 3,
      speed: 6
    },
    experience_reward: 30,
    currency_reward: { min: 0, max: 3 },
    loot_table: [
      { itemName: 'Bread', dropChance: 35, minQty: 1, maxQty: 2 }
    ]
  },

  // --- Level 2-3 enemies ---
  {
    name: 'Bandit',
    description: 'A hard-eyed rogue in mismatched armour, blocking the road with a rusty blade and a practiced scowl. Former soldiers and desperate farmers turned to ambush — dangerous in numbers.',
    enemy_type: 'humanoid',
    location_hint: 'mountain_pass',
    is_hostile: true,
    combatStats: {
      health: 40,
      maxHealth: 40,
      attack: 8,
      defense: 4,
      speed: 7
    },
    experience_reward: 35,
    currency_reward: { min: 5, max: 20 },
    loot_table: [
      { itemName: 'Rusty Sword', dropChance: 15, minQty: 1, maxQty: 1 },
      { itemName: 'Bread', dropChance: 20, minQty: 1, maxQty: 1 }
    ]
  },
  {
    name: 'Skeleton Warrior',
    description: 'Animated bones clad in rusted armour, clutching a corroded blade with fleshless fingers. Its hollow eye sockets glow faint blue. It does not tire, does not feel pain, and does not stop.',
    enemy_type: 'undead',
    location_hint: 'dungeon_level1',
    is_hostile: true,
    combatStats: {
      health: 45,
      maxHealth: 45,
      attack: 9,
      defense: 5,
      speed: 6
    },
    experience_reward: 42,
    currency_reward: { min: 3, max: 10 },
    loot_table: [
      { itemName: 'Iron Dagger', dropChance: 12, minQty: 1, maxQty: 1 },
      { itemName: 'Small Health Potion', dropChance: 8, minQty: 1, maxQty: 1 }
    ]
  },

  // --- Level 3 enemies ---
  {
    name: 'Goblin Shaman',
    description: 'A hunched goblin in tattered robes, clutching a gnarled staff topped with a glowing green gem. It hurls bolts of crackling energy and cackles as its magic finds its mark.',
    enemy_type: 'humanoid',
    location_hint: 'cave_system',
    is_hostile: true,
    combatStats: {
      health: 35,
      maxHealth: 35,
      attack: 11,
      defense: 3,
      speed: 7
    },
    experience_reward: 48,
    currency_reward: { min: 5, max: 15 },
    loot_table: [
      { itemName: 'Oak Staff', dropChance: 6, minQty: 1, maxQty: 1 },
      { itemName: 'Small Mana Potion', dropChance: 18, minQty: 1, maxQty: 1 }
    ]
  },
  {
    name: 'Bandit Captain',
    description: 'A scarred veteran in battered chainmail who commands the local bandit gang with cold efficiency. She fights without hesitation, exploiting every opening with practised brutality.',
    enemy_type: 'humanoid',
    location_hint: 'mountain_pass',
    is_hostile: true,
    combatStats: {
      health: 65,
      maxHealth: 65,
      attack: 12,
      defense: 6,
      speed: 6
    },
    experience_reward: 72,
    currency_reward: { min: 15, max: 50 },
    loot_table: [
      { itemName: 'Iron Dagger', dropChance: 25, minQty: 1, maxQty: 1 },
      { itemName: 'Small Health Potion', dropChance: 35, minQty: 1, maxQty: 2 },
      { itemName: 'Leather Tunic', dropChance: 8, minQty: 1, maxQty: 1 }
    ]
  }
];

const VALID_ENEMY_TYPES = ['beast', 'humanoid', 'undead'];

/**
 * Get an enemy by name.
 * @param {string} name - Enemy name (case-insensitive)
 * @returns {Object|null}
 */
function getEnemyByName(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  return ENEMIES.find(e => e.name.toLowerCase() === normalized) || null;
}

/**
 * Get all enemies of a given type.
 * @param {string} type - Enemy type ('beast', 'humanoid', 'undead')
 * @returns {Array}
 */
function getEnemiesByType(type) {
  if (!type || typeof type !== 'string') return [];
  return ENEMIES.filter(e => e.enemy_type === type.toLowerCase());
}

/**
 * Seed the npcs table with basic enemies.
 * Inserts all enemies with is_hostile=true; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @param {Object} [locationIdMap] - Map of location_hint -> numeric location_id
 *   e.g. { dungeon_level1: 5, forest_clearing: 3, ... }
 *   If a hint is not found in the map, location_id defaults to 1.
 * @param {Object} [itemIdMap] - Map of item name -> numeric item_id
 *   e.g. { 'Iron Dagger': 3, 'Bread': 20, ... }
 *   Loot table entries without a matching ID will have itemId: null.
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedEnemies(db, locationIdMap = {}, itemIdMap = {}) {
  let inserted = 0;
  let updated = 0;

  for (const enemy of ENEMIES) {
    const locationId = locationIdMap[enemy.location_hint] || 1;

    // Resolve item names to IDs in the loot table
    const resolvedLootTable = enemy.loot_table.map(entry => ({
      itemId: itemIdMap[entry.itemName] || null,
      itemName: entry.itemName,
      dropChance: entry.dropChance,
      minQty: entry.minQty,
      maxQty: entry.maxQty
    }));

    const dialogueJson = {
      combatStats: enemy.combatStats,
      experience_reward: enemy.experience_reward,
      currency_reward: enemy.currency_reward,
      loot_table: resolvedLootTable
    };

    const result = await db.query(
      `INSERT INTO npcs (location_id, name, description, dialogue_json, shop_inventory_json, is_hostile)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         location_id   = VALUES(location_id),
         description   = VALUES(description),
         dialogue_json = VALUES(dialogue_json),
         is_hostile    = VALUES(is_hostile)`,
      [
        locationId,
        enemy.name,
        enemy.description,
        JSON.stringify(dialogueJson),
        null,
        1
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: ENEMIES.length, inserted, updated };
}

module.exports = {
  ENEMIES,
  VALID_ENEMY_TYPES,
  getEnemyByName,
  getEnemiesByType,
  seedEnemies
};
