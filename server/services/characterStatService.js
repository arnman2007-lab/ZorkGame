/**
 * Character Stat Service
 * Computes a character's effective stat bonuses from learned skills and
 * provides vendor price modifiers driven by Charisma.
 *
 * Stat bonuses from skills are stored in character_skill_points.skill_stat_bonuses_json
 * as a flat object: { "charisma": 3, "strength": 2, ... }
 *
 * Vendor price formula (Charisma only for now):
 *   Each +1 charisma from skills = 5% buy discount / sell bonus
 *   Cap: 30% (6 charisma points)
 *
 * To tune the formula, change CHARISMA_PERCENT_PER_POINT and MAX_DISCOUNT_PERCENT below.
 */

const db = require('../database');

// ── Config ────────────────────────────────────────────────────────────────────

const CHARISMA_PERCENT_PER_POINT = 5;   // % discount/bonus per charisma point from skills
const MAX_DISCOUNT_PERCENT        = 30;  // cap so charisma can't exceed this discount

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Parse skill_stat_bonuses_json safely.
 * @param {string|Object|null} raw
 * @returns {Object} e.g. { charisma: 3, strength: 1 }
 */
function parseBonuses(raw) {
  if (!raw) return {};
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (_) {
    return {};
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Get all stat bonuses a character has earned from skills.
 * @param {number} characterId
 * @returns {Promise<Object>} e.g. { charisma: 3, strength: 2 }
 */
async function getSkillStatBonuses(characterId) {
  const row = await db.queryOne(
    'SELECT skill_stat_bonuses_json FROM character_skill_points WHERE character_id = ?',
    [characterId]
  );
  if (!row) return {};
  return parseBonuses(row.skill_stat_bonuses_json);
}

/**
 * Apply a set of stat modifiers to a character's skill bonus totals.
 * Called by skillPointService when a skill is learned.
 * @param {number} characterId
 * @param {Array<{stat: string, value: number}>} statModifiers
 */
async function applyStatModifiers(characterId, statModifiers) {
  if (!statModifiers || statModifiers.length === 0) return;

  // Ensure the wallet row exists
  await db.query(
    'INSERT IGNORE INTO character_skill_points (character_id, sp_total_earned, sp_spent) VALUES (?, 0, 0)',
    [characterId]
  );

  const current = await getSkillStatBonuses(characterId);

  for (const mod of statModifiers) {
    if (!mod.stat || typeof mod.value !== 'number') continue;
    current[mod.stat] = (current[mod.stat] || 0) + mod.value;
  }

  await db.query(
    'UPDATE character_skill_points SET skill_stat_bonuses_json = ? WHERE character_id = ?',
    [JSON.stringify(current), characterId]
  );
}

/**
 * Get vendor price multipliers for a character based on their Charisma skill bonuses.
 *
 * Usage in buy/sell logic:
 *   const { buyMultiplier, sellMultiplier } = await getVendorPriceMultipliers(characterId);
 *   const finalPrice = Math.ceil(basePrice * buyMultiplier);
 *
 * @param {number} characterId
 * @returns {Promise<{buyMultiplier: number, sellMultiplier: number, charismaBonus: number, discountPercent: number}>}
 */
async function getVendorPriceMultipliers(characterId) {
  const bonuses = await getSkillStatBonuses(characterId);
  const charismaBonus = bonuses.charisma || 0;

  const rawPercent    = charismaBonus * CHARISMA_PERCENT_PER_POINT;
  const discountPercent = Math.min(rawPercent, MAX_DISCOUNT_PERCENT);

  const buyMultiplier  = parseFloat(((100 - discountPercent) / 100).toFixed(4));
  const sellMultiplier = parseFloat(((100 + discountPercent) / 100).toFixed(4));

  return { buyMultiplier, sellMultiplier, charismaBonus, discountPercent };
}

module.exports = {
  getSkillStatBonuses,
  applyStatModifiers,
  getVendorPriceMultipliers
};
