/**
 * Admin Shop Service
 * Manages merchant NPC shop inventories and settings from the admin panel.
 * Shop data lives in npcs.shop_inventory_json + npcs.supplier_npc_id.
 */

const db = require('../database');

function parseShopJson(raw) {
  if (!raw) return null;
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_) { return null; }
}

const DEFAULT_SHOP = {
  isShop: true,
  shopName: null,
  shopType: 'general',
  isOpen: true,
  buyMultiplier: 1.0,
  sellMultiplier: 0.5,
  items: [],
  currency: 0,
  maxCurrency: null,
  lastRestocked: null,
  restockInterval: null
};

const DEFAULT_ITEM = {
  basePrice: 0,
  buyPrice: null,
  sellPrice: null,
  stock: 10,
  maxStock: 999,
  unlimitedStock: false,
  restockQuantity: 10,
  restockThreshold: 3,
  pendingRestock: false,
  supplierNpcId: null,   // per-item supplier; overrides the shop's default supplier
  category: null,
  requiresLevel: 0,
  hidden: false,
  disabled: false
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildShopRow(npc) {
  const shop = parseShopJson(npc.shop_inventory_json) || { ...DEFAULT_SHOP };
  return {
    id:              npc.id,
    name:            npc.name,
    npc_type:        npc.npc_type,
    location_id:     npc.location_id,
    location_title:  npc.location_title || null,
    map_id:          npc.map_id || null,
    supplier_npc_id: npc.supplier_npc_id || null,
    supplier_name:   npc.supplier_name || null,
    shop
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * List all merchant NPCs (have shop_inventory_json or npc_type = 'merchant').
 */
async function listShops({ search = '' } = {}) {
  const conditions = ["(n.npc_type = 'merchant' OR n.shop_inventory_json IS NOT NULL)"];
  const params = [];
  if (search) {
    conditions.push('n.name LIKE ?');
    params.push(`%${search}%`);
  }
  const where = 'WHERE ' + conditions.join(' AND ');
  const rows = await db.query(
    `SELECT n.id, n.name, n.npc_type, n.location_id, n.shop_inventory_json,
            n.supplier_npc_id,
            l.title AS location_title, l.map_id,
            s.name AS supplier_name
     FROM npcs n
     LEFT JOIN locations l ON l.id = n.location_id
     LEFT JOIN npcs s ON s.id = n.supplier_npc_id
     ${where}
     ORDER BY n.name ASC`,
    params
  );
  return rows.map(buildShopRow);
}

/**
 * Get a single shop NPC with full detail.
 * Item entries are enriched with item_name from the items table.
 */
async function getShop(npcId) {
  const row = await db.queryOne(
    `SELECT n.id, n.name, n.npc_type, n.location_id, n.shop_inventory_json,
            n.supplier_npc_id,
            l.title AS location_title, l.map_id,
            s.name AS supplier_name
     FROM npcs n
     LEFT JOIN locations l ON l.id = n.location_id
     LEFT JOIN npcs s ON s.id = n.supplier_npc_id
     WHERE n.id = ?`,
    [npcId]
  );
  if (!row) return null;

  const result = buildShopRow(row);

  // Resolve item names for all items in the shop inventory
  const itemIds = (result.shop.items || []).map(i => i.itemId).filter(Boolean);
  if (itemIds.length) {
    const itemRows = await db.query(
      `SELECT id, name FROM items WHERE id IN (${itemIds.map(() => '?').join(',')})`,
      itemIds
    );
    const nameMap = {};
    for (const r of itemRows) nameMap[r.id] = r.name;
    for (const item of result.shop.items) {
      item.item_name = nameMap[item.itemId] || null;
    }
  }

  return result;
}

/**
 * Update shop settings (shopName, shopType, isOpen, buyMultiplier, sellMultiplier, currency).
 */
async function updateShopSettings(npcId, settings) {
  const npc = await db.queryOne('SELECT shop_inventory_json, supplier_npc_id FROM npcs WHERE id = ?', [npcId]);
  if (!npc) return { success: false, error: 'npc_not_found' };

  const shop = parseShopJson(npc.shop_inventory_json) || { ...DEFAULT_SHOP };

  const allowed = ['shopName', 'shopType', 'isOpen', 'buyMultiplier', 'sellMultiplier', 'currency', 'maxCurrency'];
  for (const key of allowed) {
    if (key in settings) shop[key] = settings[key];
  }

  const updates = ['shop_inventory_json = ?'];
  const params  = [JSON.stringify(shop)];

  if ('supplier_npc_id' in settings) {
    updates.push('supplier_npc_id = ?');
    params.push(settings.supplier_npc_id || null);
  }

  params.push(npcId);
  await db.query(`UPDATE npcs SET ${updates.join(', ')} WHERE id = ?`, params);
  return { success: true, shop: await getShop(npcId) };
}

/**
 * Add or update an item in the shop inventory.
 */
async function upsertShopItem(npcId, itemData) {
  const npc = await db.queryOne('SELECT shop_inventory_json FROM npcs WHERE id = ?', [npcId]);
  if (!npc) return { success: false, error: 'npc_not_found' };
  if (!itemData.itemId) return { success: false, error: 'itemId_required' };

  const shop = parseShopJson(npc.shop_inventory_json) || { ...DEFAULT_SHOP };
  if (!shop.items) shop.items = [];

  const idx = shop.items.findIndex(i => i.itemId === itemData.itemId);
  if (idx >= 0) {
    // Update existing
    shop.items[idx] = { ...DEFAULT_ITEM, ...shop.items[idx], ...itemData };
  } else {
    // Add new
    shop.items.push({ ...DEFAULT_ITEM, ...itemData });
  }

  await db.query('UPDATE npcs SET shop_inventory_json = ? WHERE id = ?', [JSON.stringify(shop), npcId]);
  return { success: true, shop: await getShop(npcId) };
}

/**
 * Remove an item from the shop inventory.
 */
async function removeShopItem(npcId, itemId) {
  const npc = await db.queryOne('SELECT shop_inventory_json FROM npcs WHERE id = ?', [npcId]);
  if (!npc) return { success: false, error: 'npc_not_found' };

  const shop = parseShopJson(npc.shop_inventory_json) || { ...DEFAULT_SHOP };
  if (!shop.items) return { success: true };

  shop.items = shop.items.filter(i => i.itemId !== itemId);
  await db.query('UPDATE npcs SET shop_inventory_json = ? WHERE id = ?', [JSON.stringify(shop), npcId]);
  return { success: true, shop: await getShop(npcId) };
}

/**
 * List all NPCs that could be suppliers (any NPC with a location).
 */
async function listPotentialSuppliers(excludeNpcId = null) {
  const rows = await db.query(
    `SELECT id, name, npc_type FROM npcs WHERE location_id IS NOT NULL ${excludeNpcId ? 'AND id != ?' : ''} ORDER BY name ASC`,
    excludeNpcId ? [excludeNpcId] : []
  );
  return rows;
}

module.exports = {
  listShops,
  getShop,
  updateShopSettings,
  upsertShopItem,
  removeShopItem,
  listPotentialSuppliers
};
