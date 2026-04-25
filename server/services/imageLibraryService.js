'use strict';

/**
 * Image Library Service
 *
 * Manages uploaded image assets and their assignments to game entities.
 * Generates sized presets (minimap 24x24, icon 48x48, portrait 120x160)
 * alongside the original on upload.
 *
 * Files live at: public/img/library/{id}_{preset}.png
 *   presets: original (kept as-is), minimap, icon, portrait
 */

const db    = require('../database');
const sharp = require('sharp');
const path  = require('path');
const fs    = require('fs');

const LIBRARY_DIR = path.join(__dirname, '../../public/img/library');

// Preset sizes [width, height] — null = keep original dimensions
const PRESETS = {
  minimap:  { w: 24,  h: 24  },
  icon:     { w: 48,  h: 48  },
  portrait: { w: 120, h: 160 },
};

function _presetPath(id, preset, ext) {
  return path.join(LIBRARY_DIR, `${id}_${preset}.png`);
}

function _presetUrl(id, preset) {
  return `/img/library/${id}_${preset}.png`;
}

function _originalPath(id, ext) {
  return path.join(LIBRARY_DIR, `${id}_original.${ext}`);
}

function _originalUrl(id, ext) {
  return `/img/library/${id}_original.${ext}`;
}

function _extFromMime(mime) {
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpg';
  if (mime === 'image/gif')  return 'gif';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}

// ── Upload ────────────────────────────────────────────────────────────────────

/**
 * Save an uploaded image to the library.
 * @param {Buffer} buffer - raw file bytes
 * @param {string} originalFilename
 * @param {string} mimeType
 * @param {string} displayName
 * @param {string} groupName
 * @returns {Promise<{success,image?}>}
 */
async function uploadImage(buffer, originalFilename, mimeType, displayName, groupName) {
  const ext = _extFromMime(mimeType);

  // Get original dimensions
  const meta = await sharp(buffer).metadata();
  const origW = meta.width  || 0;
  const origH = meta.height || 0;

  // Insert DB row first to get the id
  const result = await db.query(
    `INSERT INTO image_library (display_name, group_name, original_filename, filename_base, mime_type, orig_width, orig_height, file_size)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      displayName  || path.basename(originalFilename, path.extname(originalFilename)),
      groupName    || 'Uncategorized',
      originalFilename,
      '',          // will update after we know the id
      mimeType,
      origW,
      origH,
      buffer.length
    ]
  );
  const id = result.insertId;

  // Save original
  const origPath = _originalPath(id, ext);
  await fs.promises.writeFile(origPath, buffer);

  // Generate presets
  for (const [preset, size] of Object.entries(PRESETS)) {
    const destPath = _presetPath(id, preset);
    await sharp(buffer)
      .resize(size.w, size.h, { fit: 'cover', position: 'centre' })
      .png()
      .toFile(destPath);
  }

  // Update filename_base now that we have id
  await db.query('UPDATE image_library SET filename_base = ? WHERE id = ?', [String(id), id]);

  const image = await getImage(id);
  return { success: true, image };
}

// ── Read ──────────────────────────────────────────────────────────────────────

async function listImages({ group = null } = {}) {
  const params = [];
  let where = '1=1';
  if (group) { where += ' AND group_name = ?'; params.push(group); }

  const rows = await db.query(
    `SELECT * FROM image_library WHERE ${where} ORDER BY group_name ASC, display_name ASC`,
    params
  );
  return rows.map(_formatImage);
}

async function listGroups() {
  const rows = await db.query(
    'SELECT DISTINCT group_name FROM image_library ORDER BY group_name ASC',
    []
  );
  return rows.map(r => r.group_name);
}

async function getImage(id) {
  const row = await db.queryOne('SELECT * FROM image_library WHERE id = ?', [id]);
  return row ? _formatImage(row) : null;
}

function _formatImage(row) {
  const ext = _extFromMime(row.mime_type);
  const id  = row.id;
  return {
    id,
    displayName:      row.display_name,
    groupName:        row.group_name,
    originalFilename: row.original_filename,
    mimeType:         row.mime_type,
    origWidth:        row.orig_width,
    origHeight:       row.orig_height,
    fileSize:         row.file_size,
    uploadedAt:       row.uploaded_at,
    urls: {
      original: _originalUrl(id, ext),
      minimap:  _presetUrl(id, 'minimap'),
      icon:     _presetUrl(id, 'icon'),
      portrait: _presetUrl(id, 'portrait'),
    }
  };
}

// ── Delete ────────────────────────────────────────────────────────────────────

async function deleteImage(id) {
  const row = await db.queryOne('SELECT * FROM image_library WHERE id = ?', [id]);
  if (!row) return { success: false, error: 'Not found' };

  const ext = _extFromMime(row.mime_type);

  // Remove asset assignments first
  await db.query('DELETE FROM asset_images WHERE image_library_id = ?', [id]);
  await db.query('DELETE FROM image_library WHERE id = ?', [id]);

  // Delete files (ignore errors if already gone)
  const files = [
    _originalPath(id, ext),
    _presetPath(id, 'minimap'),
    _presetPath(id, 'icon'),
    _presetPath(id, 'portrait'),
  ];
  for (const f of files) {
    try { await fs.promises.unlink(f); } catch (_) {}
  }

  return { success: true };
}

// ── Asset Assignments ─────────────────────────────────────────────────────────

async function assignImage(assetType, assetId, imageLibraryId) {
  assetId = parseInt(assetId) || 0;
  await db.query(
    `INSERT INTO asset_images (asset_type, asset_id, image_library_id)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE image_library_id = VALUES(image_library_id), created_at = NOW()`,
    [assetType, assetId, imageLibraryId]
  );
  return getAssignment(assetType, assetId);
}

async function removeAssignment(assetType, assetId) {
  assetId = parseInt(assetId) || 0;
  await db.query(
    'DELETE FROM asset_images WHERE asset_type = ? AND asset_id = ?',
    [assetType, assetId]
  );
  return { success: true };
}

async function getAssignment(assetType, assetId) {
  assetId = parseInt(assetId) || 0;
  const row = await db.queryOne(
    `SELECT ai.*, il.display_name, il.group_name, il.mime_type, il.orig_width, il.orig_height
     FROM asset_images ai
     JOIN image_library il ON il.id = ai.image_library_id
     WHERE ai.asset_type = ? AND ai.asset_id = ?`,
    [assetType, assetId]
  );
  if (!row) return null;

  const ext = _extFromMime(row.mime_type);
  return {
    assetType:      row.asset_type,
    assetId:        row.asset_id,
    imageLibraryId: row.image_library_id,
    displayName:    row.display_name,
    groupName:      row.group_name,
    urls: {
      original: _originalUrl(row.image_library_id, ext),
      minimap:  _presetUrl(row.image_library_id, 'minimap'),
      icon:     _presetUrl(row.image_library_id, 'icon'),
      portrait: _presetUrl(row.image_library_id, 'portrait'),
    }
  };
}

/**
 * Get the minimap image URL for a given asset type/id, or null if none assigned.
 * Used server-side when building location/loot payloads.
 */
async function getMinimapUrl(assetType, assetId) {
  const assignment = await getAssignment(assetType, assetId);
  return assignment ? assignment.urls.minimap : null;
}

// ── Autocomplete search across assignable entities ────────────────────────────

const GLOBAL_TYPES = [
  { label: 'Loot Crate',  assetType: 'loot_crate', assetId: 0 },
  { label: 'Corpse',      assetType: 'corpse',      assetId: 0 },
];

async function searchAssignables(q) {
  q = (q || '').trim();
  const results = [];

  // Global types
  for (const gt of GLOBAL_TYPES) {
    if (!q || gt.label.toLowerCase().includes(q.toLowerCase())) {
      results.push({ label: gt.label, assetType: gt.assetType, assetId: 0, category: 'Global' });
    }
  }

  if (!q && results.length) {
    // No query — return globals only to keep list short
    return results;
  }

  const like = `%${q}%`;

  // Items
  const items = await db.query(
    'SELECT id, name FROM items WHERE name LIKE ? ORDER BY name LIMIT 20', [like]
  );
  items.forEach(r => results.push({ label: r.name, assetType: 'item', assetId: r.id, category: 'Items' }));

  // Mobs (templates only — no spawner_id)
  const mobs = await db.query(
    'SELECT id, COALESCE(display_name, name) AS name FROM mobs WHERE (COALESCE(display_name, name) LIKE ? OR name LIKE ?) AND spawner_id IS NULL ORDER BY name LIMIT 20',
    [like, like]
  );
  mobs.forEach(r => results.push({ label: r.name, assetType: 'mob', assetId: r.id, category: 'Mobs' }));

  // NPCs
  const npcs = await db.query(
    'SELECT id, name FROM npcs WHERE name LIKE ? ORDER BY name LIMIT 20', [like]
  );
  npcs.forEach(r => results.push({ label: r.name, assetType: 'npc', assetId: r.id, category: 'NPCs' }));

  return results;
}

module.exports = {
  uploadImage,
  listImages,
  listGroups,
  getImage,
  deleteImage,
  assignImage,
  removeAssignment,
  getAssignment,
  getMinimapUrl,
  searchAssignables,
};
