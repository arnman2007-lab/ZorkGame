/**
 * Starter NPCs Seed
 * Defines 10 starter NPCs: quest givers, merchants, trainers, and service NPCs.
 *
 * NPC types: 'quest_giver', 'merchant', 'innkeeper', 'trainer', 'neutral'
 * location_hint: human-readable key for resolving location_id at seed time
 * dialogue_json: { rootNodeId, nodes: { [nodeId]: { text, choices: [{id, text, nextNodeId}], isEnd } } }
 * shop_inventory_json: { items: [{ name, quantity, price_copper }] } or null
 * is_hostile: always false for starter NPCs
 */

const NPCS = [
  // --- Quest Givers (3) ---
  {
    name: 'Elder Marcus',
    description: 'A weathered old man with silver hair and kind eyes. He has lived in this town longer than anyone can remember and knows every soul who passes through.',
    npc_type: 'quest_giver',
    location_hint: 'town_square',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Ah, a new face! Welcome, traveller. I am Elder Marcus. This town has need of adventurous souls like yourself. Might you spare a moment?',
          choices: [
            { id: 'ask_quests', text: 'What do you need help with?', nextNodeId: 'quests_intro' },
            { id: 'ask_town', text: 'Tell me about this town.', nextNodeId: 'town_info' },
            { id: 'farewell', text: 'Farewell, Elder.', nextNodeId: null }
          ],
          isEnd: false
        },
        quests_intro: {
          text: 'There are always tasks for willing hands. The forest needs clearing of wolves, the mill needs grain delivered, and strange lights have been seen near the old ruins. Speak with me again when you are ready.',
          choices: [
            { id: 'back', text: 'I will return when I am ready.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        town_info: {
          text: 'This is Thornwick, a modest but proud settlement. We have a blacksmith, an alchemist, and a fine inn. The road east leads to the great forest; the north road to the mountains. Stay safe if you venture far.',
          choices: [
            { id: 'back', text: 'Thank you for the information.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        }
      }
    },
    shop_inventory: null
  },
  {
    name: 'Captain Sylara',
    description: 'A lean elven woman in polished leather armour. Her sharp green eyes miss nothing, and the twin short swords at her hips are worn smooth from use.',
    npc_type: 'quest_giver',
    location_hint: 'guard_post',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Halt. State your business. If you are looking for work, I have assignments for capable fighters. The roads do not patrol themselves.',
          choices: [
            { id: 'ask_work', text: 'I am looking for work.', nextNodeId: 'work_offer' },
            { id: 'ask_threats', text: 'What threats are there on the roads?', nextNodeId: 'threat_info' },
            { id: 'farewell', text: 'Just passing through.', nextNodeId: null }
          ],
          isEnd: false
        },
        work_offer: {
          text: 'Good. Bandit activity has increased on the eastern road, and wolves have been preying on livestock near the forest edge. Bring me proof of your deeds and you will be compensated.',
          choices: [
            { id: 'accept', text: 'I will handle it.', nextNodeId: 'accepted' }
          ],
          isEnd: false
        },
        threat_info: {
          text: 'Bandits to the east, wolves to the south. There are also rumours of something darker stirring in the old dungeon beneath the mountain, but that is no business for an untested traveller.',
          choices: [
            { id: 'back', text: 'I see. Thank you.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        accepted: {
          text: 'See that you do. Report back when the work is done. I will be here.',
          choices: [],
          isEnd: true
        }
      }
    },
    shop_inventory: null
  },
  {
    name: 'Brother Aldric',
    description: 'A stocky dwarf in the simple grey robes of a travelling healer. He carries a worn satchel stuffed with herbs and bandages, and speaks with a gentle but firm voice.',
    npc_type: 'quest_giver',
    location_hint: 'temple',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Blessings upon you, friend. I am Brother Aldric of the Healing Order. I tend the sick and the injured here in Thornwick. Perhaps you could assist me in gathering medicinal herbs?',
          choices: [
            { id: 'offer_help', text: 'I would be glad to help.', nextNodeId: 'herb_request' },
            { id: 'ask_healing', text: 'Can you heal my wounds?', nextNodeId: 'healing_offer' },
            { id: 'farewell', text: 'I must be on my way.', nextNodeId: null }
          ],
          isEnd: false
        },
        herb_request: {
          text: 'Wonderful. I need five bundles of silverleaf herb — it grows near the stream to the south. It is essential for treating the fever that has spread among the farmworkers. Will you fetch them for me?',
          choices: [
            { id: 'accept', text: 'I will find them.', nextNodeId: 'accepted' },
            { id: 'decline', text: 'Not right now.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        healing_offer: {
          text: 'Of course. Rest here a moment. The light of the Order will mend your wounds, though the mending of a troubled spirit takes longer. Come back any time you need tending.',
          choices: [
            { id: 'thanks', text: 'Thank you, Brother.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        accepted: {
          text: 'May the Order guide your steps. Be careful near the stream — I have heard reports of snakes in the reeds.',
          choices: [],
          isEnd: true
        }
      }
    },
    shop_inventory: null
  },

  // --- Merchants (4) ---
  {
    name: 'Gareth the Smith',
    description: 'A barrel-chested man with arms like oak boughs and a permanent smudge of soot across his forehead. He hammers iron with an easy confidence born from thirty years at the forge.',
    npc_type: 'merchant',
    location_hint: 'blacksmith',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Welcome to my forge. Finest ironwork in three counties, if I do say so myself. Looking to buy, sell, or just admire the craftsmanship?',
          choices: [
            { id: 'buy', text: 'I want to see what you have for sale.', nextNodeId: 'shop' },
            { id: 'sell', text: 'I have items to sell.', nextNodeId: 'sell' },
            { id: 'farewell', text: 'Just looking, thanks.', nextNodeId: null }
          ],
          isEnd: false
        },
        shop: {
          text: 'Take a look at what I have on hand. Quality guaranteed, or I will rework it myself.',
          choices: [
            { id: 'back', text: 'Let me browse.', nextNodeId: null }
          ],
          isEnd: true
        },
        sell: {
          text: 'Show me what you have got. I buy good iron and steel — no junk.',
          choices: [
            { id: 'back', text: 'Here is what I have.', nextNodeId: null }
          ],
          isEnd: true
        }
      }
    },
    shop_inventory: {
      items: [
        { name: 'Rusty Sword', quantity: 5, price_copper: 55 },
        { name: 'Iron Dagger', quantity: 8, price_copper: 80 },
        { name: 'Iron Mace', quantity: 3, price_copper: 95 },
        { name: 'Hand Axe', quantity: 4, price_copper: 70 },
        { name: 'Iron Chainmail', quantity: 2, price_copper: 420 },
        { name: 'Iron Helmet', quantity: 3, price_copper: 160 },
        { name: 'Iron Buckler', quantity: 4, price_copper: 130 },
        { name: 'Wooden Shield', quantity: 3, price_copper: 85 }
      ]
    }
  },
  {
    name: 'Mira Brightleaf',
    description: 'A wiry half-elven woman surrounded by the mingled scents of herbs, reagents, and burnt sulphur. Her nimble fingers are perpetually stained with various alchemical dyes.',
    npc_type: 'merchant',
    location_hint: 'alchemist_shop',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Oh! A customer. Forgive the mess — I was in the middle of an experiment. Welcome to Brightleaf Alchemy. I have potions, tinctures, and curiosities. What do you need?',
          choices: [
            { id: 'buy', text: 'I need potions and supplies.', nextNodeId: 'shop' },
            { id: 'ask_craft', text: 'Do you know anything about alchemy?', nextNodeId: 'alchemy_tip' },
            { id: 'farewell', text: 'Nothing for now, thank you.', nextNodeId: null }
          ],
          isEnd: false
        },
        shop: {
          text: 'Browse my stock — everything is freshly brewed. I restock weekly, so check back if something is sold out.',
          choices: [
            { id: 'back', text: 'Let me look.', nextNodeId: null }
          ],
          isEnd: true
        },
        alchemy_tip: {
          text: 'Alchemy is the art of coaxing hidden properties from raw materials. If you find unusual plants or creature parts in your travels, bring them to me — I can often identify their value. And always label your vials!',
          choices: [
            { id: 'thanks', text: 'Good advice.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        }
      }
    },
    shop_inventory: {
      items: [
        { name: 'Small Health Potion', quantity: 20, price_copper: 35 },
        { name: 'Medium Health Potion', quantity: 10, price_copper: 80 },
        { name: 'Small Mana Potion', quantity: 20, price_copper: 40 },
        { name: 'Medium Mana Potion', quantity: 10, price_copper: 85 },
        { name: 'Antidote', quantity: 15, price_copper: 30 }
      ]
    }
  },
  {
    name: 'Old Tobias',
    description: 'A round-faced man of indeterminate age with a cheerful disposition and an encyclopaedic knowledge of every item crammed into his chaotically organised shop.',
    npc_type: 'merchant',
    location_hint: 'general_store',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Come in, come in! If I do not have it, I can get it — though it might take a while. What are you after today?',
          choices: [
            { id: 'buy', text: 'Let me see what you have.', nextNodeId: 'shop' },
            { id: 'ask_info', text: 'What do travellers usually need around here?', nextNodeId: 'travel_tips' },
            { id: 'farewell', text: 'Nothing today.', nextNodeId: null }
          ],
          isEnd: false
        },
        shop: {
          text: 'Have a rummage. Everything is priced fair. Do not mind the cat.',
          choices: [
            { id: 'back', text: 'Thanks.', nextNodeId: null }
          ],
          isEnd: true
        },
        travel_tips: {
          text: 'Bread and antidotes, mostly. The forest path is full of poisonous spiders, and nobody thinks to prepare until it is too late. I also recommend a good sturdy pair of boots for the mountain trails.',
          choices: [
            { id: 'thanks', text: 'Sound advice.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        }
      }
    },
    shop_inventory: {
      items: [
        { name: 'Bread', quantity: 30, price_copper: 6 },
        { name: 'Small Health Potion', quantity: 10, price_copper: 38 },
        { name: 'Antidote', quantity: 10, price_copper: 28 },
        { name: 'Leather Boots', quantity: 5, price_copper: 65 },
        { name: 'Leather Gloves', quantity: 5, price_copper: 45 },
        { name: 'Wooden Club', quantity: 4, price_copper: 22 }
      ]
    }
  },
  {
    name: 'Innkeeper Helga',
    description: 'A broad-shouldered woman who runs the Thornwick inn with brisk efficiency. Her booming laugh can be heard from the street, and her cooking is legendary among travelling merchants.',
    npc_type: 'innkeeper',
    location_hint: 'inn_entrance',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Welcome to the Weary Boot! Best beds in town, hot meals morning and night. Need a room, a meal, or just a drink?',
          choices: [
            { id: 'room', text: 'I would like a room for the night.', nextNodeId: 'room_offer' },
            { id: 'food', text: 'What food do you have?', nextNodeId: 'food_menu' },
            { id: 'rumours', text: 'Heard any interesting news lately?', nextNodeId: 'rumours' },
            { id: 'farewell', text: 'Just passing through.', nextNodeId: null }
          ],
          isEnd: false
        },
        room_offer: {
          text: 'A clean room, a warm fire, and a full breakfast — five silver a night. Best deal in the region. Shall I put your name in the book?',
          choices: [
            { id: 'accept', text: 'That sounds perfect.', nextNodeId: null },
            { id: 'decline', text: 'Maybe later.', nextNodeId: 'greeting' }
          ],
          isEnd: true
        },
        food_menu: {
          text: 'Today I have hearty stew, fresh bread, and a fine roast for the evening. I also have a small selection of provisions for the road. Take your pick.',
          choices: [
            { id: 'shop', text: 'I will take some provisions.', nextNodeId: null },
            { id: 'back', text: 'Just looking, thanks.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        rumours: {
          text: 'A merchant came through three days ago claiming he saw lights moving in the old ruins east of the forest. And a ranger stopped in last night saying the wolf packs have been unusually bold this season. Take that how you will.',
          choices: [
            { id: 'thanks', text: 'Interesting. Thank you.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        }
      }
    },
    shop_inventory: {
      items: [
        { name: 'Bread', quantity: 20, price_copper: 7 },
        { name: 'Small Health Potion', quantity: 5, price_copper: 40 }
      ]
    }
  },

  // --- Trainers / Service NPCs (3) ---
  {
    name: 'Sergeant Burr',
    description: 'A compact, scarred veteran with a shaved head and a permanent squint. He runs morning drills for the town militia and takes the training of new recruits with deadly seriousness.',
    npc_type: 'trainer',
    location_hint: 'training_yard',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'You there. You want to learn to fight, or are you just here to watch? I teach swordsmanship, axe work, and how to take a hit without crying about it.',
          choices: [
            { id: 'train', text: 'I want to improve my combat skills.', nextNodeId: 'training_offer' },
            { id: 'ask_advice', text: 'Any advice for a new adventurer?', nextNodeId: 'advice' },
            { id: 'farewell', text: 'Not today.', nextNodeId: null }
          ],
          isEnd: false
        },
        training_offer: {
          text: 'Good. Training costs coin and effort in equal measure. Come back when you have both, and I will make you harder to kill.',
          choices: [
            { id: 'back', text: 'Understood. I will return.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        advice: {
          text: 'Keep your shield up and your mouth shut in a fight. Never turn your back on an enemy who is still breathing. And always check your gear before you leave town — dull blades and broken straps get people killed.',
          choices: [
            { id: 'thanks', text: 'Good to know.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        }
      }
    },
    shop_inventory: null
  },
  {
    name: 'Librarian Orin',
    description: 'An elderly gnome nearly buried beneath towering stacks of manuscripts and scrolls. His magnifying spectacles make his eyes appear enormous, and he has ink stains that have been there so long they are practically a birthmark.',
    npc_type: 'trainer',
    location_hint: 'library',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Ah! A visitor. How delightful. Most people ignore the library entirely. Are you here to learn, to research, or simply to escape the noise of the marketplace?',
          choices: [
            { id: 'learn_magic', text: 'I want to learn about magic.', nextNodeId: 'magic_training' },
            { id: 'ask_lore', text: 'Tell me about the history of this region.', nextNodeId: 'regional_lore' },
            { id: 'farewell', text: 'Just browsing.', nextNodeId: null }
          ],
          isEnd: false
        },
        magic_training: {
          text: 'Excellent choice. Magic is not power — it is understanding. I can teach you arcane theory, the basics of mana manipulation, and how to read magical script. Study diligently and the mysteries will reveal themselves in time.',
          choices: [
            { id: 'back', text: 'I am ready to begin.', nextNodeId: null }
          ],
          isEnd: true
        },
        regional_lore: {
          text: 'This land was once ruled by the Thornwood Kingdom, until the Great Sundering three centuries ago split the old empire into dozens of smaller settlements. The ruins you may have heard about are remnants of that age — fascinating but dangerous. I have several manuscripts on the subject if you are interested.',
          choices: [
            { id: 'thanks', text: 'Very interesting. Thank you.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        }
      }
    },
    shop_inventory: null
  },
  {
    name: 'Stable Master Colt',
    description: 'A lean, sun-darkened man who smells perpetually of horses and hay. He is more at ease with animals than people, but he is scrupulously honest and his stables are the cleanest in the region.',
    npc_type: 'neutral',
    location_hint: 'stables',
    is_hostile: false,
    dialogue: {
      rootNodeId: 'greeting',
      nodes: {
        greeting: {
          text: 'Evening. If you need a horse stabled, feed for your mount, or advice on the roads, you have come to the right place. I know every trail within fifty miles.',
          choices: [
            { id: 'ask_roads', text: 'What can you tell me about the roads?', nextNodeId: 'road_info' },
            { id: 'stable_horse', text: 'I need to stable my horse.', nextNodeId: 'stabling' },
            { id: 'farewell', text: 'Nothing today, thank you.', nextNodeId: null }
          ],
          isEnd: false
        },
        road_info: {
          text: 'The south road is safe enough in daylight. The east road through the forest — stay on the marked path and you will be fine, but do not wander off it after dark. The mountain pass to the north is clear this time of year, but weather can change fast up there.',
          choices: [
            { id: 'thanks', text: 'Good to know.', nextNodeId: 'greeting' }
          ],
          isEnd: false
        },
        stabling: {
          text: 'Two copper a night, feed included. I will take good care of the animal. You have my word on that.',
          choices: [
            { id: 'accept', text: 'Here you are.', nextNodeId: null },
            { id: 'decline', text: 'Maybe later.', nextNodeId: 'greeting' }
          ],
          isEnd: true
        }
      }
    },
    shop_inventory: null
  }
];

const VALID_NPC_TYPES = ['quest_giver', 'merchant', 'innkeeper', 'trainer', 'neutral'];

/**
 * Get an NPC by name.
 * @param {string} name - NPC name (case-insensitive)
 * @returns {Object|null}
 */
function getNpcByName(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  return NPCS.find(n => n.name.toLowerCase() === normalized) || null;
}

/**
 * Get all NPCs of a given type.
 * @param {string} type - NPC type string
 * @returns {Array}
 */
function getNpcsByType(type) {
  if (!type || typeof type !== 'string') return [];
  return NPCS.filter(n => n.npc_type === type.toLowerCase());
}

/**
 * Seed the npcs table.
 * Inserts all starter NPCs; updates existing rows on name conflict.
 *
 * @param {Object} db - Database connection with query(sql, params) method
 * @param {Object} [locationIdMap] - Map of location_hint -> numeric location_id
 *   e.g. { town_square: 1, guard_post: 2, ... }
 *   If a hint is not found in the map, location_id defaults to 1.
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedNpcs(db, locationIdMap = {}) {
  let inserted = 0;
  let updated = 0;

  for (const npc of NPCS) {
    const locationId = locationIdMap[npc.location_hint] || 1;

    const result = await db.query(
      `INSERT INTO npcs (location_id, name, description, dialogue_json, shop_inventory_json, is_hostile)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         location_id         = VALUES(location_id),
         description         = VALUES(description),
         dialogue_json       = VALUES(dialogue_json),
         shop_inventory_json = VALUES(shop_inventory_json),
         is_hostile          = VALUES(is_hostile)`,
      [
        locationId,
        npc.name,
        npc.description,
        JSON.stringify(npc.dialogue),
        npc.shop_inventory ? JSON.stringify(npc.shop_inventory) : null,
        npc.is_hostile ? 1 : 0
      ]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return { total: NPCS.length, inserted, updated };
}

module.exports = {
  NPCS,
  VALID_NPC_TYPES,
  getNpcByName,
  getNpcsByType,
  seedNpcs
};
