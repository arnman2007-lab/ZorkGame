'use strict';

/**
 * Mob Damage Service
 * Simple, self-contained damage calculations for player vs mob combat.
 * Distinct from damageCalculationService (NPC combat) to keep mob combat
 * lightweight and not dependent on the full NPC combat service stack.
 */

const db = require('../database');

function _rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Fetch player's combat stats including equipped weapon/armor bonuses.
 * Returns null if character not found.
 */
async function getPlayerCombatStats(characterId) {
  const char = await db.queryOne(
    `SELECT id, name, level, health, max_health, mana, max_mana,
            strength, agility, intelligence, wisdom, constitution, charisma
     FROM characters WHERE id = ?`,
    [characterId]
  );
  if (!char) return null;

  const equipped = await db.query(
    `SELECT i.stats_json, inv.equipment_slot, i.type
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipped = 1`,
    [characterId]
  );

  let weaponDamageMin = 1, weaponDamageMax = 3, armorDefense = 0;
  for (const item of (equipped || [])) {
    let stats = null;
    try {
      stats = item.stats_json
        ? (typeof item.stats_json === 'string' ? JSON.parse(item.stats_json) : item.stats_json)
        : null;
    } catch (e) { /* ignore */ }
    if (!stats) continue;

    const slot = item.equipment_slot || '';
    if (item.type === 'weapon' || slot === 'main_hand') {
      if (stats.damage_min != null) weaponDamageMin = stats.damage_min;
      if (stats.damage_max != null) weaponDamageMax = stats.damage_max;
    }
    if (['chest', 'head', 'legs', 'hands', 'feet', 'off_hand', 'back', 'waist'].includes(slot)
        || item.type === 'armor') {
      armorDefense += (stats.defense || stats.armor || 0);
    }
  }

  return {
    characterId,
    name: char.name,
    level: char.level || 1,
    currentHealth: char.health || 100,
    maxHealth: char.max_health || 100,
    currentMana: char.mana || 50,
    maxMana: char.max_mana || 50,
    str: char.strength     || 10,
    agi: char.agility      || 10,
    int: char.intelligence || 10,
    wis: char.wisdom       || 10,
    vit: char.constitution || 10,
    lck: char.charisma     || 10,  // displayed as "Luck" in UI; stored as charisma in DB
    weaponDamageMin,
    weaponDamageMax,
    armorDefense
  };
}

/**
 * Player attacks mob.
 * Returns { damage, isCrit, isMiss, message }
 */
function calcPlayerAttack(player, mob) {
  const str = player.str || 10;
  const agi = player.agi || 10;
  const int = player.int || 10;
  const lck = player.lck || 10;
  const mobLevel = mob.level || 1;
  const playerLevel = player.level || 1;

  // Hit chance: 75% base + AGI adjustment, clamped 20-95%
  const hitChance = Math.min(0.95, Math.max(0.20,
    0.75 + (agi - 10) * 0.01 - (mobLevel - playerLevel) * 0.02
  ));
  if (Math.random() > hitChance) {
    return { damage: 0, isCrit: false, isMiss: true, message: `You swing at ${mob.name} but miss!` };
  }

  // Base damage: weapon range + STR bonus
  const strBonus = Math.floor((str - 10) / 2);
  let dmg = _rand(player.weaponDamageMin, player.weaponDamageMax) + strBonus;
  dmg = Math.max(1, dmg);

  // Crit chance: 5% base + LCK bonus (+0.5% per LCK above 10, capped 40%)
  const critChance = Math.min(0.40, 0.05 + Math.max(0, (lck - 10) * 0.005));
  const isCrit = Math.random() < critChance;
  if (isCrit) {
    // Crit multiplier: 1.5x base + INT bonus (+1% per INT above 10, capped +25%)
    const intBonus = Math.min(0.25, Math.max(0, (int - 10) * 0.01));
    dmg = Math.floor(dmg * (1.5 + intBonus));
  }

  // Mob physical resistance (stats_json blunt = physical)
  const resistances = mob.resistances || {};
  const physResist = (resistances.blunt || 0) / 100;
  dmg = Math.max(1, Math.floor(dmg * (1 - physResist)));

  // Mob natural defense scales with level
  dmg = Math.max(1, dmg - Math.floor(mobLevel * 0.5));

  const critText = isCrit ? ' Critical Hit!' : '';
  return { damage: dmg, isCrit, isMiss: false, message: `You hit ${mob.name} for ${dmg} damage!${critText}` };
}

/**
 * Mob attacks player.
 * Returns { damage, isCrit, isMiss, message }
 */
function calcMobAttack(mob, player, defendActive) {
  const mobLevel = mob.level || 1;
  const playerAgi = player.agi || 10;
  const playerVit = player.vit || 10;
  const playerLevel = player.level || 1;

  // Mob hit chance, clamped 30-90%
  const hitChance = Math.min(0.90, Math.max(0.30,
    0.65 + (mobLevel - playerLevel) * 0.02 - (playerAgi - 10) * 0.01
  ));
  if (Math.random() > hitChance) {
    return { damage: 0, isCrit: false, isMiss: true, message: `${mob.name} attacks but misses you!` };
  }

  // Mob damage scales with level
  let dmg = _rand(mobLevel * 2, mobLevel * 4);

  // Player armor + VIT reduces damage; WIS adds additional flat reduction (+0.5 per WIS above 10)
  const playerWis = player.wis || 10;
  const wisReduction = Math.floor(Math.max(0, playerWis - 10) * 0.5);
  const armorReduction = (player.armorDefense || 0) + Math.floor((playerVit - 10) / 3) + wisReduction;
  dmg = Math.max(1, dmg - armorReduction);

  // Defensive stance: halve damage
  if (defendActive) dmg = Math.max(1, Math.floor(dmg * 0.5));

  // Mob crit
  const isCrit = Math.random() < 0.05;
  if (isCrit) dmg = Math.floor(dmg * 1.5);

  const critText = isCrit ? ' Critical Hit!' : '';
  const defendText = defendActive ? ' (You braced the blow!)' : '';
  return {
    damage: dmg, isCrit, isMiss: false,
    message: `${mob.name} hits you for ${dmg} damage!${critText}${defendText}`
  };
}

module.exports = { getPlayerCombatStats, calcPlayerAttack, calcMobAttack };
