/**
 * Populate location_exits table from adjacent map locations.
 * For every location, finds neighbors at (x±1, y) and (x, y±1) on the same map
 * and inserts bidirectional exits.
 */
const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const DIRECTION_MAP = {
  'n':  { dx: 0,  dy: 1  },
  's':  { dx: 0,  dy: -1 },
  'e':  { dx: 1,  dy: 0  },
  'w':  { dx: -1, dy: 0  },
};

const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'zork_mmorpg',
  });

  console.log('Connected. Loading locations...');
  const [rows] = await db.query('SELECT id, map_id, x_coord, y_coord FROM locations');

  // Build lookup: "mapId:x:y" -> location_id
  const lookup = {};
  for (const row of rows) {
    lookup[`${row.map_id}:${row.x_coord}:${row.y_coord}`] = row.id;
  }
  console.log(`Loaded ${rows.length} locations.`);

  // Clear existing exits to avoid duplicates
  await db.query('DELETE FROM location_exits');
  console.log('Cleared existing exits.');

  const inserts = [];
  for (const loc of rows) {
    for (const [dir, { dx, dy }] of Object.entries(DIRECTION_MAP)) {
      const neighborKey = `${loc.map_id}:${loc.x_coord + dx}:${loc.y_coord + dy}`;
      const neighborId = lookup[neighborKey];
      if (neighborId) {
        inserts.push([loc.id, dir, neighborId]);
      }
    }
  }

  console.log(`Inserting ${inserts.length} exits...`);
  let inserted = 0;
  const BATCH = 500;
  for (let i = 0; i < inserts.length; i += BATCH) {
    const batch = inserts.slice(i, i + BATCH);
    const placeholders = batch.map(() => '(?, ?, ?)').join(',');
    const values = batch.flat();
    await db.query(
      `INSERT INTO location_exits (location_id, direction, target_location_id) VALUES ${placeholders}`,
      values
    );
    inserted += batch.length;
    process.stdout.write(`\r${inserted}/${inserts.length}`);
  }

  console.log(`\nDone! Inserted ${inserted} exits.`);
  await db.end();
}

run().catch(err => {
  console.error(err.message);
  process.exit(1);
});
