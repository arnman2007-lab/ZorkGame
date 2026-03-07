/**
 * Beginner Quests Seed
 * Defines 5 beginner quests for new players.
 *
 * Quest types: 'kill', 'collect', 'deliver', 'explore', 'escort', 'chain'
 * npc_hint: human-readable key for resolving giver/completion NPC IDs at seed time
 * requirements_json: { type, objectives, minLevel, maxLevel, prerequisiteQuestNames }
 * rewards_json: { experience, currency: { copper, silver, gold }, items: [{ name, quantity }] }
 * repeatable: false for all beginner quests
 */

const QUESTS = [
  {
    title: 'The Healing Herbs',
    description: 'Brother Aldric, the temple healer, needs silverleaf herbs to treat a fever spreading among the farmworkers. Collect five bundles from near the stream south of town.',
    type: 'collect',
    objectives: [
      {
        type: 'collect',
        target: 'silverleaf_herb',
        required: 5,
        description: 'Collect 5 bundles of silverleaf herb from near the southern stream'
      }
    ],
    rewards: {
      experience: 50,
      currency: { copper: 30, silver: 0, gold: 0 },
      items: [{ name: 'Small Health Potion', quantity: 2 }]
    },
    requirements: {
      minLevel: 1,
      maxLevel: null,
      prerequisiteQuestNames: []
    },
    giverNpcHint: 'brother_aldric',
    completionNpcHint: 'brother_aldric',
    repeatable: false,
    sortOrder: 10
  },
  {
    title: 'Wolf Hunt',
    description: 'Captain Sylara has tasked you with culling the wolf pack that has been preying on livestock near the forest edge. Bring the fight to them before more animals are lost.',
    type: 'kill',
    objectives: [
      {
        type: 'kill',
        target: 'wolf',
        required: 3,
        description: 'Defeat 3 wolves near the forest edge'
      }
    ],
    rewards: {
      experience: 75,
      currency: { copper: 50, silver: 0, gold: 0 },
      items: []
    },
    requirements: {
      minLevel: 1,
      maxLevel: null,
      prerequisiteQuestNames: []
    },
    giverNpcHint: 'captain_sylara',
    completionNpcHint: 'captain_sylara',
    repeatable: false,
    sortOrder: 20
  },
  {
    title: 'Bread Delivery',
    description: "Old Tobias at the general store needs a loaf of bread delivered to Innkeeper Helga at the Weary Boot. A simple errand, but Tobias is too busy minding the shop to go himself.",
    type: 'deliver',
    objectives: [
      {
        type: 'deliver',
        target: 'bread',
        required: 1,
        description: "Deliver a loaf of bread from Old Tobias to Innkeeper Helga at the Weary Boot"
      }
    ],
    rewards: {
      experience: 40,
      currency: { copper: 20, silver: 0, gold: 0 },
      items: [{ name: 'Small Health Potion', quantity: 1 }]
    },
    requirements: {
      minLevel: 1,
      maxLevel: null,
      prerequisiteQuestNames: []
    },
    giverNpcHint: 'old_tobias',
    completionNpcHint: 'innkeeper_helga',
    repeatable: false,
    sortOrder: 30
  },
  {
    title: 'Explore Thornwick',
    description: "Elder Marcus wants you to familiarise yourself with Thornwick's key locations before venturing further afield. Visit the guard post, the temple, and the blacksmith's forge.",
    type: 'explore',
    objectives: [
      {
        type: 'explore',
        target: 'thornwick_locations',
        required: 3,
        description: 'Visit 3 key locations in Thornwick: the guard post, the temple, and the blacksmith'
      }
    ],
    rewards: {
      experience: 60,
      currency: { copper: 25, silver: 0, gold: 0 },
      items: []
    },
    requirements: {
      minLevel: 1,
      maxLevel: null,
      prerequisiteQuestNames: []
    },
    giverNpcHint: 'elder_marcus',
    completionNpcHint: 'elder_marcus',
    repeatable: false,
    sortOrder: 40
  },
  {
    title: 'Bandit Bounty',
    description: 'With the wolf threat handled, Captain Sylara has a harder assignment: bandits have been waylaying merchants on the eastern road. Thin their numbers and make the road safe again.',
    type: 'kill',
    objectives: [
      {
        type: 'kill',
        target: 'bandit',
        required: 3,
        description: 'Defeat 3 bandits on the eastern road'
      }
    ],
    rewards: {
      experience: 100,
      currency: { copper: 80, silver: 0, gold: 0 },
      items: [{ name: 'Iron Dagger', quantity: 1 }]
    },
    requirements: {
      minLevel: 2,
      maxLevel: null,
      prerequisiteQuestNames: ['Wolf Hunt']
    },
    giverNpcHint: 'captain_sylara',
    completionNpcHint: 'captain_sylara',
    repeatable: false,
    sortOrder: 50
  }
];

const VALID_QUEST_TYPES = ['kill', 'collect', 'deliver', 'explore', 'escort', 'chain'];

/**
 * Get a quest definition by title.
 * @param {string} title - Quest title (case-insensitive)
 * @returns {Object|null}
 */
function getQuestByTitle(title) {
  if (!title || typeof title !== 'string') return null;
  const normalized = title.trim().toLowerCase();
  return QUESTS.find(q => q.title.toLowerCase() === normalized) || null;
}

/**
 * Get all quest definitions of a given type.
 * @param {string} type - Quest type string
 * @returns {Array}
 */
function getQuestsByType(type) {
  if (!type || typeof type !== 'string') return [];
  return QUESTS.filter(q => q.type === type.toLowerCase());
}

/**
 * Seed the quests table.
 * Inserts all beginner quests; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @param {Object} [npcIdMap] - Map of npc_hint -> numeric NPC id
 *   e.g. { brother_aldric: 3, captain_sylara: 2, ... }
 *   If a hint is not found in the map, giver/completion NPC id defaults to null.
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedQuests(db, npcIdMap = {}) {
  let inserted = 0;
  let updated = 0;

  for (const quest of QUESTS) {
    const giverNpcId = npcIdMap[quest.giverNpcHint] || null;
    const completionNpcId = npcIdMap[quest.completionNpcHint] || null;

    const requirementsJson = JSON.stringify({
      type: quest.type,
      objectives: quest.objectives,
      minLevel: quest.requirements.minLevel,
      maxLevel: quest.requirements.maxLevel,
      prerequisiteQuestNames: quest.requirements.prerequisiteQuestNames,
      giverNpcId,
      completionNpcId,
      sortOrder: quest.sortOrder
    });

    const rewardsJson = JSON.stringify(quest.rewards);

    const result = await db.query(
      `INSERT INTO quests (name, description, requirements_json, rewards_json, repeatable)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         description       = VALUES(description),
         requirements_json = VALUES(requirements_json),
         rewards_json      = VALUES(rewards_json),
         repeatable        = VALUES(repeatable)`,
      [
        quest.title,
        quest.description,
        requirementsJson,
        rewardsJson,
        quest.repeatable ? 1 : 0
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: QUESTS.length, inserted, updated };
}

module.exports = {
  QUESTS,
  VALID_QUEST_TYPES,
  getQuestByTitle,
  getQuestsByType,
  seedQuests
};
