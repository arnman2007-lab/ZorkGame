/**
 * Items Seed
 * Defines 20 basic items: weapons, armor, and consumables.
 *
 * Item types: 'weapon', 'armor', 'consumable'
 * weight: decimal kg
 * value_copper: price in lowest currency denomination
 * stats: weapon { damage_min, damage_max, speed, required_strength }
 *        armor  { defense, slot, type }
 *        consumable { effect, amount }
 */

const ITEMS = [
  // --- Weapons (7) ---
  {
    name: 'Rusty Sword',
    description: 'A battered iron sword with a pitted blade. It has seen better days, but still holds an edge sharp enough to draw blood.',
    type: 'weapon',
    weight: 3.0,
    value_copper: 50,
    stats: { damage_min: 4, damage_max: 8, speed: 1.0, required_strength: 8 }
  },
  {
    name: 'Wooden Club',
    description: 'A heavy length of hardwood, crude but effective. Favoured by those who lack coin for proper arms.',
    type: 'weapon',
    weight: 2.0,
    value_copper: 20,
    stats: { damage_min: 3, damage_max: 6, speed: 0.9, required_strength: 6 }
  },
  {
    name: 'Iron Dagger',
    description: 'A short, double-edged blade balanced for quick thrusts. The weapon of choice for rogues and travellers who value speed over power.',
    type: 'weapon',
    weight: 0.5,
    value_copper: 75,
    stats: { damage_min: 3, damage_max: 5, speed: 1.5, required_strength: 4 }
  },
  {
    name: 'Shortbow',
    description: 'A compact recurve bow carved from yew. Its shorter draw sacrifices some power for ease of use in tight corridors and dense forests.',
    type: 'weapon',
    weight: 1.5,
    value_copper: 100,
    stats: { damage_min: 5, damage_max: 9, speed: 1.2, required_strength: 6 }
  },
  {
    name: 'Oak Staff',
    description: 'A gnarled staff of ancient oak, worn smooth by years of use. Mages channel their spells through its grain; fighters use it to crack skulls.',
    type: 'weapon',
    weight: 2.0,
    value_copper: 80,
    stats: { damage_min: 3, damage_max: 7, speed: 1.1, required_strength: 5 }
  },
  {
    name: 'Iron Mace',
    description: 'A flanged iron mace that delivers bone-crushing blows. Especially effective against armoured foes whose plate does little to soften the impact.',
    type: 'weapon',
    weight: 3.5,
    value_copper: 90,
    stats: { damage_min: 6, damage_max: 10, speed: 0.8, required_strength: 10 }
  },
  {
    name: 'Hand Axe',
    description: 'A single-bladed hatchet with a sturdy ash handle. Equally at home splitting firewood or splitting skulls, it is a versatile tool for the rough-and-tumble adventurer.',
    type: 'weapon',
    weight: 2.5,
    value_copper: 65,
    stats: { damage_min: 5, damage_max: 9, speed: 1.0, required_strength: 7 }
  },

  // --- Armor (7) ---
  {
    name: 'Leather Tunic',
    description: 'A hardened leather jerkin that covers the torso. It provides modest protection without hampering movement, making it a favourite among scouts and rogues.',
    type: 'armor',
    weight: 5.0,
    value_copper: 100,
    stats: { defense: 5, slot: 'chest', type: 'light' }
  },
  {
    name: 'Iron Chainmail',
    description: 'Interlocking rings of iron hammered into a flexible coat. It rattles with every step but turns aside most slashing blows with ease.',
    type: 'armor',
    weight: 15.0,
    value_copper: 400,
    stats: { defense: 12, slot: 'chest', type: 'medium' }
  },
  {
    name: 'Leather Boots',
    description: 'Sturdy boots of thick-tanned hide, reinforced at the toe and heel. They keep your feet dry in marshland and protect against ankle-biting critters.',
    type: 'armor',
    weight: 1.5,
    value_copper: 60,
    stats: { defense: 2, slot: 'feet', type: 'light' }
  },
  {
    name: 'Iron Helmet',
    description: 'A simple iron dome with a fixed nasal guard. It offers solid head protection against falling rocks, club blows, and the occasional goblin ambush.',
    type: 'armor',
    weight: 4.0,
    value_copper: 150,
    stats: { defense: 6, slot: 'head', type: 'medium' }
  },
  {
    name: 'Leather Gloves',
    description: 'Fingerless gloves of supple leather that protect the knuckles without sacrificing grip. A practical choice for any adventurer who swings a blade.',
    type: 'armor',
    weight: 0.5,
    value_copper: 40,
    stats: { defense: 1, slot: 'hands', type: 'light' }
  },
  {
    name: 'Wooden Shield',
    description: 'A round shield of laminated pine banded with iron. It will not survive many hard blows, but in a pinch it is the difference between a bruise and a death wound.',
    type: 'armor',
    weight: 4.0,
    value_copper: 80,
    stats: { defense: 4, slot: 'offhand', type: 'light' }
  },
  {
    name: 'Iron Buckler',
    description: 'A small iron shield strapped to the forearm. Its compact size lets a skilled fighter parry attacks without sacrificing offensive speed.',
    type: 'armor',
    weight: 2.5,
    value_copper: 120,
    stats: { defense: 3, slot: 'offhand', type: 'medium' }
  },

  // --- Consumables (6) ---
  {
    name: 'Small Health Potion',
    description: 'A thumb-sized vial of crimson liquid that smells faintly of copper and herbs. It closes minor wounds and restores a small measure of vitality.',
    type: 'consumable',
    weight: 0.2,
    value_copper: 30,
    stats: { effect: 'heal', amount: 25 }
  },
  {
    name: 'Medium Health Potion',
    description: 'A palm-sized bottle of deep red restorative. The warmth spreads through the body on swallowing, knitting flesh and chasing away fatigue.',
    type: 'consumable',
    weight: 0.3,
    value_copper: 75,
    stats: { effect: 'heal', amount: 60 }
  },
  {
    name: 'Small Mana Potion',
    description: 'A slender vial of shimmering blue liquid crackling with contained arcane energy. It restores a modest amount of magical focus.',
    type: 'consumable',
    weight: 0.2,
    value_copper: 35,
    stats: { effect: 'restore_mana', amount: 25 }
  },
  {
    name: 'Medium Mana Potion',
    description: 'A cobalt flask of concentrated arcane essence. Mages prize it for its reliable restoration of mana mid-battle, though it tastes of lightning and regret.',
    type: 'consumable',
    weight: 0.3,
    value_copper: 80,
    stats: { effect: 'restore_mana', amount: 60 }
  },
  {
    name: 'Antidote',
    description: 'A murky green tincture brewed from nightshade blossom and purified water. It neutralises most common poisons within moments of ingestion.',
    type: 'consumable',
    weight: 0.1,
    value_copper: 25,
    stats: { effect: 'cure_poison', amount: 1 }
  },
  {
    name: 'Bread',
    description: 'A dense round loaf of coarse rye bread, still faintly warm. It fills the belly and slowly restores a small amount of health when eaten outside combat.',
    type: 'consumable',
    weight: 0.3,
    value_copper: 5,
    stats: { effect: 'heal_slow', amount: 10 }
  }
];

const VALID_TYPES = ['weapon', 'armor', 'consumable'];

/**
 * Get an item by name.
 * @param {string} name - Item name (case-insensitive)
 * @returns {Object|null}
 */
function getItemByName(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  return ITEMS.find(i => i.name.toLowerCase() === normalized) || null;
}

/**
 * Get all items of a given type.
 * @param {string} type - 'weapon', 'armor', or 'consumable'
 * @returns {Array}
 */
function getItemsByType(type) {
  if (!type || typeof type !== 'string') return [];
  return ITEMS.filter(i => i.type === type.toLowerCase());
}

/**
 * Seed the items table.
 * Inserts all items; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedItems(db) {
  let inserted = 0;
  let updated = 0;

  for (const item of ITEMS) {
    const result = await db.query(
      `INSERT INTO items (name, description, type, weight, value_copper, stats_json)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         description  = VALUES(description),
         type         = VALUES(type),
         weight       = VALUES(weight),
         value_copper = VALUES(value_copper),
         stats_json   = VALUES(stats_json)`,
      [
        item.name,
        item.description,
        item.type,
        item.weight,
        item.value_copper,
        JSON.stringify(item.stats)
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: ITEMS.length, inserted, updated };
}

module.exports = {
  ITEMS,
  VALID_TYPES,
  getItemByName,
  getItemsByType,
  seedItems
};
