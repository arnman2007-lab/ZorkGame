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

function runTests() {
    console.log('=== Schema Validation Tests ===\n');

    try {
        testMigrationFileExists();
        testUsersTableSchema();
        console.log('\n=== All tests passed ===');
        process.exit(0);
    } catch (err) {
        console.error('\nTEST FAILED:', err.message);
        process.exit(1);
    }
}

runTests();
