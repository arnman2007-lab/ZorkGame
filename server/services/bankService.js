'use strict';
/**
 * bankService.js
 * DB-backed bank with separate denomination storage (gold / silver / copper).
 *
 * Characters table columns:
 *   currency_gold, currency_silver, currency_copper       — carry wallet
 *   bank_currency_gold, bank_currency_silver, bank_currency_copper — vault
 *
 * Total copper value = gold * cps * spg + silver * cps + copper
 * Conversion actually moves value between denomination columns.
 */

const db = require('../database');

// ── Settings ──────────────────────────────────────────────────────────────────

let _settingsCache = null;

async function getSettings() {
  if (_settingsCache) return _settingsCache;
  let row = await db.queryOne('SELECT * FROM bank_settings WHERE id = 1');
  if (!row) {
    await db.query(
      `INSERT IGNORE INTO bank_settings (id, copper_per_silver, silver_per_gold, default_slots, upgrade_tiers_json)
       VALUES (1, 100, 100, 20, ?)`,
      [JSON.stringify([
        { label: 'Small Expansion',  cost_copper: 500,   slots_added: 5  },
        { label: 'Medium Expansion', cost_copper: 2000,  slots_added: 15 },
        { label: 'Large Expansion',  cost_copper: 10000, slots_added: 40 },
      ])]
    );
    row = await db.queryOne('SELECT * FROM bank_settings WHERE id = 1');
  }
  _settingsCache = _parseSettings(row);
  return _settingsCache;
}

function _parseSettings(row) {
  let tiers = [];
  try { tiers = JSON.parse(row.upgrade_tiers_json) || []; } catch { tiers = []; }
  return {
    copperPerSilver: row.copper_per_silver,
    silverPerGold:   row.silver_per_gold,
    defaultSlots:    row.default_slots,
    upgradeTiers:    tiers,
  };
}

function invalidateSettingsCache() { _settingsCache = null; }

async function saveSettings({ copper_per_silver, silver_per_gold, default_slots, upgrade_tiers_json }) {
  const fields = {}, vals = [];
  if (copper_per_silver != null) { fields.copper_per_silver = '?'; vals.push(parseInt(copper_per_silver) || 100); }
  if (silver_per_gold   != null) { fields.silver_per_gold   = '?'; vals.push(parseInt(silver_per_gold)   || 100); }
  if (default_slots     != null) { fields.default_slots     = '?'; vals.push(parseInt(default_slots)     || 20);  }
  if (upgrade_tiers_json != null) { fields.upgrade_tiers_json = '?'; vals.push(upgrade_tiers_json); }
  if (!vals.length) return;
  const setClause = Object.keys(fields).map(k => `${k} = ?`).join(', ');
  vals.push(1);
  await db.query(`UPDATE bank_settings SET ${setClause} WHERE id = 1`, vals);
  invalidateSettingsCache();
}

// ── Denomination helpers ───────────────────────────────────────────────────────

/** Total copper value of gold/silver/copper amounts */
function _total(gold, silver, copper, cps, spg) {
  return (gold || 0) * cps * spg + (silver || 0) * cps + (copper || 0);
}

/** Break a copper total into denomination object */
function _breakdown(totalCopper, cps, spg) {
  const cpg = cps * spg;
  return {
    gold:   Math.floor(totalCopper / cpg),
    silver: Math.floor((totalCopper % cpg) / cps),
    copper: totalCopper % cps,
  };
}

/** Deduct amountCopper from a denomination set (copper first, then silver, then gold).
 *  Returns new { gold, silver, copper } or null if insufficient funds. */
function _deductCopper(w, amountCopper, cps, spg) {
  const total = _total(w.gold, w.silver, w.copper, cps, spg);
  if (total < amountCopper) return null;
  return _breakdown(total - amountCopper, cps, spg);
}

/** Helper: column names for wallet vs vault */
function _cols(source) {
  const prefix = source === 'bank' ? 'bank_currency' : 'currency';
  return { gold: prefix + '_gold', silver: prefix + '_silver', copper: prefix + '_copper' };
}

/** Read wallet + vault denomination rows from a character row */
function _walletOf(char) {
  return { gold: char.currency_gold || 0, silver: char.currency_silver || 0, copper: char.currency_copper || 0 };
}
function _vaultOf(char) {
  return { gold: char.bank_currency_gold || 0, silver: char.bank_currency_silver || 0, copper: char.bank_currency_copper || 0 };
}

/** SELECT clause for all denomination columns */
const DENOM_SELECT = 'currency_gold, currency_silver, currency_copper, bank_currency_gold, bank_currency_silver, bank_currency_copper';

/** Build the full bank account payload */
function _buildAccount(char, items, settings) {
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const wallet = _walletOf(char);
  const vault  = _vaultOf(char);
  return {
    wallet,
    vault,
    carryCopperTotal: _total(wallet.gold, wallet.silver, wallet.copper, cps, spg),
    bankCopperTotal:  _total(vault.gold,  vault.silver,  vault.copper,  cps, spg),
    totalSlots: settings.defaultSlots + (char.bank_slots_bonus || 0),
    usedSlots:  items.length,
    items,
    settings: {
      copperPerSilver: cps,
      silverPerGold:   spg,
      defaultSlots:    settings.defaultSlots,
      upgradeTiers:    settings.upgradeTiers,
    },
  };
}

// ── Account overview ──────────────────────────────────────────────────────────

async function getBankAccount(charId) {
  const settings = await getSettings();
  const char = await db.queryOne(
    `SELECT ${DENOM_SELECT}, bank_slots_bonus FROM characters WHERE id = ?`,
    [charId]
  );
  if (!char) return null;

  const items = await db.query(
    `SELECT bi.id AS bank_item_id, bi.item_id, bi.quantity, bi.slot_position,
            i.name, i.icon, i.rarity, i.description, i.max_stack_size, i.image_filename
     FROM bank_items bi
     JOIN items i ON i.id = bi.item_id
     WHERE bi.character_id = ?
     ORDER BY bi.slot_position ASC`,
    [charId]
  );

  return _buildAccount(char, items.map(r => ({
    bankItemId:    r.bank_item_id,
    itemId:        r.item_id,
    quantity:      r.quantity,
    slotPosition:  r.slot_position,
    name:          r.name,
    icon:          r.icon          || null,
    rarity:        r.rarity        || 'common',
    description:   r.description   || '',
    maxStack:      r.max_stack_size || 1,
    imageFilename: r.image_filename || null,
  })), settings);
}

// ── Currency deposit / withdraw ───────────────────────────────────────────────

/** Deposit a specific denomination from wallet to vault */
async function depositCurrency(charId, denom, qty) {
  qty = Math.floor(Number(qty) || 0);
  if (qty <= 0) return { error: 'Amount must be greater than 0.' };
  if (!['gold', 'silver', 'copper'].includes(denom)) return { error: 'Invalid denomination.' };

  const settings = await getSettings();
  const char = await db.queryOne(`SELECT ${DENOM_SELECT} FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };

  const walletCol = 'currency_' + denom;
  const vaultCol  = 'bank_currency_' + denom;
  const have = char[walletCol] || 0;
  if (have < qty) return { error: `You only have ${have} ${denom} coins on you.` };

  await db.query(
    `UPDATE characters SET ${walletCol} = ${walletCol} - ?, ${vaultCol} = ${vaultCol} + ? WHERE id = ?`,
    [qty, qty, charId]
  );
  return _readUpdated(charId, settings);
}

/** Withdraw a specific denomination from vault to wallet */
async function withdrawCurrency(charId, denom, qty) {
  qty = Math.floor(Number(qty) || 0);
  if (qty <= 0) return { error: 'Amount must be greater than 0.' };
  if (!['gold', 'silver', 'copper'].includes(denom)) return { error: 'Invalid denomination.' };

  const settings = await getSettings();
  const char = await db.queryOne(`SELECT ${DENOM_SELECT} FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };

  const walletCol = 'currency_' + denom;
  const vaultCol  = 'bank_currency_' + denom;
  const have = char[vaultCol] || 0;
  if (have < qty) return { error: `Your vault only has ${have} ${denom} coins.` };

  await db.query(
    `UPDATE characters SET ${vaultCol} = ${vaultCol} - ?, ${walletCol} = ${walletCol} + ? WHERE id = ?`,
    [qty, qty, charId]
  );
  return _readUpdated(charId, settings);
}

/** Deposit entire wallet to vault */
async function depositAll(charId) {
  const settings = await getSettings();
  const char = await db.queryOne(`SELECT ${DENOM_SELECT} FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };
  const w = _walletOf(char);
  if (!w.gold && !w.silver && !w.copper) return { error: 'Your wallet is empty.' };

  await db.query(
    `UPDATE characters SET
       currency_gold = 0, currency_silver = 0, currency_copper = 0,
       bank_currency_gold   = bank_currency_gold   + ?,
       bank_currency_silver = bank_currency_silver + ?,
       bank_currency_copper = bank_currency_copper + ?
     WHERE id = ?`,
    [w.gold, w.silver, w.copper, charId]
  );
  return _readUpdated(charId, settings);
}

/** Withdraw entire vault to wallet */
async function withdrawAll(charId) {
  const settings = await getSettings();
  const char = await db.queryOne(`SELECT ${DENOM_SELECT} FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };
  const v = _vaultOf(char);
  if (!v.gold && !v.silver && !v.copper) return { error: 'Your vault is empty.' };

  await db.query(
    `UPDATE characters SET
       bank_currency_gold = 0, bank_currency_silver = 0, bank_currency_copper = 0,
       currency_gold   = currency_gold   + ?,
       currency_silver = currency_silver + ?,
       currency_copper = currency_copper + ?
     WHERE id = ?`,
    [v.gold, v.silver, v.copper, charId]
  );
  return _readUpdated(charId, settings);
}

// ── Denomination conversion ───────────────────────────────────────────────────

/**
 * Convert denomination within the wallet or vault.
 * source: 'wallet' | 'bank'
 * fromDenom: 'copper' | 'silver' | 'gold'
 * toDenom:   'copper' | 'silver' | 'gold'
 * amount: number of fromDenom units to convert
 *
 * Example: convert 1250 copper → silver
 *   - currency_copper -= 1250
 *   - currency_silver += 12  (12 silver = 1200 copper)
 *   - currency_copper += 50  (50 copper remainder)
 *   Net: wallet copper goes from 1250 to 50, silver goes from 0 to 12.
 */
async function convertCurrency(charId, { source = 'wallet', fromDenom, toDenom, amount } = {}) {
  amount = Math.floor(Number(amount) || 0);
  if (amount <= 0) return { error: 'Amount must be greater than 0.' };
  if (fromDenom === toDenom) return { error: 'From and To denominations must differ.' };
  const VALID = ['copper', 'silver', 'gold'];
  if (!VALID.includes(fromDenom) || !VALID.includes(toDenom)) return { error: 'Invalid denomination.' };

  const settings = await getSettings();
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const cpg = cps * spg;

  const char = await db.queryOne(`SELECT ${DENOM_SELECT} FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };

  const pool = source === 'bank' ? _vaultOf(char) : _walletOf(char);
  const fromCol = (source === 'bank' ? 'bank_currency_' : 'currency_') + fromDenom;

  // Check source has enough of fromDenom
  const have = char[fromCol] || 0;
  if (have < amount) {
    return { error: `You only have ${have} ${fromDenom} in your ${source === 'bank' ? 'vault' : 'wallet'}.` };
  }

  // Convert amount fromDenom → copper value
  const fromRate = fromDenom === 'gold' ? cpg : fromDenom === 'silver' ? cps : 1;
  const srcCopper = amount * fromRate;

  // Break srcCopper into toDenom output
  const toRate = toDenom === 'gold' ? cpg : toDenom === 'silver' ? cps : 1;
  const outUnits   = Math.floor(srcCopper / toRate);
  const remainCopper = srcCopper % toRate;
  // remainCopper expressed in toDenom's sub-denominations
  const remSilver = (toDenom === 'gold') ? Math.floor(remainCopper / cps) : 0;
  const remCopper = (toDenom === 'gold') ? (remainCopper % cps) : (toDenom === 'silver' ? remainCopper : 0);

  // Build SQL updates — deduct fromDenom, add toDenom + remainders
  const prefix = source === 'bank' ? 'bank_currency_' : 'currency_';
  const updates = [];
  const vals    = [];

  // Deduct from source denomination
  updates.push(`${prefix}${fromDenom} = ${prefix}${fromDenom} - ?`);
  vals.push(amount);

  // Add to target denomination
  if (outUnits > 0) {
    updates.push(`${prefix}${toDenom} = ${prefix}${toDenom} + ?`);
    vals.push(outUnits);
  }
  // Add remainder silver (when converting to gold)
  if (remSilver > 0) {
    updates.push(`${prefix}silver = ${prefix}silver + ?`);
    vals.push(remSilver);
  }
  // Add remainder copper (when converting to gold or silver)
  if (remCopper > 0) {
    updates.push(`${prefix}copper = ${prefix}copper + ?`);
    vals.push(remCopper);
  }

  vals.push(charId);
  await db.query(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`, vals);

  // Build result description
  let outDesc = outUnits + ' ' + toDenom;
  if (remSilver > 0) outDesc += ' + ' + remSilver + ' silver';
  if (remCopper > 0) outDesc += ' + ' + remCopper + ' copper';
  const message = `Exchanged ${amount} ${fromDenom} → ${outDesc}.`;

  return { success: true, ...(await _readUpdated(charId, settings)), message };
}

async function _readUpdated(charId, settings) {
  const char = await db.queryOne(`SELECT ${DENOM_SELECT} FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const w = _walletOf(char);
  const v = _vaultOf(char);
  return {
    success: true,
    wallet: w,
    vault:  v,
    carryCopperTotal: _total(w.gold, w.silver, w.copper, cps, spg),
    bankCopperTotal:  _total(v.gold, v.silver, v.copper, cps, spg),
  };
}

// ── Item deposit / withdraw ───────────────────────────────────────────────────

async function _nextFreeSlot(charId, totalSlots) {
  const occupied = await db.query('SELECT slot_position FROM bank_items WHERE character_id = ?', [charId]);
  const used = new Set(occupied.map(r => r.slot_position));
  for (let i = 0; i < totalSlots; i++) {
    if (!used.has(i)) return i;
  }
  return -1;
}

async function depositItem(charId, inventoryId, quantity) {
  const settings = await getSettings();
  const char = await db.queryOne('SELECT bank_slots_bonus FROM characters WHERE id = ?', [charId]);
  if (!char) return { error: 'Character not found.' };
  const totalSlots = settings.defaultSlots + (char.bank_slots_bonus || 0);

  const invRow = await db.queryOne(
    `SELECT inv.id, inv.item_id, inv.quantity, i.max_stack_size
     FROM inventory inv JOIN items i ON i.id = inv.item_id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, charId]
  );
  if (!invRow) return { error: 'Item not found in your inventory.' };

  quantity = Math.min(Math.floor(Number(quantity) || invRow.quantity), invRow.quantity);
  if (quantity <= 0) return { error: 'Invalid quantity.' };

  const maxStack = invRow.max_stack_size || 1;

  const existing = await db.queryOne(
    'SELECT id, quantity FROM bank_items WHERE character_id = ? AND item_id = ?',
    [charId, invRow.item_id]
  );

  if (existing) {
    // Respect max stack size — only add up to the limit
    const canAdd = maxStack - existing.quantity;
    if (canAdd <= 0) {
      // Bank stack is full — need a new slot
      const slot = await _nextFreeSlot(charId, totalSlots);
      if (slot === -1) return { error: 'Your bank is full. Purchase additional storage to deposit more items.' };
      await db.query(
        'INSERT INTO bank_items (character_id, item_id, quantity, slot_position) VALUES (?, ?, ?, ?)',
        [charId, invRow.item_id, Math.min(quantity, maxStack), slot]
      );
    } else {
      const addQty = Math.min(quantity, canAdd);
      await db.query('UPDATE bank_items SET quantity = quantity + ? WHERE id = ?', [addQty, existing.id]);
      quantity = addQty; // only deduct what was actually added
    }
  } else {
    const slot = await _nextFreeSlot(charId, totalSlots);
    if (slot === -1) return { error: 'Your bank is full. Purchase additional storage to deposit more items.' };
    const storeQty = Math.min(quantity, maxStack);
    await db.query(
      'INSERT INTO bank_items (character_id, item_id, quantity, slot_position) VALUES (?, ?, ?, ?)',
      [charId, invRow.item_id, storeQty, slot]
    );
    quantity = storeQty;
  }

  if (quantity >= invRow.quantity) {
    await db.query('DELETE FROM inventory WHERE id = ?', [invRow.id]);
  } else {
    await db.query('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [quantity, invRow.id]);
  }

  return { success: true };
}

async function withdrawItem(charId, bankItemId, quantity) {
  const bankRow = await db.queryOne(
    `SELECT bi.id, bi.item_id, bi.quantity, i.max_stack_size
     FROM bank_items bi JOIN items i ON i.id = bi.item_id
     WHERE bi.id = ? AND bi.character_id = ?`,
    [bankItemId, charId]
  );
  if (!bankRow) return { error: 'Item not found in your bank.' };

  quantity = Math.min(Math.floor(Number(quantity) || bankRow.quantity), bankRow.quantity);
  if (quantity <= 0) return { error: 'Invalid quantity.' };

  const maxStack = bankRow.max_stack_size || 1;
  const INVENTORY_SLOTS = 20;

  // Helper: find the next free inventory slot (re-query each time so inserts are reflected)
  async function nextFreeInvSlot() {
    const slots = await db.query('SELECT slot_position FROM inventory WHERE character_id = ? AND equipped = FALSE AND slot_position IS NOT NULL', [charId]);
    const used = new Set(slots.map(r => r.slot_position));
    for (let i = 0; i < INVENTORY_SLOTS; i++) { if (!used.has(i)) return i; }
    return -1;
  }

  let remaining = quantity;

  // Try to fill existing non-full stacks first
  if (maxStack > 1) {
    const existingStacks = await db.query(
      'SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ? AND equipped = FALSE ORDER BY quantity DESC',
      [charId, bankRow.item_id]
    );
    for (const stack of existingStacks) {
      if (remaining <= 0) break;
      const canAdd = maxStack - stack.quantity;
      if (canAdd <= 0) continue;
      const addQty = Math.min(remaining, canAdd);
      await db.query('UPDATE inventory SET quantity = quantity + ? WHERE id = ?', [addQty, stack.id]);
      remaining -= addQty;
    }
  }

  // Place remainder into new slots (one slot per maxStack units)
  while (remaining > 0) {
    const freeSlot = await nextFreeInvSlot();
    if (freeSlot === -1) {
      // Inventory full — put remaining back (partial withdraw already happened above)
      // Reduce quantity to what was actually moved
      quantity -= remaining;
      remaining = 0;
      if (quantity <= 0) return { error: 'Your inventory is full.' };
      break;
    }
    const placeQty = Math.min(remaining, maxStack);
    await db.query(
      'INSERT INTO inventory (character_id, item_id, quantity, equipped, slot_position) VALUES (?, ?, ?, FALSE, ?)',
      [charId, bankRow.item_id, placeQty, freeSlot]
    );
    remaining -= placeQty;
  }

  if (quantity >= bankRow.quantity) {
    await db.query('DELETE FROM bank_items WHERE id = ?', [bankRow.id]);
  } else {
    await db.query('UPDATE bank_items SET quantity = quantity - ? WHERE id = ?', [quantity, bankRow.id]);
  }

  return { success: true };
}

// ── Storage upgrades ──────────────────────────────────────────────────────────

async function purchaseUpgrade(charId, tierIndex) {
  const settings = await getSettings();
  const tier = settings.upgradeTiers[parseInt(tierIndex)];
  if (!tier) return { error: 'Invalid upgrade tier.' };

  const char = await db.queryOne(`SELECT ${DENOM_SELECT}, bank_slots_bonus FROM characters WHERE id = ?`, [charId]);
  if (!char) return { error: 'Character not found.' };

  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const w = _walletOf(char);
  const walletTotal = _total(w.gold, w.silver, w.copper, cps, spg);

  if (walletTotal < tier.cost_copper) {
    return { error: `You need ${_formatCopper(tier.cost_copper, settings)} to purchase "${tier.label}".` };
  }

  // Deduct cost from wallet (copper first, then silver, then gold)
  const newW = _deductCopper(w, tier.cost_copper, cps, spg);
  await db.query(
    `UPDATE characters SET currency_gold = ?, currency_silver = ?, currency_copper = ?,
      bank_slots_bonus = bank_slots_bonus + ? WHERE id = ?`,
    [newW.gold, newW.silver, newW.copper, tier.slots_added, charId]
  );

  const updated = await db.queryOne(`SELECT ${DENOM_SELECT}, bank_slots_bonus FROM characters WHERE id = ?`, [charId]);
  const uw = _walletOf(updated);
  const uv = _vaultOf(updated);
  return {
    success: true,
    message: `Purchased "${tier.label}": +${tier.slots_added} bank storage slots.`,
    carryCopperTotal: _total(uw.gold, uw.silver, uw.copper, cps, spg),
    newTotalSlots: settings.defaultSlots + updated.bank_slots_bonus,
    wallet: uw, vault: uv,
  };
}

// ── Helpers for other services ────────────────────────────────────────────────

/** Compute total wallet copper value from separate columns (for HUD display) */
async function getWalletTotal(charId) {
  const settings = await getSettings();
  const char = await db.queryOne('SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?', [charId]);
  if (!char) return 0;
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  return _total(char.currency_gold || 0, char.currency_silver || 0, char.currency_copper || 0, cps, spg);
}

/**
 * Add a copper total to a character's wallet, breaking it into proper denominations.
 * Use this whenever external systems (loot, quests, shops) need to award currency.
 * @param {number} charId
 * @param {number} copperAmount - total copper value to award
 * @param {Object} [dbConn] - optional db connection (defaults to module db)
 */
async function addCopperToWallet(charId, copperAmount, dbConn) {
  const amount = Math.floor(Number(copperAmount) || 0);
  if (amount <= 0) return;
  const db_ = dbConn || db;
  const settings = await getSettings();
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const b = _breakdown(amount, cps, spg);
  const updates = [];
  const vals    = [];
  if (b.gold   > 0) { updates.push('currency_gold   = currency_gold   + ?'); vals.push(b.gold);   }
  if (b.silver > 0) { updates.push('currency_silver = currency_silver + ?'); vals.push(b.silver); }
  if (b.copper > 0) { updates.push('currency_copper = currency_copper + ?'); vals.push(b.copper); }
  if (!updates.length) return;
  vals.push(charId);
  await db_.query(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`, vals);
}

/**
 * Deduct a copper total from a character's wallet.
 * Returns { success, shortfall } — shortfall is 0 on success.
 * @param {number} charId
 * @param {number} copperAmount
 */
async function deductCopperFromWallet(charId, copperAmount) {
  const amount = Math.floor(Number(copperAmount) || 0);
  if (amount <= 0) return { success: true, shortfall: 0 };
  const settings = await getSettings();
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const char = await db.queryOne('SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?', [charId]);
  if (!char) return { success: false, shortfall: amount };
  const w = _walletOf(char);
  const total = _total(w.gold, w.silver, w.copper, cps, spg);
  if (total < amount) return { success: false, shortfall: amount - total };
  const newW = _deductCopper(w, amount, cps, spg);
  await db.query(
    'UPDATE characters SET currency_gold = ?, currency_silver = ?, currency_copper = ? WHERE id = ?',
    [newW.gold, newW.silver, newW.copper, charId]
  );
  return { success: true, shortfall: 0 };
}

function _formatCopper(copper, settings) {
  const { copperPerSilver: cps, silverPerGold: spg } = settings;
  const cpg = cps * spg;
  const g = Math.floor(copper / cpg);
  const s = Math.floor((copper % cpg) / cps);
  const c = copper % cps;
  const parts = [];
  if (g) parts.push(g + 'g');
  if (s) parts.push(s + 's');
  if (c || !parts.length) parts.push(c + 'c');
  return parts.join(' ');
}

module.exports = {
  getSettings,
  saveSettings,
  invalidateSettingsCache,
  getBankAccount,
  depositCurrency,
  withdrawCurrency,
  depositAll,
  withdrawAll,
  convertCurrency,
  depositItem,
  withdrawItem,
  purchaseUpgrade,
  getWalletTotal,
  addCopperToWallet,
  deductCopperFromWallet,
};
