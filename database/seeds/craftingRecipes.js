/**
 * Crafting Recipes Seed
 * Defines 5 basic crafting recipes: basic potions and simple weapons.
 *
 * recipes table columns:
 *   name            VARCHAR(100) - recipe display name
 *   skill_required  VARCHAR(100) - skill name (e.g. 'alchemy', 'blacksmithing', 'woodworking')
 *   materials_json  JSON         - array of { itemName, quantity, itemId }
 *   output_item_id  INT UNSIGNED - references items(id)
 *   output_quantity INT UNSIGNED - how many are produced
 *
 * seedRecipes(db, itemIdMap) resolves item names to numeric IDs at seed time.
 * For tests without a real DB, pass an empty itemIdMap — itemId will be null.
 */

const RECIPES = [
  // --- Basic Potions (alchemy) ---
  {
    name: 'Brew Small Health Potion',
    skill_required: 'alchemy',
    skill_level_required: 1,
    outputItemName: 'Small Health Potion',
    output_quantity: 1,
    materials: [
      { itemName: 'Healing Herb', quantity: 2 },
      { itemName: 'Empty Vial', quantity: 1 }
    ],
    description: 'Combine healing herbs with an empty vial to brew a small health potion.'
  },
  {
    name: 'Brew Medium Health Potion',
    skill_required: 'alchemy',
    skill_level_required: 5,
    outputItemName: 'Medium Health Potion',
    output_quantity: 1,
    materials: [
      { itemName: 'Small Health Potion', quantity: 2 },
      { itemName: 'Healing Herb', quantity: 1 }
    ],
    description: 'Concentrate two small health potions with a fresh herb to produce a medium health potion.'
  },
  {
    name: 'Brew Small Mana Potion',
    skill_required: 'alchemy',
    skill_level_required: 3,
    outputItemName: 'Small Mana Potion',
    output_quantity: 1,
    materials: [
      { itemName: 'Arcane Crystal', quantity: 1 },
      { itemName: 'Empty Vial', quantity: 1 }
    ],
    description: 'Dissolve an arcane crystal into an empty vial to brew a small mana potion.'
  },

  // --- Simple Weapons (blacksmithing / woodworking) ---
  {
    name: 'Forge Iron Dagger',
    skill_required: 'blacksmithing',
    skill_level_required: 1,
    outputItemName: 'Iron Dagger',
    output_quantity: 1,
    materials: [
      { itemName: 'Iron Ingot', quantity: 1 },
      { itemName: 'Leather Strip', quantity: 1 }
    ],
    description: 'Shape an iron ingot at the forge and wrap the tang with leather to craft an iron dagger.'
  },
  {
    name: 'Carve Wooden Club',
    skill_required: 'woodworking',
    skill_level_required: 1,
    outputItemName: 'Wooden Club',
    output_quantity: 1,
    materials: [
      { itemName: 'Hardwood Log', quantity: 2 }
    ],
    description: 'Carve and shape two hardwood logs into a sturdy wooden club.'
  }
];

/**
 * Get a recipe by name.
 * @param {string} name - Recipe name (case-insensitive)
 * @returns {Object|null}
 */
function getRecipeByName(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  return RECIPES.find(r => r.name.toLowerCase() === normalized) || null;
}

/**
 * Get all recipes requiring a given skill.
 * @param {string} skill - Skill name (case-insensitive)
 * @returns {Array}
 */
function getRecipesBySkill(skill) {
  if (!skill || typeof skill !== 'string') return [];
  return RECIPES.filter(r => r.skill_required === skill.toLowerCase());
}

/**
 * Seed the recipes table with basic crafting recipes.
 * Inserts all recipes; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @param {Object} [itemIdMap] - Map of item name -> numeric item_id
 *   e.g. { 'Small Health Potion': 13, 'Iron Dagger': 3, ... }
 *   Items without a matching ID will have itemId: null in materials_json.
 *   output_item_id defaults to 1 when the output item name is not in the map.
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedRecipes(db, itemIdMap = {}) {
  let inserted = 0;
  let updated = 0;

  for (const recipe of RECIPES) {
    const outputItemId = itemIdMap[recipe.outputItemName] || 1;

    const resolvedMaterials = recipe.materials.map(mat => ({
      itemName: mat.itemName,
      quantity: mat.quantity,
      itemId: itemIdMap[mat.itemName] || null
    }));

    const materialsJson = JSON.stringify(resolvedMaterials);

    const result = await db.query(
      `INSERT INTO recipes (name, skill_required, materials_json, output_item_id, output_quantity)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         skill_required  = VALUES(skill_required),
         materials_json  = VALUES(materials_json),
         output_item_id  = VALUES(output_item_id),
         output_quantity = VALUES(output_quantity)`,
      [
        recipe.name,
        recipe.skill_required,
        materialsJson,
        outputItemId,
        recipe.output_quantity
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: RECIPES.length, inserted, updated };
}

module.exports = {
  RECIPES,
  getRecipeByName,
  getRecipesBySkill,
  seedRecipes
};
