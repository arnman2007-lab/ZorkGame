/**
 * Skill Point Service
 * Game-side SP engine — manages earning, spending, and learning skills.
 *
 * SP economy rules:
 *   - Levels 1–9: 0 SP on level-up
 *   - Level 10+: 2 SP per level-up
 *   - Quests: 1–2 SP via sp_reward column
 *   - Mastery milestones: 1 SP when mastery level % milestone === 0
 */

const db = require('../database');
const characterStatService = require('./characterStatService');

/**
 * Get or create a character's SP wallet.
 * @param {number} characterId
 * @returns {Promise<{sp_total_earned: number, sp_spent: number, sp_available: number}>}
 */
async function getWallet(characterId) {
  let row = await db.queryOne(
    'SELECT sp_total_earned, sp_spent FROM character_skill_points WHERE character_id = ?',
    [characterId]
  );

  if (!row) {
    await db.query(
      'INSERT IGNORE INTO character_skill_points (character_id, sp_total_earned, sp_spent) VALUES (?, 0, 0)',
      [characterId]
    );
    row = { sp_total_earned: 0, sp_spent: 0 };
  }

  return {
    sp_total_earned: row.sp_total_earned,
    sp_spent: row.sp_spent,
    sp_available: row.sp_total_earned - row.sp_spent
  };
}

/**
 * Award SP to a character.
 * @param {number} characterId
 * @param {number} amount - Must be > 0
 * @param {string} reason - Human-readable reason for logging
 * @returns {Promise<{sp_total_earned: number, sp_spent: number, sp_available: number}>}
 */
async function awardSP(characterId, amount, reason) {
  if (!amount || amount <= 0) {
    throw new Error(`Invalid SP award amount: ${amount}`);
  }

  // Ensure wallet exists
  await db.query(
    'INSERT IGNORE INTO character_skill_points (character_id, sp_total_earned, sp_spent) VALUES (?, 0, 0)',
    [characterId]
  );

  await db.query(
    'UPDATE character_skill_points SET sp_total_earned = sp_total_earned + ? WHERE character_id = ?',
    [amount, characterId]
  );

  return getWallet(characterId);
}

/**
 * Deduct SP from a character's available pool.
 * @param {number} characterId
 * @param {number} amount
 * @returns {Promise<{success: boolean, wallet?: Object, error?: string}>}
 */
async function spendSP(characterId, amount) {
  const wallet = await getWallet(characterId);

  if (wallet.sp_available < amount) {
    return {
      success: false,
      wallet,
      error: `Not enough SP. Have ${wallet.sp_available}, need ${amount}.`
    };
  }

  await db.query(
    'UPDATE character_skill_points SET sp_spent = sp_spent + ? WHERE character_id = ?',
    [amount, characterId]
  );

  const updated = await getWallet(characterId);
  return { success: true, wallet: updated };
}

/**
 * Called when a character gains a level.
 * Awards 2 SP for level 10 and above.
 * @param {number} characterId
 * @param {number} newLevel
 * @returns {Promise<{awarded: number, wallet: Object}>}
 */
async function onLevelUp(characterId, newLevel) {
  const spToAward = newLevel >= 10 ? 2 : 0;

  if (spToAward > 0) {
    const wallet = await awardSP(characterId, spToAward, `Level up to ${newLevel}`);
    return { awarded: spToAward, wallet };
  }

  const wallet = await getWallet(characterId);
  return { awarded: 0, wallet };
}

/**
 * Called when a character's mastery skill levels up.
 * Checks if the skill has a mastery_sp_milestone and awards 1 SP if the milestone is hit.
 * @param {number} characterId
 * @param {string} skillName - Name of the mastery skill (matches skill_catalog.name)
 * @param {number} newMasteryLevel
 * @returns {Promise<{awarded: number, wallet: Object}>}
 */
async function onMasteryLevelUp(characterId, skillName, newMasteryLevel) {
  const catalogEntry = await db.queryOne(
    'SELECT mastery_sp_milestone FROM skill_catalog WHERE name = ?',
    [skillName]
  );

  if (!catalogEntry || !catalogEntry.mastery_sp_milestone) {
    const wallet = await getWallet(characterId);
    return { awarded: 0, wallet };
  }

  const milestone = catalogEntry.mastery_sp_milestone;
  if (newMasteryLevel > 0 && newMasteryLevel % milestone === 0) {
    const wallet = await awardSP(characterId, 1, `Mastery milestone: ${skillName} level ${newMasteryLevel}`);
    return { awarded: 1, wallet };
  }

  const wallet = await getWallet(characterId);
  return { awarded: 0, wallet };
}

/**
 * Learn a skill from the catalog.
 * Validates: skill exists, character meets required_level, prerequisite is learned, can afford sp_cost.
 * Deducts SP and inserts a row into the skills table.
 * @param {number} characterId
 * @param {number} skillCatalogId
 * @returns {Promise<{success: boolean, error?: string, skill?: Object}>}
 */
async function learnSkill(characterId, skillCatalogId) {
  // Load catalog entry
  const catalogEntry = await db.queryOne(
    'SELECT * FROM skill_catalog WHERE id = ?',
    [skillCatalogId]
  );
  if (!catalogEntry) {
    return { success: false, error: 'Skill not found in catalog.' };
  }

  // Check character exists and get level
  const character = await db.queryOne(
    'SELECT id, level FROM characters WHERE id = ?',
    [characterId]
  );
  if (!character) {
    return { success: false, error: 'Character not found.' };
  }

  // Check required level gate
  if (character.level < catalogEntry.required_level) {
    return {
      success: false,
      error: `Requires level ${catalogEntry.required_level}. You are level ${character.level}.`
    };
  }

  // Check prerequisite skill is already learned
  if (catalogEntry.prerequisite_skill_id) {
    const prereq = await db.queryOne(
      'SELECT id FROM skill_catalog WHERE id = ?',
      [catalogEntry.prerequisite_skill_id]
    );
    if (prereq) {
      const hasPrereq = await db.queryOne(
        'SELECT id FROM skills WHERE character_id = ? AND skill_name = ?',
        [characterId, prereq.name]
      );
      if (!hasPrereq) {
        const prereqRow = await db.queryOne(
          'SELECT name FROM skill_catalog WHERE id = ?',
          [catalogEntry.prerequisite_skill_id]
        );
        return {
          success: false,
          error: `Prerequisite required: ${prereqRow ? prereqRow.name : 'unknown skill'}.`
        };
      }
    }
  }

  // Check not already learned
  const alreadyLearned = await db.queryOne(
    'SELECT id FROM skills WHERE character_id = ? AND skill_name = ?',
    [characterId, catalogEntry.name]
  );
  if (alreadyLearned) {
    return { success: false, error: 'Skill already learned.' };
  }

  // Check SP
  const wallet = await getWallet(characterId);
  if (wallet.sp_available < catalogEntry.sp_cost) {
    return {
      success: false,
      error: `Not enough SP. Need ${catalogEntry.sp_cost}, have ${wallet.sp_available}.`
    };
  }

  // Deduct SP
  const spResult = await spendSP(characterId, catalogEntry.sp_cost);
  if (!spResult.success) {
    return { success: false, error: spResult.error };
  }

  // Insert into skills table (character's learned skills)
  await db.query(
    'INSERT INTO skills (character_id, skill_name, skill_level, experience) VALUES (?, ?, 1, 0)',
    [characterId, catalogEntry.name]
  );

  // Apply any stat modifiers defined in the rank 1 effect
  try {
    const effects = typeof catalogEntry.effects_json === 'string'
      ? JSON.parse(catalogEntry.effects_json)
      : (catalogEntry.effects_json || []);
    const rank1 = Array.isArray(effects) ? effects.find(e => e.rank === 1) : null;
    if (rank1 && Array.isArray(rank1.stat_modifiers) && rank1.stat_modifiers.length > 0) {
      await characterStatService.applyStatModifiers(characterId, rank1.stat_modifiers);
    }
  } catch (_) {
    // Non-fatal: stat modifiers failed to apply, skill is still learned
  }

  const skillRow = await db.queryOne(
    'SELECT * FROM skills WHERE character_id = ? AND skill_name = ?',
    [characterId, catalogEntry.name]
  );

  return { success: true, skill: skillRow, wallet: spResult.wallet };
}

/**
 * Get all skills a character has learned, joined with catalog info.
 * @param {number} characterId
 * @returns {Promise<Object[]>}
 */
async function getCharacterSkillTree(characterId) {
  const rows = await db.query(
    `SELECT
       s.id AS character_skill_id,
       s.skill_name,
       s.skill_level AS learned_rank,
       s.experience,
       sc.id AS catalog_id,
       sc.description,
       sc.class_name,
       sc.branch,
       sc.tier,
       sc.prerequisite_skill_id,
       sc.max_rank,
       sc.sp_cost,
       sc.required_level,
       sc.effects_json
     FROM skills s
     LEFT JOIN skill_catalog sc ON sc.name = s.skill_name
     WHERE s.character_id = ?
     ORDER BY sc.class_name ASC, sc.branch ASC, sc.tier ASC`,
    [characterId]
  );

  return rows.map(row => {
    let effects = null;
    try {
      effects = typeof row.effects_json === 'string'
        ? JSON.parse(row.effects_json)
        : (row.effects_json || null);
    } catch (_) {}
    return {
      character_skill_id: row.character_skill_id,
      skill_name: row.skill_name,
      learned_rank: row.learned_rank,
      experience: row.experience,
      catalog: {
        id: row.catalog_id,
        description: row.description,
        class_name: row.class_name,
        branch: row.branch,
        tier: row.tier,
        prerequisite_skill_id: row.prerequisite_skill_id,
        max_rank: row.max_rank,
        sp_cost: row.sp_cost,
        required_level: row.required_level,
        effects
      }
    };
  });
}

module.exports = {
  getWallet,
  awardSP,
  spendSP,
  onLevelUp,
  onMasteryLevelUp,
  learnSkill,
  getCharacterSkillTree
};
