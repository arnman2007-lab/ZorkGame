/**
 * Database Seed Runner
 * Populates the database with initial game data
 */

const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { seedRaces } = require('./seeds/races');
const { seedClasses } = require('./seeds/classes');
const { seedItems } = require('./seeds/items');
const { seedMainIslandMap } = require('./seeds/mainIslandMap');
const { seedStartingTownLocations } = require('./seeds/startingTownLocations');
const { seedForestArea } = require('./seeds/forestArea');
const { seedMountainRegion } = require('./seeds/mountainRegion');
const { seedCoastalArea } = require('./seeds/coastalArea');
const { seedRiversAndBridges } = require('./seeds/riversAndBridges');
const { seedDungeonEntrances } = require('./seeds/dungeonEntrances');
const { seedHouseInterior } = require('./seeds/houseInterior');
const { seedShopInterior } = require('./seeds/shopInterior');
const { seedInnInterior } = require('./seeds/innInterior');
const { seedCastleInterior } = require('./seeds/castleInterior');
const { seedDungeonLevel1 } = require('./seeds/dungeonLevel1');
const { seedCaveSystem } = require('./seeds/caveSystem');
const { seedTeleportHub } = require('./seeds/teleportHub');
const { seedNpcs } = require('./seeds/starterNpcs');
const { seedEnemies } = require('./seeds/enemies');
const { seedQuests } = require('./seeds/beginnerQuests');
const { seedRecipes } = require('./seeds/craftingRecipes');
const { seedSkillCatalog } = require('./seeds/skillCatalog');

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'zork_mmorpg',
  });

  const origQuery = db.query.bind(db);
  // Seeds use two conventions:
  //   const result = await db.query(INSERT...)  → needs ResultSetHeader directly
  //   const [rows] = await db.query(SELECT...)  → needs [rows, fields] format
  // Detect by whether the result is an array (SELECT) or object (INSERT/UPDATE/DELETE)
  db.query = async (sql, params) => {
    const [result, fields] = await origQuery(sql, params);
    if (Array.isArray(result)) {
      return [result, fields]; // SELECT: return [rows, fields] for destructuring
    }
    return result; // INSERT/UPDATE/DELETE: return ResultSetHeader directly
  };

  console.log('Connected. Running seeds...\n');

  try {
    // Races & Classes (needed for character creation)
    process.stdout.write('Seeding races... ');
    const r = await seedRaces(db);
    console.log(`done (${r.inserted} inserted, ${r.updated} updated)`);

    process.stdout.write('Seeding classes... ');
    const c = await seedClasses(db);
    console.log(`done (${c.inserted} inserted, ${c.updated} updated)`);

    // Items
    process.stdout.write('Seeding items... ');
    const items = await seedItems(db);
    console.log(`done (${items.inserted} inserted)`);

    // Maps & Locations
    process.stdout.write('Seeding main island map... ');
    const mapGenerator = require('../server/utils/mapGenerator');
    let mapId;
    try {
      const mapResult = await seedMainIslandMap(mapGenerator);
      mapId = mapResult.mapId;
      console.log(`done (mapId=${mapId})`);
    } catch (err) {
      if (err.message && err.message.includes('Duplicate')) {
        const [existing] = await origQuery("SELECT id FROM maps WHERE name='Main Island' LIMIT 1");
        mapId = existing[0].id;
        console.log(`already exists (mapId=${mapId})`);
      } else {
        throw err;
      }
    }

    process.stdout.write('Seeding starting town... ');
    const town = await seedStartingTownLocations(db, mapId);
    console.log(`done (${town.inserted} locations)`);

    process.stdout.write('Seeding forest area... ');
    const forest = await seedForestArea(db, mapId);
    console.log(`done (${forest.inserted} locations)`);

    process.stdout.write('Seeding mountain region... ');
    const mountain = await seedMountainRegion(db, mapId);
    console.log(`done (${mountain.inserted} locations)`);

    process.stdout.write('Seeding coastal area... ');
    const coastal = await seedCoastalArea(db, mapId);
    console.log(`done (${coastal.inserted} locations)`);

    process.stdout.write('Seeding rivers & bridges... ');
    const rivers = await seedRiversAndBridges(db, mapId);
    console.log(`done (${rivers.inserted} locations)`);

    process.stdout.write('Seeding dungeon entrances... ');
    const dungeonE = await seedDungeonEntrances(db, mapId);
    console.log(`done (${dungeonE.inserted} locations)`);

    process.stdout.write('Seeding house interiors... ');
    const houses = await seedHouseInterior(db);
    console.log(`done (${houses.inserted} locations)`);

    process.stdout.write('Seeding shop interiors... ');
    const shops = await seedShopInterior(db);
    console.log(`done (${shops.inserted} locations)`);

    process.stdout.write('Seeding inn interiors... ');
    const inns = await seedInnInterior(db);
    console.log(`done (${inns.inserted} locations)`);

    process.stdout.write('Seeding castle interiors... ');
    const castle = await seedCastleInterior(db);
    console.log(`done (${castle.inserted} locations)`);

    process.stdout.write('Seeding dungeon level 1... ');
    const dungeon1 = await seedDungeonLevel1(db);
    console.log(`done (${dungeon1.inserted} locations)`);

    process.stdout.write('Seeding cave system... ');
    const caves = await seedCaveSystem(db);
    console.log(`done (${caves.inserted} locations)`);

    process.stdout.write('Seeding teleport hub... ');
    const teleport = await seedTeleportHub(db);
    console.log(`done (${teleport.inserted} locations)`);

    // Get location IDs for NPCs/enemies that need them
    const [locationRows] = await origQuery('SELECT id, title FROM locations LIMIT 2000');
    const locationIdMap = {};
    locationRows.forEach(l => { locationIdMap[l.title] = l.id; });

    // Get item IDs for enemies/recipes
    const [itemRows] = await origQuery('SELECT id, name FROM items LIMIT 500');
    const itemIdMap = {};
    itemRows.forEach(i => { itemIdMap[i.name] = i.id; });

    process.stdout.write('Seeding starter NPCs... ');
    const npcs = await seedNpcs(db, locationIdMap);
    console.log(`done (${npcs.inserted} NPCs)`);

    // Get NPC IDs for quests
    const [npcRows] = await origQuery('SELECT id, name FROM npcs LIMIT 500');
    const npcIdMap = {};
    npcRows.forEach(n => { npcIdMap[n.name] = n.id; });

    process.stdout.write('Seeding enemies... ');
    const enemies = await seedEnemies(db, locationIdMap, itemIdMap);
    console.log(`done (${enemies.inserted} enemies)`);

    process.stdout.write('Seeding beginner quests... ');
    const quests = await seedQuests(db, npcIdMap);
    console.log(`done (${quests.inserted} quests)`);

    process.stdout.write('Seeding crafting recipes... ');
    const recipes = await seedRecipes(db, itemIdMap);
    console.log(`done (${recipes.inserted} recipes)`);

    process.stdout.write('Seeding skill catalog... ');
    const skills = await seedSkillCatalog(db);
    console.log(`done (${skills.total} total: ${skills.inserted} inserted, ${skills.updated} updated)`);

    console.log('\nAll seeds complete!');
  } catch (err) {
    console.error('\nSeed error:', err.message);
    console.error(err.stack);
    process.exit(1);
  } finally {
    await db.end();
  }
}

run();
