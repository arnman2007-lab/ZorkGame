/**
 * adminTileService.js — Tile sprite library management.
 * Sprites are stored as PNG files under public/img/tiles/ and catalogued in tile_sprites table.
 */

const db = require('../database');
const fs = require('fs');
const path = require('path');

const TILES_DIR = path.join(__dirname, '../../public/img/tiles');

async function listSprites() {
  const rows = await db.query('SELECT id, name, filename, created_at FROM tile_sprites ORDER BY name ASC');
  return rows.map(r => ({ id: r.id, name: r.name, filename: r.filename, url: `/img/tiles/${r.filename}` }));
}

async function createSprite(name, filename) {
  const result = await db.query('INSERT INTO tile_sprites (name, filename) VALUES (?, ?)', [name, filename]);
  return { id: result.insertId, name, filename, url: `/img/tiles/${filename}` };
}

async function deleteSprite(id) {
  const sprite = await db.queryOne('SELECT filename FROM tile_sprites WHERE id = ?', [id]);
  if (!sprite) return { success: false, error: 'Sprite not found' };

  // Remove physical file
  const filePath = path.join(TILES_DIR, sprite.filename);
  try { fs.unlinkSync(filePath); } catch (e) { /* file may already be gone */ }

  await db.query('DELETE FROM tile_sprites WHERE id = ?', [id]);
  return { success: true };
}

async function getSprite(id) {
  const row = await db.queryOne('SELECT id, name, filename FROM tile_sprites WHERE id = ?', [id]);
  if (!row) return null;
  return { id: row.id, name: row.name, filename: row.filename, url: `/img/tiles/${row.filename}` };
}

module.exports = { listSprites, createSprite, deleteSprite, getSprite, TILES_DIR };
