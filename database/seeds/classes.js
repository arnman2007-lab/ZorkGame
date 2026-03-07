/**
 * Classes Seed
 * Defines the 8 playable classes with descriptions and starting stats.
 *
 * Starting stat keys: strength, agility, intelligence, wisdom,
 *   constitution, charisma, health, mana, stamina
 *
 * startingSkills: array of skill names the class begins with.
 */

const CLASSES = [
  {
    name: 'Warrior',
    description: 'Masters of melee combat, warriors channel raw strength and battlefield experience into devastating attacks. Their heavy armour and shield discipline make them the most durable frontline fighters, though they rely little on magic.',
    startingStats: {
      strength: 15,
      constitution: 13,
      agility: 9,
      health: 130,
      mana: 20,
      stamina: 120
    },
    startingSkills: ['Sword Mastery', 'Shield Block', 'Battle Cry']
  },
  {
    name: 'Mage',
    description: 'Scholars of the arcane arts, mages wield devastating spells drawn from deep wells of magical knowledge. Their fragile bodies belie terrible destructive power, and their mastery of mana lets them reshape reality itself — at a cost.',
    startingStats: {
      intelligence: 16,
      wisdom: 13,
      agility: 11,
      health: 80,
      mana: 150,
      stamina: 75
    },
    startingSkills: ['Arcane Bolt', 'Mana Shield', 'Spellcraft']
  },
  {
    name: 'Ranger',
    description: 'Swift and self-reliant, rangers are hunters and scouts equally at home in wilderness or dungeon. Expert archers and trackers, they rely on speed and foresight rather than brute strength, and their knowledge of nature gives them surprising versatility.',
    startingStats: {
      agility: 14,
      strength: 12,
      constitution: 11,
      wisdom: 11,
      health: 110,
      mana: 40,
      stamina: 110
    },
    startingSkills: ['Archery', 'Track', 'Nature Lore']
  },
  {
    name: 'Rogue',
    description: 'Cunning and quick, rogues survive by striking hard before their enemies can react. Masters of stealth, lockpicking, and exploiting weaknesses, they deal punishing damage from the shadows and excel at tasks where subtlety is worth more than brute force.',
    startingStats: {
      agility: 16,
      intelligence: 12,
      charisma: 11,
      constitution: 10,
      health: 95,
      mana: 30,
      stamina: 120
    },
    startingSkills: ['Sneak Attack', 'Lockpick', 'Shadow Step']
  },
  {
    name: 'Cleric',
    description: 'Servants of the divine, clerics channel holy power to heal allies and smite the undead. Their deep wisdom grants access to potent restorative magic, and their sturdy constitution lets them stand at the front of battle when the faithful need protection.',
    startingStats: {
      wisdom: 15,
      constitution: 12,
      strength: 10,
      health: 110,
      mana: 120,
      stamina: 90
    },
    startingSkills: ['Heal', 'Holy Light', 'Divine Protection']
  },
  {
    name: 'Paladin',
    description: 'Holy warriors who blend martial prowess with divine magic, paladins are steadfast defenders of the weak. Their sacred oaths grant them both the strength to face evil in direct combat and the divine favour to bolster their companions.',
    startingStats: {
      strength: 14,
      constitution: 13,
      wisdom: 13,
      health: 120,
      mana: 80,
      stamina: 100
    },
    startingSkills: ['Holy Strike', 'Lay on Hands', 'Divine Aura']
  },
  {
    name: 'Bard',
    description: 'Charismatic wanderers who turn music and wit into potent magic, bards support their allies with inspiring performances and weave enchantments that confound enemies. Their versatile skill set and silver tongues open doors that strength and steel cannot.',
    startingStats: {
      charisma: 16,
      agility: 12,
      intelligence: 12,
      constitution: 10,
      health: 95,
      mana: 100,
      stamina: 100
    },
    startingSkills: ['Inspire', 'Song of Healing', 'Charm']
  },
  {
    name: 'Berserker',
    description: 'Ferocious warriors who forsake defence for unbridled offensive power, berserkers enter a primal battle rage that turns them into wrecking forces of nature. Their reckless fighting style burns through stamina quickly but few enemies survive long enough to matter.',
    startingStats: {
      strength: 17,
      constitution: 14,
      agility: 9,
      health: 150,
      mana: 0,
      stamina: 130
    },
    startingSkills: ['Berserker Rage', 'Reckless Attack', 'Intimidate']
  },
  {
    name: 'Shaman',
    description: 'Spirit-callers who walk between the mortal world and the realm of ancestors, shamans draw on elemental forces and ancestral wisdom to empower allies and curse foes. Their deep connection to nature and spirits makes them unpredictable but formidable advisors in any conflict.',
    startingStats: {
      wisdom: 14,
      intelligence: 13,
      constitution: 12,
      health: 105,
      mana: 130,
      stamina: 90
    },
    startingSkills: ['Spirit Call', 'Earth Hex', 'Ancestral Blessing']
  }
];

/**
 * Get a class by name.
 * @param {string} name - Class name (case-insensitive)
 * @returns {Object|null}
 */
function getClassByName(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  return CLASSES.find(c => c.name.toLowerCase() === normalized) || null;
}

/**
 * Seed the classes table.
 * Inserts all classes; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedClasses(db) {
  let inserted = 0;
  let updated = 0;

  for (const cls of CLASSES) {
    const result = await db.query(
      `INSERT INTO classes (name, description, starting_stats_json, starting_skills_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         description          = VALUES(description),
         starting_stats_json  = VALUES(starting_stats_json),
         starting_skills_json = VALUES(starting_skills_json)`,
      [
        cls.name,
        cls.description,
        JSON.stringify(cls.startingStats),
        JSON.stringify(cls.startingSkills)
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: CLASSES.length, inserted, updated };
}

module.exports = {
  CLASSES,
  getClassByName,
  seedClasses
};
