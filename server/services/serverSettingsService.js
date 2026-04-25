'use strict';

const db           = require('../database');
const EventEmitter = require('events');

const emitter = new EventEmitter();

// In-memory cache to avoid repeated DB reads
let _cache = null;

async function _loadAll() {
  const rows = await db.query('SELECT setting_key, setting_value FROM server_settings');
  const map = {};
  for (const row of rows) {
    map[row.setting_key] = row.setting_value;
  }
  return map;
}

async function getAll() {
  if (!_cache) {
    _cache = await _loadAll();
  }
  return _cache;
}

async function get(key) {
  const all = await getAll();
  return all[key] !== undefined ? all[key] : null;
}

async function set(key, value) {
  const strVal = String(value);
  await db.query(
    'INSERT INTO server_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
    [key, strVal]
  );
  if (_cache) _cache[key] = strVal;
}

async function setMany(updates) {
  if (!updates || typeof updates !== 'object') return;
  for (const [key, value] of Object.entries(updates)) {
    await set(key, value);
  }
  // Notify subscribers (e.g. websocket.js broadcasts to game clients)
  emitter.emit('changed', await getAll());
}

function invalidateCache() {
  _cache = null;
}

module.exports = { getAll, get, set, setMany, invalidateCache, emitter };
