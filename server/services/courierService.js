/**
 * Courier Service
 * Manages temporary courier NPCs that travel between shops to restock inventory.
 *
 * Flow:
 *   1. checkAndDispatch()  — called after a purchase; if stock <= threshold and no pending
 *                            restock, a courier is spawned
 *   2. Courier travels to the supplier (delay based on map distance, 2s per square)
 *   3. Courier picks up stock from supplier inventory
 *   4. Courier travels back (same delay)
 *   5. Stock is added to the shop, pendingRestock cleared, courier disappears
 *
 * Text events are emitted and broadcast to players in the relevant locations.
 * Travel time: distance (Manhattan) × TRAVEL_MS per square, min MIN_TRAVEL_MS.
 */

const EventEmitter = require('events');
const db = require('../database');

const emitter = new EventEmitter();

// ── Config ────────────────────────────────────────────────────────────────────

const TRAVEL_MS     = 2000;   // ms per map square of travel
const MIN_TRAVEL_MS = 4000;   // minimum one-way travel time (even if adjacent)
const PICKUP_MS     = 3000;   // time courier spends at supplier loading goods

// ── Active courier tracking ───────────────────────────────────────────────────

// Map<courierId, courierInfo>
const activeCouriers = new Map();
let nextCourierId = 1;

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Get an NPC's location_id, name, and location coordinates.
 */
async function getNpcLocation(npcId) {
  const row = await db.queryOne(
    `SELECT n.id, n.name, n.location_id, n.shop_inventory_json,
            l.x_coord, l.y_coord, l.map_id, l.title AS location_title
     FROM npcs n
     LEFT JOIN locations l ON l.id = n.location_id
     WHERE n.id = ?`,
    [npcId]
  );
  return row || null;
}

/**
 * Manhattan distance between two map locations (same map only).
 * Returns a large number for cross-map to discourage cross-map couriers.
 */
function mapDistance(locA, locB) {
  if (!locA || !locB) return 10;
  if (locA.map_id !== locB.map_id) return 20;
  return Math.abs(locA.x_coord - locB.x_coord) + Math.abs(locA.y_coord - locB.y_coord);
}

/**
 * Calculate one-way travel time in ms from distance.
 */
function travelTime(distance) {
  return Math.max(MIN_TRAVEL_MS, distance * TRAVEL_MS);
}

/**
 * Parse shop_inventory_json safely.
 */
function parseShopJson(raw) {
  if (!raw) return null;
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_) { return null; }
}

/**
 * Save updated shop_inventory_json back to the npcs table.
 */
async function saveShopJson(npcId, shopData) {
  await db.query(
    'UPDATE npcs SET shop_inventory_json = ? WHERE id = ?',
    [JSON.stringify(shopData), npcId]
  );
}

/**
 * Emit a room text event (picked up by websocket.js to broadcast).
 * @param {number} locationId
 * @param {string} text
 */
function emitRoomText(locationId, text) {
  if (!locationId) return;
  emitter.emit('room_text', { locationId, text });
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Check if a restock courier should be dispatched after a purchase.
 * Called by buyCommand after processPurchase succeeds.
 *
 * @param {number} npcId       - The shop NPC that just sold something
 * @param {number} itemId      - The item that was purchased
 * @param {number} newStock    - Stock level after the purchase
 */
async function checkAndDispatch(npcId, itemId, newStock) {
  try {
    // Load the shop NPC and its supplier
    const shopNpc = await db.queryOne(
      'SELECT id, name, location_id, shop_inventory_json, supplier_npc_id FROM npcs WHERE id = ?',
      [npcId]
    );
    if (!shopNpc || !shopNpc.supplier_npc_id) return; // no supplier configured

    const shopData = parseShopJson(shopNpc.shop_inventory_json);
    if (!shopData || !shopData.items) return;

    const item = shopData.items.find(i => i.itemId === itemId);
    if (!item) return;

    // Per-item supplier takes priority over the shop-level default
    const effectiveSupplierId = item.supplierNpcId || shopNpc.supplier_npc_id;
    if (!effectiveSupplierId) return; // no supplier configured for this item

    const threshold = item.restockThreshold !== undefined ? item.restockThreshold : 3;
    if (newStock > threshold) return;          // still above threshold
    if (item.pendingRestock) return;           // courier already in flight

    // Mark as pending so we don't spawn duplicates
    item.pendingRestock = true;
    await saveShopJson(npcId, shopData);

    // Fire off the courier (non-blocking)
    dispatchCourier(shopNpc, item, effectiveSupplierId).catch(err => {
      console.error('[Courier] Dispatch error:', err.message);
    });
  } catch (err) {
    console.error('[Courier] checkAndDispatch error:', err.message);
  }
}

/**
 * Run the full courier lifecycle for one item restock.
 * @param {Object} shopNpc        - Shop NPC row
 * @param {Object} item           - Shop item entry needing restock
 * @param {number} supplierNpcId  - Resolved supplier NPC id (item-level or shop-level)
 */
async function dispatchCourier(shopNpc, item, supplierNpcId) {
  const courierId = nextCourierId++;
  const restockQty = item.restockQuantity || 10;

  // Load supplier NPC + location info
  const supplierNpc  = await getNpcLocation(supplierNpcId);
  const shopLocation = await getNpcLocation(shopNpc.id);

  if (!supplierNpc) {
    console.warn(`[Courier ${courierId}] Supplier NPC ${shopNpc.supplier_npc_id} not found.`);
    await clearPendingRestock(shopNpc.id, item.itemId);
    return;
  }

  const dist     = mapDistance(shopLocation, supplierNpc);
  const legTime  = travelTime(dist);

  const courier = {
    id: courierId,
    shopNpcId:      shopNpc.id,
    shopName:       shopNpc.name,
    shopLocationId: shopNpc.location_id,
    supplierNpcId:  supplierNpc.id,
    supplierName:   supplierNpc.name,
    supplierLocId:  supplierNpc.location_id,
    itemId:         item.itemId,
    qty:            restockQty,
    status:         'travelling_to_supplier'
  };
  activeCouriers.set(courierId, courier);

  // ── Step 1: Courier departs the shop ──────────────────────────────────────
  emitRoomText(
    shopNpc.location_id,
    `${shopNpc.name} calls for a courier. A messenger departs to resupply from ${supplierNpc.name}.`
  );

  // ── Step 2: Courier arrives at supplier ───────────────────────────────────
  await delay(legTime);
  courier.status = 'at_supplier';

  // Check how much the supplier actually has
  const supplierData  = parseShopJson(supplierNpc.shop_inventory_json);
  const supplierItem  = supplierData && supplierData.items
    ? supplierData.items.find(i => i.itemId === item.itemId)
    : null;

  let actualQty = restockQty;

  if (supplierItem) {
    if (!supplierItem.unlimitedStock) {
      actualQty = Math.min(restockQty, supplierItem.stock || 0);
      if (actualQty > 0) {
        supplierItem.stock -= actualQty;
        await saveShopJson(supplierNpc.id, supplierData);
      }
    }
    emitRoomText(
      supplierNpc.location_id,
      `A courier from ${shopNpc.name} arrives at ${supplierNpc.name} and picks up ${actualQty > 0 ? actualQty + ' units of stock' : 'an order (out of stock)'}.`
    );
  } else {
    // Supplier doesn't carry this item — deliver 0
    actualQty = 0;
    emitRoomText(
      supplierNpc.location_id,
      `A courier from ${shopNpc.name} arrives at ${supplierNpc.name} but finds no stock available.`
    );
  }

  courier.qty = actualQty;

  // ── Step 3: Loading time at supplier ─────────────────────────────────────
  await delay(PICKUP_MS);
  courier.status = 'returning';

  emitRoomText(
    supplierNpc.location_id,
    `The courier departs ${supplierNpc.name} heading back to ${shopNpc.name}.`
  );

  // ── Step 4: Return journey ────────────────────────────────────────────────
  await delay(legTime);
  courier.status = 'delivered';

  // ── Step 5: Deliver stock to shop ─────────────────────────────────────────
  if (actualQty > 0) {
    await deliverStock(shopNpc.id, item.itemId, actualQty);
    emitRoomText(
      shopNpc.location_id,
      `A courier arrives at ${shopNpc.name} and delivers fresh stock. The shelves are restocked.`
    );
  } else {
    await clearPendingRestock(shopNpc.id, item.itemId);
    emitRoomText(
      shopNpc.location_id,
      `A courier returns to ${shopNpc.name} empty-handed — the supplier was out of stock.`
    );
  }

  activeCouriers.delete(courierId);
}

/**
 * Add delivered stock to the shop and clear the pendingRestock flag.
 */
async function deliverStock(npcId, itemId, qty) {
  const row = await db.queryOne(
    'SELECT shop_inventory_json FROM npcs WHERE id = ?',
    [npcId]
  );
  if (!row) return;

  const shopData = parseShopJson(row.shop_inventory_json);
  if (!shopData || !shopData.items) return;

  const item = shopData.items.find(i => i.itemId === itemId);
  if (!item) return;

  const maxStock = item.maxStock || 999;
  item.stock = Math.min((item.stock || 0) + qty, maxStock);
  item.pendingRestock = false;

  await saveShopJson(npcId, shopData);
}

/**
 * Just clear the pendingRestock flag (used when delivery fails).
 */
async function clearPendingRestock(npcId, itemId) {
  const row = await db.queryOne(
    'SELECT shop_inventory_json FROM npcs WHERE id = ?',
    [npcId]
  );
  if (!row) return;
  const shopData = parseShopJson(row.shop_inventory_json);
  if (!shopData || !shopData.items) return;
  const item = shopData.items.find(i => i.itemId === itemId);
  if (item) {
    item.pendingRestock = false;
    await saveShopJson(npcId, shopData);
  }
}

/**
 * Get all currently active couriers (for admin display).
 */
function getActiveCouriers() {
  return Array.from(activeCouriers.values());
}

/**
 * Get active couriers for a specific shop NPC.
 */
function getCouriersForShop(npcId) {
  return Array.from(activeCouriers.values()).filter(c => c.shopNpcId === npcId);
}

// ── Utility ───────────────────────────────────────────────────────────────────

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function on(event, listener)  { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  checkAndDispatch,
  getActiveCouriers,
  getCouriersForShop,
  on,
  off
};
