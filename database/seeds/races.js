/**
 * Races Seed
 * Defines the 5 playable races with descriptions and stat bonuses.
 *
 * Valid stat bonus keys: strength, agility, intelligence, wisdom,
 *   constitution, charisma, health, mana, stamina
 *
 * availableClasses: empty array means no class restriction (all classes available).
 */

const RACES = [
  {
    name: 'Human',
    description: 'Adaptable and resourceful, humans thrive in any environment. Their natural versatility grants no particular strengths, but also no weaknesses. Humans may pursue any path they choose.',
    statBonuses: {},
    availableClasses: []
  },
  {
    name: 'Elf',
    description: 'Slender and graceful, elves possess a natural affinity for magic and preternaturally keen senses. Centuries of study grant deep wisdom, though their slight frames make them less hardy than sturdier races.',
    statBonuses: {
      agility: 2,
      intelligence: 2,
      wisdom: 1,
      constitution: -2,
      strength: -1
    },
    availableClasses: ['Mage', 'Ranger', 'Rogue', 'Cleric', 'Bard']
  },
  {
    name: 'Dwarf',
    description: 'Stocky and unyielding, dwarves are renowned for their toughness and craftsmanship. Their dense, powerful builds make them fearsome warriors and master artisans, though their stout frames limit their speed.',
    statBonuses: {
      strength: 2,
      constitution: 2,
      wisdom: 1,
      agility: -2,
      charisma: -1
    },
    availableClasses: ['Warrior', 'Cleric', 'Paladin', 'Ranger']
  },
  {
    name: 'Halfling',
    description: 'Small and impossibly quick, halflings rely on cunning and charm rather than brute force. Their nimble fingers and disarming smiles make them natural rogues and traders, though they lack the raw power of larger races.',
    statBonuses: {
      agility: 3,
      charisma: 2,
      strength: -2,
      constitution: -1
    },
    availableClasses: ['Rogue', 'Bard', 'Ranger', 'Mage']
  },
  {
    name: 'Orc',
    description: 'Powerful and fierce, orcs are among the most physically imposing races on the island. Their thick hides and tremendous strength make them fearsome combatants, though their blunt nature can hinder more subtle pursuits.',
    statBonuses: {
      strength: 4,
      constitution: 1,
      health: 10,
      intelligence: -2,
      charisma: -1
    },
    availableClasses: ['Warrior', 'Berserker', 'Shaman', 'Paladin']
  }
];

/**
 * Get a race by name.
 * @param {string} name - Race name (case-insensitive)
 * @returns {Object|null}
 */
function getRaceByName(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  return RACES.find(r => r.name.toLowerCase() === normalized) || null;
}

/**
 * Seed the races table.
 * Inserts all 5 races; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedRaces(db) {
  let inserted = 0;
  let updated = 0;

  for (const race of RACES) {
    const result = await db.query(
      `INSERT INTO races (name, description, stat_bonuses_json, available_classes_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         description          = VALUES(description),
         stat_bonuses_json    = VALUES(stat_bonuses_json),
         available_classes_json = VALUES(available_classes_json)`,
      [
        race.name,
        race.description,
        JSON.stringify(race.statBonuses),
        JSON.stringify(race.availableClasses)
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: RACES.length, inserted, updated };
}

module.exports = {
  RACES,
  getRaceByName,
  seedRaces
};
