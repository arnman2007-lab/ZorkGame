/**
 * Database Migration Scripts
 * Production-ready migration management for deployment
 * Supports: status check, dry-run, rollback, environment validation
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const SEEDS_DIR = path.join(__dirname, 'seeds');

/**
 * Get database connection from config or env
 */
async function createConnection(config = {}) {
    const dbConfig = {
        host: config.host || process.env.DB_HOST || 'localhost',
        user: config.user || process.env.DB_USER || 'root',
        password: config.password || process.env.DB_PASSWORD || '',
        database: config.database || process.env.DB_NAME || 'zork_mmorpg',
        multipleStatements: true
    };
    return mysql.createConnection(dbConfig);
}

/**
 * Ensure _migrations tracking table exists
 */
async function ensureMigrationsTable(connection) {
    await connection.execute(`
        CREATE TABLE IF NOT EXISTS _migrations (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL UNIQUE,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            checksum VARCHAR(64) DEFAULT NULL
        )
    `);
}

/**
 * Get sorted list of migration files from disk
 */
function getMigrationFiles() {
    if (!fs.existsSync(MIGRATIONS_DIR)) {
        return [];
    }
    return fs.readdirSync(MIGRATIONS_DIR)
        .filter(f => f.endsWith('.sql'))
        .sort();
}

/**
 * Get list of applied migrations from database
 */
async function getAppliedMigrations(connection) {
    const [rows] = await connection.query('SELECT name, applied_at FROM _migrations ORDER BY applied_at ASC');
    return rows;
}

/**
 * Check migration status: returns pending and applied counts
 */
async function getMigrationStatus(config = {}) {
    const connection = await createConnection(config);
    try {
        await ensureMigrationsTable(connection);
        const applied = await getAppliedMigrations(connection);
        const appliedSet = new Set(applied.map(m => m.name));
        const allFiles = getMigrationFiles();
        const pending = allFiles.filter(f => !appliedSet.has(f));

        return {
            total: allFiles.length,
            applied: applied.length,
            pending: pending.length,
            appliedMigrations: applied,
            pendingMigrations: pending
        };
    } finally {
        await connection.end();
    }
}

/**
 * Run all pending migrations
 * @param {object} options - { dryRun: bool, config: object }
 */
async function runMigrations(options = {}) {
    const { dryRun = false, config = {} } = options;
    const results = { applied: [], skipped: [], failed: null };

    const connection = await createConnection(config);
    try {
        await ensureMigrationsTable(connection);
        const applied = await getAppliedMigrations(connection);
        const appliedSet = new Set(applied.map(m => m.name));
        const migrationFiles = getMigrationFiles();

        for (const file of migrationFiles) {
            if (appliedSet.has(file)) {
                results.skipped.push(file);
                continue;
            }

            const filePath = path.join(MIGRATIONS_DIR, file);
            const sql = fs.readFileSync(filePath, 'utf8');

            if (dryRun) {
                results.applied.push({ file, dryRun: true });
                continue;
            }

            await connection.query(sql);
            await connection.execute('INSERT INTO _migrations (name) VALUES (?)', [file]);
            results.applied.push({ file, dryRun: false });
        }
    } catch (err) {
        results.failed = { error: err.message };
        throw err;
    } finally {
        await connection.end();
    }

    return results;
}

/**
 * Rollback the last N applied migrations by dropping tables they created.
 * Since SQL migrations in this project use CREATE TABLE IF NOT EXISTS,
 * rollback drops the tables listed in the given migration files.
 * @param {object} options - { steps: number, config: object }
 */
async function rollbackMigrations(options = {}) {
    const { steps = 1, config = {} } = options;
    const results = { rolledBack: [] };

    const connection = await createConnection(config);
    try {
        await ensureMigrationsTable(connection);
        const applied = await getAppliedMigrations(connection);

        if (applied.length === 0) {
            return results;
        }

        const toRollback = applied.slice(-steps);

        for (const migration of toRollback.reverse()) {
            // Extract table name from migration filename pattern: NNN_create_TABLE_table.sql
            const match = migration.name.match(/\d+_create_(\w+)_table\.sql$/);
            if (match) {
                const tableName = match[1];
                await connection.execute(`DROP TABLE IF EXISTS \`${tableName}\``);
            }
            await connection.execute('DELETE FROM _migrations WHERE name = ?', [migration.name]);
            results.rolledBack.push(migration.name);
        }
    } finally {
        await connection.end();
    }

    return results;
}

/**
 * Validate migration environment before deployment
 * Checks required env vars and db connectivity
 */
async function validateEnvironment(config = {}) {
    const issues = [];

    const required = [
        { env: 'DB_HOST', configKey: 'host' },
        { env: 'DB_USER', configKey: 'user' },
        { env: 'DB_PASSWORD', configKey: 'password' },
        { env: 'DB_NAME', configKey: 'database' }
    ];
    for (const { env, configKey } of required) {
        if (!config[configKey] && !process.env[env]) {
            issues.push(`Missing environment variable: ${env}`);
        }
    }

    if (issues.length > 0) {
        return { valid: false, issues };
    }

    try {
        const connection = await createConnection(config);
        await connection.ping();
        await connection.end();
        return { valid: true, issues: [] };
    } catch (err) {
        return { valid: false, issues: [`Database connection failed: ${err.message}`] };
    }
}

/**
 * CLI entry point
 */
async function main() {
    require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

    const command = process.argv[2] || 'run';

    switch (command) {
        case 'status': {
            const status = await getMigrationStatus();
            console.log(`Migration Status:`);
            console.log(`  Total:   ${status.total}`);
            console.log(`  Applied: ${status.applied}`);
            console.log(`  Pending: ${status.pending}`);
            if (status.pendingMigrations.length > 0) {
                console.log(`\nPending migrations:`);
                status.pendingMigrations.forEach(m => console.log(`  - ${m}`));
            }
            break;
        }
        case 'dry-run': {
            const result = await runMigrations({ dryRun: true });
            console.log(`Dry run - would apply ${result.applied.length} migration(s):`);
            result.applied.forEach(r => console.log(`  - ${r.file}`));
            break;
        }
        case 'rollback': {
            const steps = parseInt(process.argv[3]) || 1;
            const result = await rollbackMigrations({ steps });
            console.log(`Rolled back ${result.rolledBack.length} migration(s):`);
            result.rolledBack.forEach(name => console.log(`  - ${name}`));
            break;
        }
        case 'validate': {
            const result = await validateEnvironment();
            if (result.valid) {
                console.log('Environment validation passed');
            } else {
                console.error('Environment validation failed:');
                result.issues.forEach(i => console.error(`  - ${i}`));
                process.exit(1);
            }
            break;
        }
        case 'run':
        default: {
            const result = await runMigrations();
            console.log(`Applied ${result.applied.length} migration(s), skipped ${result.skipped.length}`);
            result.applied.forEach(r => console.log(`  + ${r.file}`));
            break;
        }
    }
}

if (require.main === module) {
    main().catch(err => {
        console.error('Migration error:', err.message);
        process.exit(1);
    });
}

module.exports = {
    getMigrationStatus,
    runMigrations,
    rollbackMigrations,
    validateEnvironment,
    getMigrationFiles,
    createConnection,
    ensureMigrationsTable
};
