/**
 * Database Migration Runner
 * Applies SQL migrations from the migrations directory
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const migrationsDir = path.join(__dirname, 'migrations');

async function runMigrations() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'zork_mmorpg',
        multipleStatements: true
    });

    console.log('Connected to database');

    // Create migrations tracking table if not exists
    await connection.execute(`
        CREATE TABLE IF NOT EXISTS _migrations (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL UNIQUE,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Get list of applied migrations
    const [appliedMigrations] = await connection.query('SELECT name FROM _migrations');
    const appliedSet = new Set(appliedMigrations.map(m => m.name));

    // Get migration files sorted by name
    const migrationFiles = fs.readdirSync(migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort();

    for (const file of migrationFiles) {
        if (appliedSet.has(file)) {
            console.log(`Skipping already applied: ${file}`);
            continue;
        }

        console.log(`Applying migration: ${file}`);
        const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');

        try {
            await connection.query(sql);
            await connection.execute('INSERT INTO _migrations (name) VALUES (?)', [file]);
            console.log(`Successfully applied: ${file}`);
        } catch (err) {
            console.error(`Failed to apply ${file}:`, err.message);
            process.exit(1);
        }
    }

    console.log('All migrations complete');
    await connection.end();
}

runMigrations().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
