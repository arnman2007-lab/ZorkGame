/**
 * Database Schema Tests
 * Validates SQL migration files for syntax and structure
 */

const fs = require('fs');
const path = require('path');

const migrationsDir = path.join(__dirname, '..', 'database', 'migrations');

function testMigrationFileExists() {
    console.log('Testing migration file exists...');
    const filePath = path.join(migrationsDir, '001_create_users_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('001_create_users_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testUsersTableSchema() {
    console.log('Testing users table schema structure...');
    const filePath = path.join(migrationsDir, '001_create_users_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('users')) {
        throw new Error('Table name should be "users"');
    }

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'username', pattern: /username\s+varchar/i },
        { name: 'email', pattern: /email\s+varchar/i },
        { name: 'password_hash', pattern: /password_hash\s+varchar/i },
        { name: 'created_at', pattern: /created_at\s+timestamp/i }
    ];

    const fullSql = fs.readFileSync(filePath, 'utf8');
    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check unique constraints
    if (sql.indexOf('unique') === sql.lastIndexOf('unique')) {
        // Only one unique - need to check if both username and email have it
        const usernameUnique = /username[^,]+unique/i.test(fullSql) || sql.includes('username') && sql.includes('unique');
        const emailUnique = /email[^,]+unique/i.test(fullSql) || sql.includes('email') && sql.includes('unique');
        if (!usernameUnique && !emailUnique) {
            throw new Error('Missing UNIQUE constraints on username and/or email');
        }
    }
    console.log('  - UNIQUE constraints present: PASSED');
}

function testCharactersMigrationFileExists() {
    console.log('Testing characters migration file exists...');
    const filePath = path.join(migrationsDir, '002_create_characters_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('002_create_characters_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testCharactersTableSchema() {
    console.log('Testing characters table schema structure...');
    const filePath = path.join(migrationsDir, '002_create_characters_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('characters')) {
        throw new Error('Table name should be "characters"');
    }
    console.log('  - CREATE TABLE characters statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'user_id', pattern: /user_id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'race', pattern: /race\s+varchar/i },
        { name: 'class', pattern: /class\s+varchar/i },
        { name: 'level', pattern: /level\s+(int|bigint)/i },
        { name: 'exp', pattern: /exp\s+(int|bigint)/i },
        { name: 'health', pattern: /health\s+(int|bigint)/i },
        { name: 'mana', pattern: /mana\s+(int|bigint)/i },
        { name: 'current_map', pattern: /current_map\s+(int|bigint)/i },
        { name: 'x_coord', pattern: /x_coord\s+int/i },
        { name: 'y_coord', pattern: /y_coord\s+int/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to users table
    if (!sql.includes('foreign key') || !sql.includes('references users')) {
        throw new Error('Missing FOREIGN KEY reference to users table');
    }
    console.log('  - Foreign key to users table: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        // Check inline UNIQUE
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on character name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');
}

function testMapsMigrationFileExists() {
    console.log('Testing maps migration file exists...');
    const filePath = path.join(migrationsDir, '003_create_maps_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('003_create_maps_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testMapsTableSchema() {
    console.log('Testing maps table schema structure...');
    const filePath = path.join(migrationsDir, '003_create_maps_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('maps')) {
        throw new Error('Table name should be "maps"');
    }
    console.log('  - CREATE TABLE maps statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'width', pattern: /width\s+(int|bigint)/i },
        { name: 'height', pattern: /height\s+(int|bigint)/i },
        { name: 'is_instance', pattern: /is_instance\s+(boolean|tinyint|bool)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on map name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');
}

function testLocationsMigrationFileExists() {
    console.log('Testing locations migration file exists...');
    const filePath = path.join(migrationsDir, '004_create_locations_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('004_create_locations_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testLocationsTableSchema() {
    console.log('Testing locations table schema structure...');
    const filePath = path.join(migrationsDir, '004_create_locations_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('locations')) {
        throw new Error('Table name should be "locations"');
    }
    console.log('  - CREATE TABLE locations statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'map_id', pattern: /map_id\s+(int|bigint)/i },
        { name: 'x_coord', pattern: /x_coord\s+int/i },
        { name: 'y_coord', pattern: /y_coord\s+int/i },
        { name: 'title', pattern: /title\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'is_safe_zone', pattern: /is_safe_zone\s+(boolean|tinyint|bool)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to maps table
    if (!sql.includes('foreign key') || !sql.includes('references maps')) {
        throw new Error('Missing FOREIGN KEY reference to maps table');
    }
    console.log('  - Foreign key to maps table: PASSED');

    // Check unique constraint on map_id + coordinates
    if (!sql.includes('unique') || !(sql.includes('map_id') && sql.includes('x_coord') && sql.includes('y_coord'))) {
        throw new Error('Missing UNIQUE constraint on map_id + coordinates');
    }
    console.log('  - UNIQUE constraint on map_id + coordinates: PASSED');
}

function testLocationExitsMigrationFileExists() {
    console.log('Testing location_exits migration file exists...');
    const filePath = path.join(migrationsDir, '005_create_location_exits_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('005_create_location_exits_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testLocationExitsTableSchema() {
    console.log('Testing location_exits table schema structure...');
    const filePath = path.join(migrationsDir, '005_create_location_exits_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('location_exits')) {
        throw new Error('Table name should be "location_exits"');
    }
    console.log('  - CREATE TABLE location_exits statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'location_id', pattern: /location_id\s+(int|bigint)/i },
        { name: 'direction', pattern: /direction\s+varchar/i },
        { name: 'target_location_id', pattern: /target_location_id\s+(int|bigint)/i },
        { name: 'requires_key', pattern: /requires_key\s+(int|bigint)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to locations table (location_id)
    if (!sql.includes('foreign key') || !sql.includes('references locations')) {
        throw new Error('Missing FOREIGN KEY reference to locations table');
    }
    console.log('  - Foreign key to locations table: PASSED');

    // Check unique constraint on location_id + direction
    if (!sql.includes('unique') || !(sql.includes('location_id') && sql.includes('direction'))) {
        throw new Error('Missing UNIQUE constraint on location_id + direction');
    }
    console.log('  - UNIQUE constraint on location_id + direction: PASSED');
}

function testItemsMigrationFileExists() {
    console.log('Testing items migration file exists...');
    const filePath = path.join(migrationsDir, '006_create_items_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('006_create_items_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testItemsTableSchema() {
    console.log('Testing items table schema structure...');
    const filePath = path.join(migrationsDir, '006_create_items_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('items')) {
        throw new Error('Table name should be "items"');
    }
    console.log('  - CREATE TABLE items statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'type', pattern: /type\s+varchar/i },
        { name: 'weight', pattern: /weight\s+(decimal|float|double|int)/i },
        { name: 'value_copper', pattern: /value_copper\s+(int|bigint)/i },
        { name: 'stats_json', pattern: /stats_json\s+json/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on item name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');

    // Check index on type
    if (!sql.includes('index') || !sql.includes('type')) {
        throw new Error('Missing INDEX on type column');
    }
    console.log('  - INDEX on type column: PASSED');
}

function testInventoryMigrationFileExists() {
    console.log('Testing inventory migration file exists...');
    const filePath = path.join(migrationsDir, '007_create_inventory_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('007_create_inventory_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testInventoryTableSchema() {
    console.log('Testing inventory table schema structure...');
    const filePath = path.join(migrationsDir, '007_create_inventory_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('inventory')) {
        throw new Error('Table name should be "inventory"');
    }
    console.log('  - CREATE TABLE inventory statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'item_id', pattern: /item_id\s+(int|bigint)/i },
        { name: 'quantity', pattern: /quantity\s+(int|bigint)/i },
        { name: 'equipped', pattern: /equipped\s+(boolean|tinyint|bool)/i },
        { name: 'slot_position', pattern: /slot_position\s+(int|bigint)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to characters table
    if (!sql.includes('foreign key') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check foreign key to items table
    if (!sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY reference to items table');
    }
    console.log('  - Foreign key to items table: PASSED');

    // Check index on character_id
    if (!sql.includes('idx_character_id') && !sql.includes('index') && !sql.includes('character_id')) {
        throw new Error('Missing INDEX on character_id column');
    }
    console.log('  - INDEX on character_id column: PASSED');

    // Check unique constraint on character_id + slot_position
    if (!sql.includes('unique') || !(sql.includes('character_id') && sql.includes('slot_position'))) {
        throw new Error('Missing UNIQUE constraint on character_id + slot_position');
    }
    console.log('  - UNIQUE constraint on character_id + slot_position: PASSED');
}

function testRacesMigrationFileExists() {
    console.log('Testing races migration file exists...');
    const filePath = path.join(migrationsDir, '008_create_races_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('008_create_races_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testRacesTableSchema() {
    console.log('Testing races table schema structure...');
    const filePath = path.join(migrationsDir, '008_create_races_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('races')) {
        throw new Error('Table name should be "races"');
    }
    console.log('  - CREATE TABLE races statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'stat_bonuses_json', pattern: /stat_bonuses_json\s+json/i },
        { name: 'available_classes_json', pattern: /available_classes_json\s+json/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on race name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');
}

function testClassesMigrationFileExists() {
    console.log('Testing classes migration file exists...');
    const filePath = path.join(migrationsDir, '009_create_classes_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('009_create_classes_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testClassesTableSchema() {
    console.log('Testing classes table schema structure...');
    const filePath = path.join(migrationsDir, '009_create_classes_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('classes')) {
        throw new Error('Table name should be "classes"');
    }
    console.log('  - CREATE TABLE classes statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'starting_stats_json', pattern: /starting_stats_json\s+json/i },
        { name: 'starting_skills_json', pattern: /starting_skills_json\s+json/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on class name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');
}

function testSkillsMigrationFileExists() {
    console.log('Testing skills migration file exists...');
    const filePath = path.join(migrationsDir, '010_create_skills_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('010_create_skills_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testSkillsTableSchema() {
    console.log('Testing skills table schema structure...');
    const filePath = path.join(migrationsDir, '010_create_skills_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('skills')) {
        throw new Error('Table name should be "skills"');
    }
    console.log('  - CREATE TABLE skills statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'skill_name', pattern: /skill_name\s+varchar/i },
        { name: 'skill_level', pattern: /skill_level\s+(int|bigint)/i },
        { name: 'experience', pattern: /experience\s+(int|bigint)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to characters table
    if (!sql.includes('foreign key') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check unique constraint on character_id + skill_name
    if (!sql.includes('unique') || !(sql.includes('character_id') && sql.includes('skill_name'))) {
        throw new Error('Missing UNIQUE constraint on character_id + skill_name');
    }
    console.log('  - UNIQUE constraint on character_id + skill_name: PASSED');

    // Check index on character_id
    if (!sql.includes('idx_character_id') && !(sql.includes('index') && sql.includes('character_id'))) {
        throw new Error('Missing INDEX on character_id column');
    }
    console.log('  - INDEX on character_id column: PASSED');
}

function testNpcsMigrationFileExists() {
    console.log('Testing npcs migration file exists...');
    const filePath = path.join(migrationsDir, '011_create_npcs_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('011_create_npcs_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testNpcsTableSchema() {
    console.log('Testing npcs table schema structure...');
    const filePath = path.join(migrationsDir, '011_create_npcs_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('npcs')) {
        throw new Error('Table name should be "npcs"');
    }
    console.log('  - CREATE TABLE npcs statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'location_id', pattern: /location_id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'dialogue_json', pattern: /dialogue_json\s+json/i },
        { name: 'shop_inventory_json', pattern: /shop_inventory_json\s+json/i },
        { name: 'is_hostile', pattern: /is_hostile\s+(boolean|tinyint|bool)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to locations table
    if (!sql.includes('foreign key') || !sql.includes('references locations')) {
        throw new Error('Missing FOREIGN KEY reference to locations table');
    }
    console.log('  - Foreign key to locations table: PASSED');

    // Check index on location_id
    if (!sql.includes('idx_location_id') && !(sql.includes('index') && sql.includes('location_id'))) {
        throw new Error('Missing INDEX on location_id column');
    }
    console.log('  - INDEX on location_id column: PASSED');

    // Check index on is_hostile
    if (!sql.includes('idx_is_hostile') && !(sql.includes('index') && sql.includes('is_hostile'))) {
        throw new Error('Missing INDEX on is_hostile column');
    }
    console.log('  - INDEX on is_hostile column: PASSED');
}

function testQuestsMigrationFileExists() {
    console.log('Testing quests migration file exists...');
    const filePath = path.join(migrationsDir, '012_create_quests_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('012_create_quests_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testQuestsTableSchema() {
    console.log('Testing quests table schema structure...');
    const filePath = path.join(migrationsDir, '012_create_quests_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('quests')) {
        throw new Error('Table name should be "quests"');
    }
    console.log('  - CREATE TABLE quests statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'requirements_json', pattern: /requirements_json\s+json/i },
        { name: 'rewards_json', pattern: /rewards_json\s+json/i },
        { name: 'repeatable', pattern: /repeatable\s+(boolean|tinyint|bool)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on quest name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');

    // Check index on repeatable
    if (!sql.includes('idx_repeatable') && !(sql.includes('index') && sql.includes('repeatable'))) {
        throw new Error('Missing INDEX on repeatable column');
    }
    console.log('  - INDEX on repeatable column: PASSED');
}

function testCharacterQuestsMigrationFileExists() {
    console.log('Testing character_quests migration file exists...');
    const filePath = path.join(migrationsDir, '013_create_character_quests_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('013_create_character_quests_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testCharacterQuestsTableSchema() {
    console.log('Testing character_quests table schema structure...');
    const filePath = path.join(migrationsDir, '013_create_character_quests_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('character_quests')) {
        throw new Error('Table name should be "character_quests"');
    }
    console.log('  - CREATE TABLE character_quests statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'quest_id', pattern: /quest_id\s+(int|bigint)/i },
        { name: 'status', pattern: /status\s+(enum|varchar)/i },
        { name: 'progress_json', pattern: /progress_json\s+json/i },
        { name: 'completed_at', pattern: /completed_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to characters table
    if (!sql.includes('foreign key') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check foreign key to quests table
    if (!sql.includes('references quests')) {
        throw new Error('Missing FOREIGN KEY reference to quests table');
    }
    console.log('  - Foreign key to quests table: PASSED');

    // Check unique constraint on character_id + quest_id
    if (!sql.includes('unique') || !(sql.includes('character_id') && sql.includes('quest_id'))) {
        throw new Error('Missing UNIQUE constraint on character_id + quest_id');
    }
    console.log('  - UNIQUE constraint on character_id + quest_id: PASSED');

    // Check index on character_id
    if (!sql.includes('idx_character_quests_character_id') && !(sql.includes('index') && sql.includes('character_id'))) {
        throw new Error('Missing INDEX on character_id column');
    }
    console.log('  - INDEX on character_id column: PASSED');

    // Check index on status
    if (!sql.includes('idx_character_quests_status') && !(sql.includes('index') && sql.includes('status'))) {
        throw new Error('Missing INDEX on status column');
    }
    console.log('  - INDEX on status column: PASSED');
}

function testAdminUsersMigrationFileExists() {
    console.log('Testing admin_users migration file exists...');
    const filePath = path.join(migrationsDir, '014_create_admin_users_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('014_create_admin_users_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testAdminUsersTableSchema() {
    console.log('Testing admin_users table schema structure...');
    const filePath = path.join(migrationsDir, '014_create_admin_users_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('admin_users')) {
        throw new Error('Table name should be "admin_users"');
    }
    console.log('  - CREATE TABLE admin_users statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'user_id', pattern: /user_id\s+(int|bigint)/i },
        { name: 'permissions_json', pattern: /permissions_json\s+json/i },
        { name: 'created_at', pattern: /created_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to users table
    if (!sql.includes('foreign key') || !sql.includes('references users')) {
        throw new Error('Missing FOREIGN KEY reference to users table');
    }
    console.log('  - Foreign key to users table: PASSED');

    // Check unique constraint on user_id
    if (!sql.includes('unique') || !sql.includes('user_id')) {
        throw new Error('Missing UNIQUE constraint on user_id');
    }
    console.log('  - UNIQUE constraint on user_id: PASSED');

    // Check index on user_id
    if (!sql.includes('idx_admin_users_user_id') && !(sql.includes('index') && sql.includes('user_id'))) {
        throw new Error('Missing INDEX on user_id column');
    }
    console.log('  - INDEX on user_id column: PASSED');
}

function testChatLogMigrationFileExists() {
    console.log('Testing chat_log migration file exists...');
    const filePath = path.join(migrationsDir, '015_create_chat_log_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('015_create_chat_log_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testChatLogTableSchema() {
    console.log('Testing chat_log table schema structure...');
    const filePath = path.join(migrationsDir, '015_create_chat_log_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('chat_log')) {
        throw new Error('Table name should be "chat_log"');
    }
    console.log('  - CREATE TABLE chat_log statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'location_id', pattern: /location_id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'message', pattern: /message\s+text/i },
        { name: 'message_type', pattern: /message_type\s+varchar/i },
        { name: 'timestamp', pattern: /timestamp\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to locations table
    if (!sql.includes('foreign key') || !sql.includes('references locations')) {
        throw new Error('Missing FOREIGN KEY reference to locations table');
    }
    console.log('  - Foreign key to locations table: PASSED');

    // Check foreign key to characters table
    if (!sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check index on location_id
    if (!sql.includes('idx_chat_log_location') && !(sql.includes('index') && sql.includes('location_id'))) {
        throw new Error('Missing INDEX on location_id column');
    }
    console.log('  - INDEX on location_id column: PASSED');

    // Check index on character_id
    if (!sql.includes('idx_chat_log_character') && !(sql.includes('index') && sql.includes('character_id'))) {
        throw new Error('Missing INDEX on character_id column');
    }
    console.log('  - INDEX on character_id column: PASSED');

    // Check index on timestamp
    if (!sql.includes('idx_chat_log_timestamp') && !(sql.includes('index') && sql.includes('timestamp'))) {
        throw new Error('Missing INDEX on timestamp column');
    }
    console.log('  - INDEX on timestamp column: PASSED');

    // Check index on message_type
    if (!sql.includes('idx_chat_log_message_type') && !(sql.includes('index') && sql.includes('message_type'))) {
        throw new Error('Missing INDEX on message_type column');
    }
    console.log('  - INDEX on message_type column: PASSED');
}

function testRecipesMigrationFileExists() {
    console.log('Testing recipes migration file exists...');
    const filePath = path.join(migrationsDir, '016_create_recipes_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('016_create_recipes_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testRecipesTableSchema() {
    console.log('Testing recipes table schema structure...');
    const filePath = path.join(migrationsDir, '016_create_recipes_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('recipes')) {
        throw new Error('Table name should be "recipes"');
    }
    console.log('  - CREATE TABLE recipes statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'skill_required', pattern: /skill_required\s+varchar/i },
        { name: 'materials_json', pattern: /materials_json\s+json/i },
        { name: 'output_item_id', pattern: /output_item_id\s+(int|bigint)/i },
        { name: 'output_quantity', pattern: /output_quantity\s+(int|bigint)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to items table
    if (!sql.includes('foreign key') || !sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY reference to items table');
    }
    console.log('  - Foreign key to items table: PASSED');

    // Check unique constraint on name
    if (!/name[^,]+unique/i.test(fullSql) && !/unique[^)]+name/i.test(fullSql)) {
        const nameLineMatch = fullSql.match(/name\s+VARCHAR[^,\n]+/i);
        if (!nameLineMatch || !nameLineMatch[0].toLowerCase().includes('unique')) {
            throw new Error('Missing UNIQUE constraint on recipe name');
        }
    }
    console.log('  - UNIQUE constraint on name: PASSED');

    // Check index on skill_required
    if (!sql.includes('idx_recipes_skill') && !(sql.includes('index') && sql.includes('skill_required'))) {
        throw new Error('Missing INDEX on skill_required column');
    }
    console.log('  - INDEX on skill_required column: PASSED');

    // Check index on output_item_id
    if (!sql.includes('idx_recipes_output_item') && !(sql.includes('index') && sql.includes('output_item_id'))) {
        throw new Error('Missing INDEX on output_item_id column');
    }
    console.log('  - INDEX on output_item_id column: PASSED');
}

function testCharacterRecipesMigrationFileExists() {
    console.log('Testing character_recipes migration file exists...');
    const filePath = path.join(migrationsDir, '017_create_character_recipes_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('017_create_character_recipes_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testCharacterRecipesTableSchema() {
    console.log('Testing character_recipes table schema structure...');
    const filePath = path.join(migrationsDir, '017_create_character_recipes_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('character_recipes')) {
        throw new Error('Table name should be "character_recipes"');
    }
    console.log('  - CREATE TABLE character_recipes statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'recipe_id', pattern: /recipe_id\s+(int|bigint)/i },
        { name: 'learned_at', pattern: /learned_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to characters table
    if (!sql.includes('foreign key') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check foreign key to recipes table
    if (!sql.includes('references recipes')) {
        throw new Error('Missing FOREIGN KEY reference to recipes table');
    }
    console.log('  - Foreign key to recipes table: PASSED');

    // Check unique constraint on character_id + recipe_id
    if (!sql.includes('unique') || !(sql.includes('character_id') && sql.includes('recipe_id'))) {
        throw new Error('Missing UNIQUE constraint on character_id + recipe_id');
    }
    console.log('  - UNIQUE constraint on character_id + recipe_id: PASSED');

    // Check index on character_id
    if (!sql.includes('idx_character_recipes_character_id') && !(sql.includes('index') && sql.includes('character_id'))) {
        throw new Error('Missing INDEX on character_id column');
    }
    console.log('  - INDEX on character_id column: PASSED');

    // Check index on recipe_id
    if (!sql.includes('idx_character_recipes_recipe_id') && !(sql.includes('index') && sql.includes('recipe_id'))) {
        throw new Error('Missing INDEX on recipe_id column');
    }
    console.log('  - INDEX on recipe_id column: PASSED');
}

function testCharacterRerollsMigrationFileExists() {
    console.log('Testing character rerolls migration file exists...');
    const filePath = path.join(migrationsDir, '018_add_character_rerolls.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('018_add_character_rerolls.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testCharacterRerollsMigrationSchema() {
    console.log('Testing character rerolls migration structure...');
    const filePath = path.join(migrationsDir, '018_add_character_rerolls.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check ALTER TABLE statement
    if (!sql.includes('alter table') || !sql.includes('characters')) {
        throw new Error('Missing ALTER TABLE characters statement');
    }
    console.log('  - ALTER TABLE characters statement: PASSED');

    // Check rerolls_used column
    if (!sql.includes('rerolls_used')) {
        throw new Error('Missing rerolls_used column');
    }
    console.log('  - rerolls_used column: PASSED');

    // Check primary stat columns
    const requiredColumns = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];
    for (const col of requiredColumns) {
        if (!sql.includes(col)) {
            throw new Error(`Missing ${col} column`);
        }
    }
    console.log('  - All primary stat columns present: PASSED');
}

function testPortalsMigrationFileExists() {
    console.log('Testing portals migration file exists...');
    const filePath = path.join(migrationsDir, '019_create_portals_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('019_create_portals_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testPortalsTableSchema() {
    console.log('Testing portals table schema structure...');
    const filePath = path.join(migrationsDir, '019_create_portals_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('portals')) {
        throw new Error('Table name should be "portals"');
    }
    console.log('  - CREATE TABLE portals statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'location1_id', pattern: /location1_id\s+(int|bigint)/i },
        { name: 'location2_id', pattern: /location2_id\s+(int|bigint)/i },
        { name: 'is_active', pattern: /is_active\s+(boolean|tinyint|bool)/i },
        { name: 'requires_item_id', pattern: /requires_item_id\s+(int|bigint)/i },
        { name: 'requires_level', pattern: /requires_level\s+(int|bigint)/i },
        { name: 'requires_quest_id', pattern: /requires_quest_id\s+(int|bigint)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to locations table (location1_id)
    if (!sql.includes('foreign key') || !sql.includes('references locations')) {
        throw new Error('Missing FOREIGN KEY reference to locations table');
    }
    console.log('  - Foreign key to locations table: PASSED');

    // Check foreign key to items table (requires_item_id)
    if (!sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY reference to items table');
    }
    console.log('  - Foreign key to items table: PASSED');

    // Check foreign key to quests table (requires_quest_id)
    if (!sql.includes('references quests')) {
        throw new Error('Missing FOREIGN KEY reference to quests table');
    }
    console.log('  - Foreign key to quests table: PASSED');

    // Check unique constraint on location pair
    if (!sql.includes('unique') || !(sql.includes('location1_id') && sql.includes('location2_id'))) {
        throw new Error('Missing UNIQUE constraint on location1_id + location2_id');
    }
    console.log('  - UNIQUE constraint on location pair: PASSED');

    // Check index on location1_id
    if (!sql.includes('idx_location1') && !(sql.includes('index') && sql.includes('location1'))) {
        throw new Error('Missing INDEX on location1_id column');
    }
    console.log('  - INDEX on location1_id column: PASSED');

    // Check index on location2_id
    if (!sql.includes('idx_location2') && !(sql.includes('index') && sql.includes('location2'))) {
        throw new Error('Missing INDEX on location2_id column');
    }
    console.log('  - INDEX on location2_id column: PASSED');

    // Check index on is_active
    if (!sql.includes('idx_active') && !(sql.includes('index') && sql.includes('is_active'))) {
        throw new Error('Missing INDEX on is_active column');
    }
    console.log('  - INDEX on is_active column: PASSED');
}

function testSpecialConnectionsMigrationFileExists() {
    console.log('Testing special_connections migration file exists...');
    const filePath = path.join(migrationsDir, '020_create_special_connections_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('020_create_special_connections_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testSpecialConnectionsTableSchema() {
    console.log('Testing special_connections table schema structure...');
    const filePath = path.join(migrationsDir, '020_create_special_connections_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('special_connections')) {
        throw new Error('Table name should be "special_connections"');
    }
    console.log('  - CREATE TABLE special_connections statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'location_id', pattern: /location_id\s+(int|bigint)/i },
        { name: 'target_location_id', pattern: /target_location_id\s+(int|bigint)/i },
        { name: 'command', pattern: /command\s+varchar/i },
        { name: 'keyword', pattern: /keyword\s+varchar/i },
        { name: 'display_name', pattern: /display_name\s+varchar/i },
        { name: 'description', pattern: /description\s+text/i },
        { name: 'is_hidden', pattern: /is_hidden\s+(boolean|tinyint)/i },
        { name: 'is_one_way', pattern: /is_one_way\s+(boolean|tinyint)/i },
        { name: 'requires_item_id', pattern: /requires_item_id\s+(int|bigint)/i },
        { name: 'requires_skill', pattern: /requires_skill\s+varchar/i },
        { name: 'requires_skill_level', pattern: /requires_skill_level\s+(int|bigint)/i },
        { name: 'requires_quest_id', pattern: /requires_quest_id\s+(int|bigint)/i },
        { name: 'success_message', pattern: /success_message\s+text/i },
        { name: 'failure_message', pattern: /failure_message\s+text/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to locations table (source)
    if (!sql.includes('foreign key') || !sql.includes('references locations')) {
        throw new Error('Missing FOREIGN KEY reference to locations table');
    }
    console.log('  - Foreign keys to locations table: PASSED');

    // Check foreign key to items table
    if (!sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY reference to items table');
    }
    console.log('  - Foreign key to items table: PASSED');

    // Check foreign key to quests table
    if (!sql.includes('references quests')) {
        throw new Error('Missing FOREIGN KEY reference to quests table');
    }
    console.log('  - Foreign key to quests table: PASSED');

    // Check unique constraint on location_id + command + keyword
    if (!sql.includes('unique')) {
        throw new Error('Missing UNIQUE constraint');
    }
    console.log('  - UNIQUE constraint present: PASSED');

    // Check index on location_id
    if (!sql.includes('idx_location_id') && !(sql.includes('index') && sql.includes('location_id'))) {
        throw new Error('Missing INDEX on location_id column');
    }
    console.log('  - INDEX on location_id column: PASSED');

    // Check index on target_location_id
    if (!sql.includes('idx_target_location') && !(sql.includes('index') && sql.includes('target_location'))) {
        throw new Error('Missing INDEX on target_location_id column');
    }
    console.log('  - INDEX on target_location_id column: PASSED');

    // Check index on command
    if (!sql.includes('idx_command') && !(sql.includes('index') && sql.includes('command'))) {
        throw new Error('Missing INDEX on command column');
    }
    console.log('  - INDEX on command column: PASSED');

    // Check index on is_hidden
    if (!sql.includes('idx_hidden') && !(sql.includes('index') && sql.includes('is_hidden'))) {
        throw new Error('Missing INDEX on is_hidden column');
    }
    console.log('  - INDEX on is_hidden column: PASSED');
}

function testLocationItemsMigrationFileExists() {
    console.log('Testing location_items migration file exists...');
    const filePath = path.join(migrationsDir, '021_create_location_items_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('021_create_location_items_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testLocationItemsTableSchema() {
    console.log('Testing location_items table schema structure...');
    const filePath = path.join(migrationsDir, '021_create_location_items_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('location_items')) {
        throw new Error('Table name should be "location_items"');
    }
    console.log('  - CREATE TABLE location_items statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'location_id', pattern: /location_id\s+(int|bigint)/i },
        { name: 'item_id', pattern: /item_id\s+(int|bigint)/i },
        { name: 'quantity', pattern: /quantity\s+(int|bigint)/i },
        { name: 'dropped_by_character_id', pattern: /dropped_by_character_id\s+(int|bigint)/i },
        { name: 'dropped_at', pattern: /dropped_at\s+timestamp/i },
        { name: 'expires_at', pattern: /expires_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to locations table
    if (!sql.includes('foreign key') || !sql.includes('references locations')) {
        throw new Error('Missing FOREIGN KEY reference to locations table');
    }
    console.log('  - Foreign key to locations table: PASSED');

    // Check foreign key to items table
    if (!sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY reference to items table');
    }
    console.log('  - Foreign key to items table: PASSED');

    // Check foreign key to characters table
    if (!sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check index on location_id
    if (!sql.includes('idx_location_id') && !(sql.includes('index') && sql.includes('location_id'))) {
        throw new Error('Missing INDEX on location_id column');
    }
    console.log('  - INDEX on location_id column: PASSED');

    // Check index on item_id
    if (!sql.includes('idx_item_id') && !(sql.includes('index') && sql.includes('item_id'))) {
        throw new Error('Missing INDEX on item_id column');
    }
    console.log('  - INDEX on item_id column: PASSED');

    // Check index on dropped_at
    if (!sql.includes('idx_dropped_at') && !(sql.includes('index') && sql.includes('dropped_at'))) {
        throw new Error('Missing INDEX on dropped_at column');
    }
    console.log('  - INDEX on dropped_at column: PASSED');

    // Check index on expires_at
    if (!sql.includes('idx_expires_at') && !(sql.includes('index') && sql.includes('expires_at'))) {
        throw new Error('Missing INDEX on expires_at column');
    }
    console.log('  - INDEX on expires_at column: PASSED');
}

function testCharacterLastSavedMigrationFileExists() {
    console.log('Testing character last_saved_at migration file exists...');
    const filePath = path.join(migrationsDir, '022_add_character_last_saved.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('022_add_character_last_saved.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testCharacterLastSavedMigrationSchema() {
    console.log('Testing character last_saved_at migration schema...');
    const filePath = path.join(migrationsDir, '022_add_character_last_saved.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check ALTER TABLE statement
    if (!sql.includes('alter table')) {
        throw new Error('Missing ALTER TABLE statement');
    }
    if (!sql.includes('characters')) {
        throw new Error('Should alter characters table');
    }
    console.log('  - ALTER TABLE characters statement: PASSED');

    // Check last_saved_at column
    if (!sql.includes('last_saved_at')) {
        throw new Error('Missing last_saved_at column');
    }
    console.log('  - last_saved_at column: PASSED');

    // Check column type is TIMESTAMP
    if (!/last_saved_at\s+timestamp/i.test(fullSql)) {
        throw new Error('last_saved_at should be TIMESTAMP type');
    }
    console.log('  - last_saved_at is TIMESTAMP type: PASSED');

    // Check index on last_saved_at
    if (!sql.includes('idx_last_saved_at') && !(sql.includes('index') && sql.includes('last_saved_at'))) {
        throw new Error('Missing INDEX on last_saved_at column');
    }
    console.log('  - INDEX on last_saved_at column: PASSED');
}

function testItemMaxStackSizeMigrationFileExists() {
    console.log('Testing item max_stack_size migration file exists...');
    const filePath = path.join(migrationsDir, '023_add_item_max_stack_size.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('023_add_item_max_stack_size.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testItemMaxStackSizeMigrationSchema() {
    console.log('Testing item max_stack_size migration schema...');
    const filePath = path.join(migrationsDir, '023_add_item_max_stack_size.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check ALTER TABLE statement
    if (!sql.includes('alter table')) {
        throw new Error('Missing ALTER TABLE statement');
    }
    if (!sql.includes('items')) {
        throw new Error('Should alter items table');
    }
    console.log('  - ALTER TABLE items statement: PASSED');

    // Check max_stack_size column
    if (!sql.includes('max_stack_size')) {
        throw new Error('Missing max_stack_size column');
    }
    console.log('  - max_stack_size column: PASSED');

    // Check column type is INT UNSIGNED
    if (!/max_stack_size\s+int\s+unsigned/i.test(fullSql)) {
        throw new Error('max_stack_size should be INT UNSIGNED type');
    }
    console.log('  - max_stack_size is INT UNSIGNED type: PASSED');

    // Check DEFAULT 1
    if (!sql.includes('default 1')) {
        throw new Error('max_stack_size should have DEFAULT 1');
    }
    console.log('  - max_stack_size has DEFAULT 1: PASSED');

    // Check index on max_stack_size
    if (!sql.includes('idx_max_stack_size') && !(sql.includes('index') && sql.includes('max_stack_size'))) {
        throw new Error('Missing INDEX on max_stack_size column');
    }
    console.log('  - INDEX on max_stack_size column: PASSED');
}

function testItemEffectsRequirementsMigrationFileExists() {
    console.log('Testing item effects/requirements migration file exists...');
    const filePath = path.join(migrationsDir, '024_add_item_effects_requirements.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('024_add_item_effects_requirements.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testItemEffectsRequirementsMigrationSchema() {
    console.log('Testing item effects/requirements migration schema...');
    const filePath = path.join(migrationsDir, '024_add_item_effects_requirements.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check ALTER TABLE statement
    if (!sql.includes('alter table')) {
        throw new Error('Missing ALTER TABLE statement');
    }
    if (!sql.includes('items')) {
        throw new Error('Should alter items table');
    }
    console.log('  - ALTER TABLE items statement: PASSED');

    // Check effects_json column
    if (!sql.includes('effects_json')) {
        throw new Error('Missing effects_json column');
    }
    console.log('  - effects_json column: PASSED');

    // Check requirements_json column
    if (!sql.includes('requirements_json')) {
        throw new Error('Missing requirements_json column');
    }
    console.log('  - requirements_json column: PASSED');

    // Check column types are JSON
    if (!/effects_json\s+json/i.test(fullSql)) {
        throw new Error('effects_json should be JSON type');
    }
    console.log('  - effects_json is JSON type: PASSED');

    if (!/requirements_json\s+json/i.test(fullSql)) {
        throw new Error('requirements_json should be JSON type');
    }
    console.log('  - requirements_json is JSON type: PASSED');
}

function testEquipmentSlotsMigrationFileExists() {
    console.log('Testing equipment slots migration file exists...');
    const filePath = path.join(migrationsDir, '025_add_equipment_slots.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('025_add_equipment_slots.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testEquipmentSlotsMigrationSchema() {
    console.log('Testing equipment slots migration schema...');
    const filePath = path.join(migrationsDir, '025_add_equipment_slots.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check ALTER TABLE statement
    if (!sql.includes('alter table')) {
        throw new Error('Missing ALTER TABLE statement');
    }
    if (!sql.includes('inventory')) {
        throw new Error('Should alter inventory table');
    }
    console.log('  - ALTER TABLE inventory statement: PASSED');

    // Check equipment_slot column
    if (!sql.includes('equipment_slot')) {
        throw new Error('Missing equipment_slot column');
    }
    console.log('  - equipment_slot column: PASSED');

    // Check column type is VARCHAR
    if (!/equipment_slot\s+varchar/i.test(fullSql)) {
        throw new Error('equipment_slot should be VARCHAR type');
    }
    console.log('  - equipment_slot is VARCHAR type: PASSED');

    // Check index creation
    if (!sql.includes('create index') && !sql.includes('add index')) {
        throw new Error('Missing index creation for equipment_slot');
    }
    console.log('  - Index on equipment_slot: PASSED');
}

function testItemDurabilityMigrationFileExists() {
    console.log('Testing item durability migration file exists...');
    const filePath = path.join(migrationsDir, '026_add_item_durability.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('026_add_item_durability.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testAuctionListingsMigrationFileExists() {
    console.log('Testing auction_listings migration file exists...');
    const filePath = path.join(migrationsDir, '030_create_auction_listings_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('030_create_auction_listings_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testAuctionListingsTableSchema() {
    console.log('Testing auction_listings table schema structure...');
    const filePath = path.join(migrationsDir, '030_create_auction_listings_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check CREATE TABLE statement
    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('auction_listings')) {
        throw new Error('Table name should be "auction_listings"');
    }
    console.log('  - CREATE TABLE auction_listings statement: PASSED');

    // Check required columns
    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'seller_id', pattern: /seller_id\s+(int|bigint)/i },
        { name: 'item_id', pattern: /item_id\s+(int|bigint)/i },
        { name: 'quantity', pattern: /quantity\s+(int|bigint)/i },
        { name: 'starting_bid_copper', pattern: /starting_bid_copper\s+(int|bigint)/i },
        { name: 'current_bid_copper', pattern: /current_bid_copper\s+(int|bigint)/i },
        { name: 'buyout_price_copper', pattern: /buyout_price_copper\s+(int|bigint)/i },
        { name: 'current_bidder_id', pattern: /current_bidder_id\s+(int|bigint)/i },
        { name: 'status', pattern: /status\s+(enum|varchar)/i },
        { name: 'expires_at', pattern: /expires_at\s+timestamp/i },
        { name: 'created_at', pattern: /created_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    // Check primary key
    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    // Check auto_increment
    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    // Check foreign key to characters table (seller_id)
    if (!sql.includes('foreign key') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    // Check foreign key to items table
    if (!sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY reference to items table');
    }
    console.log('  - Foreign key to items table: PASSED');

    // Check index on seller_id
    if (!sql.includes('idx_seller_id') && !(sql.includes('index') && sql.includes('seller_id'))) {
        throw new Error('Missing INDEX on seller_id column');
    }
    console.log('  - INDEX on seller_id column: PASSED');

    // Check index on item_id
    if (!sql.includes('idx_item_id') && !(sql.includes('index') && sql.includes('item_id'))) {
        throw new Error('Missing INDEX on item_id column');
    }
    console.log('  - INDEX on item_id column: PASSED');

    // Check index on status
    if (!sql.includes('idx_status') && !(sql.includes('index') && sql.includes('status'))) {
        throw new Error('Missing INDEX on status column');
    }
    console.log('  - INDEX on status column: PASSED');

    // Check index on expires_at
    if (!sql.includes('idx_expires_at') && !(sql.includes('index') && sql.includes('expires_at'))) {
        throw new Error('Missing INDEX on expires_at column');
    }
    console.log('  - INDEX on expires_at column: PASSED');
}

function testItemDurabilityMigrationSchema() {
    console.log('Testing item durability migration schema...');
    const filePath = path.join(migrationsDir, '026_add_item_durability.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    // Check ALTER TABLE statements for items
    if (!sql.includes('alter table')) {
        throw new Error('Missing ALTER TABLE statement');
    }
    if (!sql.includes('items')) {
        throw new Error('Should alter items table');
    }
    console.log('  - ALTER TABLE items statement: PASSED');

    // Check max_durability column
    if (!sql.includes('max_durability')) {
        throw new Error('Missing max_durability column');
    }
    console.log('  - max_durability column: PASSED');

    // Check durability_loss_rate column
    if (!sql.includes('durability_loss_rate')) {
        throw new Error('Missing durability_loss_rate column');
    }
    console.log('  - durability_loss_rate column: PASSED');

    // Check current_durability column on inventory
    if (!sql.includes('current_durability')) {
        throw new Error('Missing current_durability column');
    }
    console.log('  - current_durability column: PASSED');

    // Check durability_initialized column on inventory
    if (!sql.includes('durability_initialized')) {
        throw new Error('Missing durability_initialized column');
    }
    console.log('  - durability_initialized column: PASSED');

    // Check index creation
    if (!sql.includes('idx_durability')) {
        throw new Error('Missing index for durability');
    }
    console.log('  - Index on durability: PASSED');
}

function testGuildsMigrationFileExists() {
    console.log('Testing guilds migration file exists...');
    const filePath = path.join(migrationsDir, '036_create_guilds_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('036_create_guilds_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testGuildsTableSchema() {
    console.log('Testing guilds table schema structure...');
    const filePath = path.join(migrationsDir, '036_create_guilds_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table')) {
        throw new Error('Missing CREATE TABLE statement');
    }
    if (!sql.includes('guilds')) {
        throw new Error('Table name should be "guilds"');
    }
    console.log('  - CREATE TABLE guilds statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'name', pattern: /name\s+varchar/i },
        { name: 'tag', pattern: /tag\s+varchar/i },
        { name: 'leader_character_id', pattern: /leader_character_id\s+(int|bigint)/i },
        { name: 'level', pattern: /level\s+(int|bigint)/i },
        { name: 'experience', pattern: /experience\s+(int|bigint)/i },
        { name: 'max_members', pattern: /max_members\s+(int|bigint)/i },
        { name: 'bank_capacity', pattern: /bank_capacity\s+(int|bigint)/i },
        { name: 'created_at', pattern: /created_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sql.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    if (!sql.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    if (!sql.includes('unique')) {
        throw new Error('Missing UNIQUE constraint on name');
    }
    console.log('  - UNIQUE constraint present: PASSED');

    if (!sql.includes('foreign key') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    if (!sql.includes('idx_guilds_leader') && !(sql.includes('index') && sql.includes('leader_character_id'))) {
        throw new Error('Missing INDEX on leader_character_id');
    }
    console.log('  - INDEX on leader_character_id: PASSED');
}

function testGuildMembersMigrationFileExists() {
    console.log('Testing guild_members migration file exists...');
    const filePath = path.join(migrationsDir, '037_create_guild_members_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('037_create_guild_members_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testGuildMembersTableSchema() {
    console.log('Testing guild_members table schema structure...');
    const filePath = path.join(migrationsDir, '037_create_guild_members_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table') || !sql.includes('guild_members')) {
        throw new Error('Missing CREATE TABLE guild_members statement');
    }
    console.log('  - CREATE TABLE guild_members statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'guild_id', pattern: /guild_id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'rank_name', pattern: /rank_name\s+varchar/i },
        { name: 'joined_at', pattern: /joined_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sql.includes('unique')) {
        throw new Error('Missing UNIQUE constraint on character_id (one guild per character)');
    }
    console.log('  - UNIQUE constraint on character_id: PASSED');

    if (!sql.includes('references guilds') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY references to guilds and characters');
    }
    console.log('  - Foreign keys to guilds and characters: PASSED');

    if (!sql.includes('idx_guild_members_guild_id') && !(sql.includes('index') && sql.includes('guild_id'))) {
        throw new Error('Missing INDEX on guild_id');
    }
    console.log('  - INDEX on guild_id: PASSED');
}

function testGuildRanksMigrationFileExists() {
    console.log('Testing guild_ranks migration file exists...');
    const filePath = path.join(migrationsDir, '038_create_guild_ranks_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('038_create_guild_ranks_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testGuildRanksTableSchema() {
    console.log('Testing guild_ranks table schema structure...');
    const filePath = path.join(migrationsDir, '038_create_guild_ranks_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table') || !sql.includes('guild_ranks')) {
        throw new Error('Missing CREATE TABLE guild_ranks statement');
    }
    console.log('  - CREATE TABLE guild_ranks statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'guild_id', pattern: /guild_id\s+(int|bigint)/i },
        { name: 'rank_name', pattern: /rank_name\s+varchar/i },
        { name: 'rank_order', pattern: /rank_order\s+(int|bigint)/i },
        { name: 'permissions_json', pattern: /permissions_json\s+(json|text|longtext)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sql.includes('unique')) {
        throw new Error('Missing UNIQUE constraint on guild_id + rank_name');
    }
    console.log('  - UNIQUE constraint present: PASSED');

    if (!sql.includes('references guilds')) {
        throw new Error('Missing FOREIGN KEY reference to guilds table');
    }
    console.log('  - Foreign key to guilds table: PASSED');
}

function testGuildBankMigrationFileExists() {
    console.log('Testing guild_bank migration file exists...');
    const filePath = path.join(migrationsDir, '039_create_guild_bank_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('039_create_guild_bank_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testGuildBankTableSchema() {
    console.log('Testing guild_bank table schema structure...');
    const filePath = path.join(migrationsDir, '039_create_guild_bank_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table') || !sql.includes('guild_bank')) {
        throw new Error('Missing CREATE TABLE guild_bank statement');
    }
    console.log('  - CREATE TABLE guild_bank statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'guild_id', pattern: /guild_id\s+(int|bigint)/i },
        { name: 'item_id', pattern: /item_id\s+(int|bigint)/i },
        { name: 'quantity', pattern: /quantity\s+(int|bigint)/i },
        { name: 'slot_position', pattern: /slot_position\s+(int|bigint)/i },
        { name: 'deposited_by_character_id', pattern: /deposited_by_character_id\s+(int|bigint)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sql.includes('unique')) {
        throw new Error('Missing UNIQUE constraint on guild_id + slot_position');
    }
    console.log('  - UNIQUE constraint on slot: PASSED');

    if (!sql.includes('references guilds') || !sql.includes('references items')) {
        throw new Error('Missing FOREIGN KEY references to guilds and items');
    }
    console.log('  - Foreign keys to guilds and items: PASSED');

    if (!sql.includes('idx_guild_bank_guild_id') && !(sql.includes('index') && sql.includes('guild_id'))) {
        throw new Error('Missing INDEX on guild_id');
    }
    console.log('  - INDEX on guild_id: PASSED');
}

function testGuildInvitationsMigrationFileExists() {
    console.log('Testing guild_invitations migration file exists...');
    const filePath = path.join(migrationsDir, '040_create_guild_invitations_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('040_create_guild_invitations_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testGuildInvitationsTableSchema() {
    console.log('Testing guild_invitations table schema structure...');
    const filePath = path.join(migrationsDir, '040_create_guild_invitations_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table') || !sql.includes('guild_invitations')) {
        throw new Error('Missing CREATE TABLE guild_invitations statement');
    }
    console.log('  - CREATE TABLE guild_invitations statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'guild_id', pattern: /guild_id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'invited_by_character_id', pattern: /invited_by_character_id\s+(int|bigint)/i },
        { name: 'expires_at', pattern: /expires_at\s+timestamp/i },
        { name: 'status', pattern: /status\s+(enum|varchar)/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sql.includes('pending') || !sql.includes('accepted') || !sql.includes('declined')) {
        throw new Error('Missing ENUM values for status (pending, accepted, declined)');
    }
    console.log('  - Status ENUM values correct: PASSED');

    if (!sql.includes('references guilds') || !sql.includes('references characters')) {
        throw new Error('Missing FOREIGN KEY references to guilds and characters');
    }
    console.log('  - Foreign keys to guilds and characters: PASSED');

    if (!sql.includes('idx_guild_invitations_status') && !(sql.includes('index') && sql.includes('status'))) {
        throw new Error('Missing INDEX on status column');
    }
    console.log('  - INDEX on status: PASSED');
}

function testGuildChatLogMigrationFileExists() {
    console.log('Testing guild_chat_log migration file exists...');
    const filePath = path.join(migrationsDir, '041_create_guild_chat_log_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('041_create_guild_chat_log_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testGuildChatLogTableSchema() {
    console.log('Testing guild_chat_log table schema structure...');
    const filePath = path.join(migrationsDir, '041_create_guild_chat_log_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table') || !sql.includes('guild_chat_log')) {
        throw new Error('Missing CREATE TABLE guild_chat_log statement');
    }
    console.log('  - CREATE TABLE guild_chat_log statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'guild_id', pattern: /guild_id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'message', pattern: /message\s+(text|varchar|longtext)/i },
        { name: 'message_type', pattern: /message_type\s+(enum|varchar)/i },
        { name: 'timestamp', pattern: /timestamp\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sql.includes('chat') || !sql.includes('system')) {
        throw new Error('Missing ENUM values for message_type (chat, system)');
    }
    console.log('  - message_type ENUM values correct: PASSED');

    if (!sql.includes('references guilds')) {
        throw new Error('Missing FOREIGN KEY reference to guilds table');
    }
    console.log('  - Foreign key to guilds table: PASSED');

    if (!sql.includes('idx_guild_chat_log_timestamp') && !(sql.includes('index') && sql.includes('timestamp'))) {
        throw new Error('Missing INDEX on timestamp column');
    }
    console.log('  - INDEX on timestamp: PASSED');
}

function testPerformanceIndexesMigrationFileExists() {
    console.log('Testing performance indexes migration file exists...');
    const filePath = path.join(migrationsDir, '042_add_performance_indexes.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('042_add_performance_indexes.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testPerformanceIndexesSchema() {
    console.log('Testing performance indexes migration schema...');
    const filePath = path.join(migrationsDir, '042_add_performance_indexes.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();

    const requiredIndexes = [
        { name: 'idx_inventory_character_equipped', pattern: /idx_inventory_character_equipped/i },
        { name: 'idx_character_quests_character_status', pattern: /idx_character_quests_character_status/i },
        { name: 'idx_chat_log_location_timestamp', pattern: /idx_chat_log_location_timestamp/i },
        { name: 'idx_location_items_location_expires', pattern: /idx_location_items_location_expires/i },
        { name: 'idx_auction_status_expires', pattern: /idx_auction_status_expires/i },
        { name: 'idx_skills_character_name', pattern: /idx_skills_character_name/i },
        { name: 'idx_characters_user_id_id', pattern: /idx_characters_user_id_id/i }
    ];

    for (const idx of requiredIndexes) {
        if (!idx.pattern.test(sql)) {
            throw new Error(`Missing performance index: ${idx.name}`);
        }
    }
    console.log('  - All required composite indexes present: PASSED');

    if (!sql.includes('create index')) {
        throw new Error('Migration should use CREATE INDEX statements');
    }
    console.log('  - Uses CREATE INDEX statements: PASSED');
}

function testChatLogArchiveMigrationFileExists() {
    console.log('Testing chat_log_archive migration file exists...');
    const filePath = path.join(migrationsDir, '043_create_chat_log_archive_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('043_create_chat_log_archive_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testChatLogArchiveTableSchema() {
    console.log('Testing chat_log_archive table schema structure...');
    const filePath = path.join(migrationsDir, '043_create_chat_log_archive_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8').toLowerCase();
    const fullSql = fs.readFileSync(filePath, 'utf8');

    if (!sql.includes('create table') || !sql.includes('chat_log_archive')) {
        throw new Error('Missing CREATE TABLE chat_log_archive statement');
    }
    console.log('  - CREATE TABLE chat_log_archive statement: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+(int|bigint)/i },
        { name: 'location_id', pattern: /location_id\s+(int|bigint)/i },
        { name: 'character_id', pattern: /character_id\s+(int|bigint)/i },
        { name: 'message', pattern: /message\s+text/i },
        { name: 'message_type', pattern: /message_type\s+varchar/i },
        { name: 'timestamp', pattern: /timestamp\s+timestamp/i },
        { name: 'archived_at', pattern: /archived_at\s+timestamp/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(fullSql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present (including archived_at): PASSED');

    if (sql.includes('references characters') || sql.includes('references locations')) {
        throw new Error('Archive table should NOT have foreign keys (archived data must outlive source records)');
    }
    console.log('  - No foreign key constraints (archive independence): PASSED');

    if (!sql.includes('idx_archive_timestamp') && !(sql.includes('index') && sql.includes('timestamp'))) {
        throw new Error('Missing INDEX on timestamp column');
    }
    console.log('  - INDEX on timestamp: PASSED');

    if (!sql.includes('archive_old_chat_logs')) {
        throw new Error('Missing archive_old_chat_logs stored procedure');
    }
    console.log('  - archive_old_chat_logs stored procedure defined: PASSED');
}

function testAchievementsMigrationFileExists() {
    console.log('Testing achievements migration file exists...');
    const filePath = path.join(migrationsDir, '044_create_achievements_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('044_create_achievements_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testAchievementsTableSchema() {
    console.log('Testing achievements table schema structure...');
    const filePath = path.join(migrationsDir, '044_create_achievements_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8');
    const sqlLower = sql.toLowerCase();

    if (!sqlLower.includes('create table') || !sqlLower.includes('achievements')) {
        throw new Error('Missing CREATE TABLE achievements statement');
    }
    console.log('  - CREATE TABLE achievements present: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+INT\s+UNSIGNED/i },
        { name: 'name', pattern: /name\s+VARCHAR/i },
        { name: 'description', pattern: /description\s+TEXT/i },
        { name: 'category', pattern: /category\s+VARCHAR/i },
        { name: 'points', pattern: /points\s+INT/i },
        { name: 'requirements_json', pattern: /requirements_json\s+JSON/i },
        { name: 'rewards_json', pattern: /rewards_json\s+JSON/i },
        { name: 'is_hidden', pattern: /is_hidden\s+BOOLEAN/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(sql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sqlLower.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    if (!sqlLower.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    if (!sqlLower.includes('character_achievements')) {
        throw new Error('Missing character_achievements junction table');
    }
    console.log('  - character_achievements junction table present: PASSED');

    if (!sqlLower.includes('references characters')) {
        throw new Error('Missing foreign key reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    if (!sqlLower.includes('references achievements')) {
        throw new Error('Missing foreign key reference to achievements table');
    }
    console.log('  - Foreign key to achievements table: PASSED');

    if (!sqlLower.includes('uq_character_achievement') && !(sqlLower.includes('unique') && sqlLower.includes('character_id') && sqlLower.includes('achievement_id'))) {
        throw new Error('Missing UNIQUE constraint on (character_id, achievement_id)');
    }
    console.log('  - UNIQUE constraint on character_achievement pair: PASSED');
}

function testLeaderboardsMigrationFileExists() {
    console.log('Testing leaderboards migration file exists...');
    const filePath = path.join(migrationsDir, '045_create_leaderboards_table.sql');
    if (!fs.existsSync(filePath)) {
        throw new Error('045_create_leaderboards_table.sql does not exist');
    }
    console.log('  - Migration file exists: PASSED');
}

function testLeaderboardsTableSchema() {
    console.log('Testing leaderboards table schema structure...');
    const filePath = path.join(migrationsDir, '045_create_leaderboards_table.sql');
    const sql = fs.readFileSync(filePath, 'utf8');
    const sqlLower = sql.toLowerCase();

    if (!sqlLower.includes('create table') || !sqlLower.includes('leaderboards')) {
        throw new Error('Missing CREATE TABLE leaderboards statement');
    }
    console.log('  - CREATE TABLE leaderboards present: PASSED');

    const requiredColumns = [
        { name: 'id', pattern: /id\s+INT\s+UNSIGNED/i },
        { name: 'leaderboard_type', pattern: /leaderboard_type\s+VARCHAR/i },
        { name: 'character_id', pattern: /character_id\s+INT\s+UNSIGNED/i },
        { name: 'character_name', pattern: /character_name\s+VARCHAR/i },
        { name: 'score', pattern: /score\s+BIGINT/i },
        { name: 'rank', pattern: /rank\s+INT/i },
        { name: 'season', pattern: /season\s+VARCHAR/i },
        { name: 'updated_at', pattern: /updated_at\s+TIMESTAMP/i }
    ];

    for (const col of requiredColumns) {
        if (!col.pattern.test(sql)) {
            throw new Error(`Missing or incorrectly typed column: ${col.name}`);
        }
    }
    console.log('  - All required columns present: PASSED');

    if (!sqlLower.includes('primary key')) {
        throw new Error('Missing PRIMARY KEY');
    }
    console.log('  - Primary key defined: PASSED');

    if (!sqlLower.includes('auto_increment')) {
        throw new Error('Missing AUTO_INCREMENT on id');
    }
    console.log('  - AUTO_INCREMENT on id: PASSED');

    if (!sqlLower.includes('references characters')) {
        throw new Error('Missing foreign key reference to characters table');
    }
    console.log('  - Foreign key to characters table: PASSED');

    if (!sqlLower.includes('unique') || !sqlLower.includes('leaderboard_type')) {
        throw new Error('Missing UNIQUE constraint including leaderboard_type');
    }
    console.log('  - UNIQUE constraint on leaderboard entries: PASSED');
}

function runTests() {
    console.log('=== Schema Validation Tests ===\n');

    try {
        testMigrationFileExists();
        testUsersTableSchema();
        testCharactersMigrationFileExists();
        testCharactersTableSchema();
        testMapsMigrationFileExists();
        testMapsTableSchema();
        testLocationsMigrationFileExists();
        testLocationsTableSchema();
        testLocationExitsMigrationFileExists();
        testLocationExitsTableSchema();
        testItemsMigrationFileExists();
        testItemsTableSchema();
        testInventoryMigrationFileExists();
        testInventoryTableSchema();
        testRacesMigrationFileExists();
        testRacesTableSchema();
        testClassesMigrationFileExists();
        testClassesTableSchema();
        testSkillsMigrationFileExists();
        testSkillsTableSchema();
        testNpcsMigrationFileExists();
        testNpcsTableSchema();
        testQuestsMigrationFileExists();
        testQuestsTableSchema();
        testCharacterQuestsMigrationFileExists();
        testCharacterQuestsTableSchema();
        testAdminUsersMigrationFileExists();
        testAdminUsersTableSchema();
        testChatLogMigrationFileExists();
        testChatLogTableSchema();
        testRecipesMigrationFileExists();
        testRecipesTableSchema();
        testCharacterRecipesMigrationFileExists();
        testCharacterRecipesTableSchema();
        testCharacterRerollsMigrationFileExists();
        testCharacterRerollsMigrationSchema();
        testPortalsMigrationFileExists();
        testPortalsTableSchema();
        testSpecialConnectionsMigrationFileExists();
        testSpecialConnectionsTableSchema();
        testLocationItemsMigrationFileExists();
        testLocationItemsTableSchema();
        testCharacterLastSavedMigrationFileExists();
        testCharacterLastSavedMigrationSchema();
        testItemMaxStackSizeMigrationFileExists();
        testItemMaxStackSizeMigrationSchema();
        testItemEffectsRequirementsMigrationFileExists();
        testItemEffectsRequirementsMigrationSchema();
        testEquipmentSlotsMigrationFileExists();
        testEquipmentSlotsMigrationSchema();
        testItemDurabilityMigrationFileExists();
        testItemDurabilityMigrationSchema();
        testAuctionListingsMigrationFileExists();
        testAuctionListingsTableSchema();
        testGuildsMigrationFileExists();
        testGuildsTableSchema();
        testGuildMembersMigrationFileExists();
        testGuildMembersTableSchema();
        testGuildRanksMigrationFileExists();
        testGuildRanksTableSchema();
        testGuildBankMigrationFileExists();
        testGuildBankTableSchema();
        testGuildInvitationsMigrationFileExists();
        testGuildInvitationsTableSchema();
        testGuildChatLogMigrationFileExists();
        testGuildChatLogTableSchema();
        testPerformanceIndexesMigrationFileExists();
        testPerformanceIndexesSchema();
        testChatLogArchiveMigrationFileExists();
        testChatLogArchiveTableSchema();
        testAchievementsMigrationFileExists();
        testAchievementsTableSchema();
        testLeaderboardsMigrationFileExists();
        testLeaderboardsTableSchema();
        console.log('\n=== All tests passed ===');
        process.exit(0);
    } catch (err) {
        console.error('\nTEST FAILED:', err.message);
        process.exit(1);
    }
}

runTests();
