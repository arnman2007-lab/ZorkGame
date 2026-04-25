/**
 * Contact Admin Categories Service
 * Manages the configurable issue categories shown in the player Contact Admin modal.
 */
const db = require('../database');

async function getCategories({ activeOnly = true } = {}) {
  const where = activeOnly ? 'WHERE is_active = 1' : '';
  return db.query(
    `SELECT id, name, slug, follow_up_type, sort_order, is_active
     FROM contact_admin_categories ${where}
     ORDER BY sort_order ASC, name ASC`
  );
}

async function addCategory({ name, slug, followUpType = 'description', sortOrder = 0 }) {
  const result = await db.query(
    `INSERT INTO contact_admin_categories (name, slug, follow_up_type, sort_order)
     VALUES (?, ?, ?, ?)`,
    [name, slug, followUpType, parseInt(sortOrder) || 0]
  );
  return result.insertId;
}

async function updateCategory(id, fields) {
  const allowed = { name: 1, slug: 1, follow_up_type: 1, sort_order: 1, is_active: 1 };
  const sets = [];
  const vals = [];
  for (const [k, v] of Object.entries(fields)) {
    if (allowed[k]) { sets.push(`${k} = ?`); vals.push(v); }
  }
  if (!sets.length) return;
  vals.push(parseInt(id));
  await db.query(`UPDATE contact_admin_categories SET ${sets.join(', ')} WHERE id = ?`, vals);
}

async function deleteCategory(id) {
  await db.query('DELETE FROM contact_admin_categories WHERE id = ?', [parseInt(id)]);
}

module.exports = { getCategories, addCategory, updateCategory, deleteCategory };
