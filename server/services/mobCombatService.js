'use strict';

/**
 * Mob Combat Service
 * Manages active player vs mob combats. Simple in-memory state.
 * Supports behavior rules: aggressive (auto-attack), defensive (fight back),
 * passive (fight back with high flee chance each mob turn).
 */

const db = require('../database');
const mobDamage = require('./mobDamageService');

// characterId -> combat object
const activeCombats = new Map();
// mobId -> characterId (prevent same mob in two fights at once)
const mobInCombat = new Map();

function isInCombat(characterId) {
  return activeCombats.has(characterId);
}

function getMobCombat(characterId) {
  return activeCombats.get(characterId) || null;
}

/**
 * Initiate combat between a player and a mob.
 * Verifies mob is at the player's location.
 * Returns { success, combat, error }
 */
async function initiateMobCombat(characterId, mobId, locationId) {
  if (isInCombat(characterId)) {
    return { success: false, error: 'You are already in combat.' };
  }
  if (mobInCombat.has(Number(mobId))) {
    return { success: false, error: 'That creature is already in combat.' };
  }

  const [mob, playerStats] = await Promise.all([
    db.queryOne(
      `SELECT id, COALESCE(display_name, name) AS name, level, max_health, behavior, stats_json, loot_json,
              current_location_id, home_location_id,
              COALESCE(respawn_delay_ms, 0) AS respawn_delay_ms
       FROM mobs WHERE id = ?`,
      [Number(mobId)]
    ),
    mobDamage.getPlayerCombatStats(characterId)
  ]);

  if (!mob) return { success: false, error: 'That creature is not here.' };
  if (!playerStats) return { success: false, error: 'Character not found.' };
  if (playerStats.currentHealth <= 0) return { success: false, error: 'You cannot fight while dead.' };

  // Verify mob is at same location as player
  if (mob.current_location_id !== locationId) {
    return { success: false, error: 'That creature is not in your location.' };
  }

  let resistances = {};
  try {
    const raw = mob.stats_json;
    resistances = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) || {} : {};
  } catch (e) { /* ignore */ }

  let loot = null;
  try {
    const raw = mob.loot_json;
    loot = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
  } catch (e) { /* ignore */ }

  const combat = {
    id: `mob_${Date.now()}_${characterId}`,
    characterId,
    mobId: mob.id,
    mobName: mob.name,
    mobLevel: mob.level || 1,
    mobBehavior: mob.behavior || 'aggressive',
    mobHp: mob.max_health || 50,
    mobMaxHp: mob.max_health || 50,
    playerHp: playerStats.currentHealth,
    playerMaxHp: playerStats.maxHealth,
    playerStats,           // full stats snapshot for damage calc
    mobResistances: resistances,
    loot,
    respawnDelayMs: mob.respawn_delay_ms || 0,
    homeLocationId: mob.home_location_id || null,
    isPlayerTurn: true,
    defendActive: false,
    locationId,
    startedAt: Date.now()
  };

  activeCombats.set(characterId, combat);
  mobInCombat.set(mob.id, characterId);

  return { success: true, combat };
}

/**
 * Player attacks.
 * Returns { combat, result, combatEnded, endReason, error }
 */
async function processAttack(characterId) {
  const combat = activeCombats.get(characterId);
  if (!combat) return { error: 'You are not in combat.' };
  if (!combat.isPlayerTurn) return { error: 'It is not your turn yet.' };

  const result = mobDamage.calcPlayerAttack(combat.playerStats, {
    name: combat.mobName,
    level: combat.mobLevel,
    resistances: combat.mobResistances
  });

  combat.mobHp = Math.max(0, combat.mobHp - result.damage);
  combat.defendActive = false;
  combat.isPlayerTurn = false;

  const mobDied = combat.mobHp <= 0;
  return { combat, result, combatEnded: mobDied, endReason: mobDied ? 'player_victory' : null };
}

/**
 * Player defends — reduces damage from next mob attack.
 * Returns { combat, result, error }
 */
function processDefend(characterId) {
  const combat = activeCombats.get(characterId);
  if (!combat) return { error: 'You are not in combat.' };
  if (!combat.isPlayerTurn) return { error: 'It is not your turn yet.' };

  combat.defendActive = true;
  combat.isPlayerTurn = false;
  return {
    combat,
    result: { damage: 0, isMiss: false, isCrit: false, message: 'You take a defensive stance, bracing for the next attack.' }
  };
}

/**
 * Player attempts to flee.
 * Passive mobs: 85% flee chance. Others: 50%.
 * Returns { combat, success, message, combatEnded, endReason, error }
 */
function processFlee(characterId) {
  const combat = activeCombats.get(characterId);
  if (!combat) return { error: 'You are not in combat.' };
  if (!combat.isPlayerTurn) return { error: 'It is not your turn yet.' };

  const fleeChance = combat.mobBehavior === 'passive' ? 0.85 : 0.50;
  const fled = Math.random() < fleeChance;

  if (fled) {
    return { combat, success: true, message: 'You manage to escape!', combatEnded: true, endReason: 'player_fled' };
  } else {
    combat.isPlayerTurn = false; // mob gets to counter-attack
    return { combat, success: false, message: 'You fail to escape!', combatEnded: false };
  }
}

/**
 * Mob takes its turn attacking the player.
 * Passive mobs: 40% chance to flee instead of attacking.
 * Returns { combat, result, combatEnded, endReason, error }
 */
function processMobTurn(characterId) {
  const combat = activeCombats.get(characterId);
  if (!combat) return { error: 'Not in combat.' };

  // Passive mob: may flee
  if (combat.mobBehavior === 'passive' && Math.random() < 0.40) {
    return {
      combat,
      result: { damage: 0, isMiss: false, isCrit: false, message: `${combat.mobName} backs away from the fight!` },
      combatEnded: true,
      endReason: 'mob_fled'
    };
  }

  const result = mobDamage.calcMobAttack(
    { name: combat.mobName, level: combat.mobLevel },
    combat.playerStats,
    combat.defendActive
  );

  combat.playerHp = Math.max(0, combat.playerHp - result.damage);
  combat.defendActive = false;
  combat.isPlayerTurn = true; // back to player

  const playerDied = combat.playerHp <= 0;

  // VIT passive regen: +1 HP per 5 VIT above 10, each round (not if dead)
  if (!playerDied) {
    const vit = combat.playerStats.vit || 10;
    const regen = Math.floor(Math.max(0, vit - 10) / 5);
    if (regen > 0) {
      combat.playerHp = Math.min(combat.playerMaxHp, combat.playerHp + regen);
      result.regenAmount = regen;
    }
  }

  combat.playerStats.currentHealth = combat.playerHp; // keep in sync for next round
  return { combat, result, combatEnded: playerDied, endReason: playerDied ? 'player_defeated' : null };
}

/**
 * Clean up a combat instance.
 * Call after combat ends for any reason.
 */
function endCombat(characterId) {
  const combat = activeCombats.get(characterId);
  if (combat) {
    mobInCombat.delete(combat.mobId);
    activeCombats.delete(characterId);
  }
  return combat;
}

/**
 * Save updated player HP to DB (called when combat ends).
 */
async function savePlayerHealth(characterId, newHp) {
  // LEAST caps health at max_health so we never store health > max_health
  await db.query(
    'UPDATE characters SET health = LEAST(GREATEST(?, 1), max_health) WHERE id = ?',
    [newHp, characterId]
  );
}

/**
 * Award XP to player on mob kill and return amount gained.
 * Uses loot_json.xp if available, else level-based formula.
 */
/**
 * XP required to level from `level` to `level + 1`.
 * Formula: floor(100 * level^1.8) — reasonable MUD-style curve.
 */
function expToNextLevel(level) {
  return Math.floor(100 * Math.pow(level, 1.8));
}

async function awardMobXp(characterId, combat) {
  const mobLevel = combat.mobLevel || 1;
  const baseXp = combat.loot && combat.loot.xp
    ? combat.loot.xp
    : mobLevel * 25 + Math.floor(combat.mobMaxHp / 10);

  // Level difference modifier
  const char = await db.queryOne(
    'SELECT level, exp, max_health, max_mana FROM characters WHERE id = ?',
    [characterId]
  );
  if (!char) return { xpGained: 0, newExp: 0, expToNext: 100, levelUps: [] };

  const diff = mobLevel - (char.level || 1);
  let modifier = 1.0;
  if (diff > 0) modifier = Math.min(2.0, 1.0 + diff * 0.1);
  else if (diff < 0) modifier = Math.max(0.1, 1.0 + diff * 0.05);

  // LCK (charisma) bonus: +0.5% XP per point above 10
  const lck = (combat.playerStats && combat.playerStats.lck) || 10;
  const lckBonus = 1.0 + Math.max(0, (lck - 10) * 0.005);

  const xpGained = Math.max(1, Math.floor(baseXp * modifier * lckBonus));
  let currentExp = (char.exp || 0) + xpGained;
  let currentLevel = char.level || 1;
  const levelUps = [];

  // Process level-up loop (handles multi-level gains)
  while (currentExp >= expToNextLevel(currentLevel)) {
    const needed = expToNextLevel(currentLevel);
    currentExp -= needed;
    currentLevel += 1;

    const STAT_POINTS_PER_LEVEL = 3;
    const SKILL_POINTS_PER_LEVEL = 1;

    // Update characters row: new level, rolled-over exp, +stat_points, restore HP/MP
    await db.query(
      `UPDATE characters
       SET level = ?, exp = ?, stat_points = stat_points + ?,
           health = max_health, mana = max_mana
       WHERE id = ?`,
      [currentLevel, currentExp, STAT_POINTS_PER_LEVEL, characterId]
    );

    // Upsert skill points wallet
    await db.query(
      `INSERT INTO character_skill_points (character_id, sp_total_earned, sp_spent)
       VALUES (?, ?, 0)
       ON DUPLICATE KEY UPDATE sp_total_earned = sp_total_earned + ?`,
      [characterId, SKILL_POINTS_PER_LEVEL, SKILL_POINTS_PER_LEVEL]
    );

    levelUps.push({
      newLevel: currentLevel,
      statPointsGained: STAT_POINTS_PER_LEVEL,
      skillPointsGained: SKILL_POINTS_PER_LEVEL,
    });
  }

  // If no level-up occurred, just save XP
  if (levelUps.length === 0) {
    await db.query('UPDATE characters SET exp = ? WHERE id = ?', [currentExp, characterId]);
  }

  const freshChar = await db.queryOne(
    'SELECT level, exp, health, max_health, mana, max_mana, stat_points FROM characters WHERE id = ?',
    [characterId]
  );

  return {
    xpGained,
    newExp:     freshChar ? freshChar.exp       : currentExp,
    expToNext:  expToNextLevel(freshChar ? freshChar.level : currentLevel),
    newLevel:   freshChar ? freshChar.level     : currentLevel,
    newHp:      freshChar ? freshChar.health    : null,
    newMaxHp:   freshChar ? freshChar.max_health : null,
    newMana:    freshChar ? freshChar.mana       : null,
    newMaxMana: freshChar ? freshChar.max_mana   : null,
    statPoints: freshChar ? freshChar.stat_points : null,
    levelUps,
  };
}

/**
 * Return aggressive mob IDs at a given location (for auto-attack on room enter).
 */
async function getAggressiveMobsAtLocation(locationId) {
  const rows = await db.query(
    `SELECT id, name FROM mobs WHERE current_location_id = ? AND behavior = 'aggressive'`,
    [locationId]
  );
  return rows || [];
}

function isMobInCombat(mobId) {
  return mobInCombat.has(Number(mobId));
}

module.exports = {
  isInCombat,
  isMobInCombat,
  getMobCombat,
  initiateMobCombat,
  processAttack,
  processDefend,
  processFlee,
  processMobTurn,
  endCombat,
  savePlayerHealth,
  awardMobXp,
  expToNextLevel,
  getAggressiveMobsAtLocation
};
