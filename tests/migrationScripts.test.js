/**
 * Tests for database/migrationScripts.js
 * Uses mocks to avoid requiring a live database connection
 */

const path = require('path');
const fs = require('fs');

// --- Mock mysql2/promise ---
let mockRows = [];
let pingFails = false;
let queryFails = false;
let connectionEnded = false;

const mockConnection = {
    execute: async (sql, params) => {
        if (queryFails) throw new Error('Query failed');
        // Track INSERT INTO _migrations
        if (sql && sql.includes('INSERT INTO _migrations') && params) {
            mockRows.push({ name: params[0], applied_at: new Date() });
        }
        // Track DELETE FROM _migrations
        if (sql && sql.includes('DELETE FROM _migrations') && params) {
            mockRows = mockRows.filter(r => r.name !== params[0]);
        }
        return [[], []];
    },
    query: async (sql) => {
        if (queryFails) throw new Error('Query failed');
        if (sql && sql.includes('SELECT name') && sql.includes('_migrations')) {
            return [mockRows, []];
        }
        return [[], []];
    },
    ping: async () => {
        if (pingFails) throw new Error('Connection refused');
    },
    end: async () => { connectionEnded = true; }
};

// Patch require for mysql2/promise
const Module = require('module');
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === 'mysql2/promise') {
        return {
            createConnection: async () => mockConnection
        };
    }
    return originalLoad.apply(this, arguments);
};

// Now require the module under test
const {
    getMigrationFiles,
    getMigrationStatus,
    runMigrations,
    rollbackMigrations,
    validateEnvironment,
    ensureMigrationsTable
} = require('../database/migrationScripts');

// --- Helpers ---
function reset() {
    mockRows = [];
    pingFails = false;
    queryFails = false;
    connectionEnded = false;
}

// --- Tests ---
let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        reset();
        await fn();
        console.log(`  PASS: ${name}`);
        passed++;
    } catch (err) {
        console.error(`  FAIL: ${name}`);
        console.error(`       ${err.message}`);
        failed++;
    }
}

function assert(condition, message) {
    if (!condition) throw new Error(message || 'Assertion failed');
}

(async () => {
    console.log('Running migrationScripts tests...\n');

    // getMigrationFiles
    await test('getMigrationFiles returns sorted .sql files', () => {
        const files = getMigrationFiles();
        assert(Array.isArray(files), 'should return array');
        const sqlFiles = files.every(f => f.endsWith('.sql'));
        assert(sqlFiles, 'all entries should be .sql files');
        // verify sorted
        for (let i = 1; i < files.length; i++) {
            assert(files[i] >= files[i - 1], 'files should be sorted');
        }
    });

    // getMigrationStatus
    await test('getMigrationStatus returns total/applied/pending counts', async () => {
        mockRows = [{ name: '001_create_users_table.sql', applied_at: new Date() }];
        const status = await getMigrationStatus();
        assert(typeof status.total === 'number', 'total should be number');
        assert(typeof status.applied === 'number', 'applied should be number');
        assert(typeof status.pending === 'number', 'pending should be number');
        assert(status.applied === 1, 'applied should be 1 (mocked)');
        assert(status.pending === status.total - 1, 'pending should be total minus applied');
    });

    await test('getMigrationStatus with no applied migrations', async () => {
        mockRows = [];
        const status = await getMigrationStatus();
        assert(status.applied === 0, 'applied should be 0');
        assert(status.pending === status.total, 'all migrations should be pending');
    });

    // runMigrations dry-run
    await test('runMigrations dry-run does not insert records', async () => {
        mockRows = [];
        const result = await runMigrations({ dryRun: true });
        assert(Array.isArray(result.applied), 'applied should be array');
        assert(result.applied.every(r => r.dryRun === true), 'all should be marked dryRun');
        assert(mockRows.length === 0, 'dry-run should not insert any rows');
    });

    await test('runMigrations dry-run reports pending migrations', async () => {
        // Pre-mark first migration as applied
        mockRows = [{ name: '001_create_users_table.sql', applied_at: new Date() }];
        const result = await runMigrations({ dryRun: true });
        // skipped should include the already-applied one
        assert(result.skipped.includes('001_create_users_table.sql'), 'should skip already applied');
    });

    // runMigrations real run
    await test('runMigrations inserts records for newly applied migrations', async () => {
        mockRows = [];
        const allFiles = getMigrationFiles();
        const result = await runMigrations({ dryRun: false });
        assert(result.failed === null, 'should not fail');
        // In mock mode, every call to execute with INSERT updates mockRows
        // We just verify structure
        assert(Array.isArray(result.applied), 'applied should be array');
        assert(result.applied.length === allFiles.length, 'all files should be applied');
        assert(result.skipped.length === 0, 'nothing should be skipped when starting fresh');
    });

    await test('runMigrations skips already applied migrations', async () => {
        const allFiles = getMigrationFiles();
        mockRows = allFiles.map(f => ({ name: f, applied_at: new Date() }));
        const result = await runMigrations({ dryRun: false });
        assert(result.applied.length === 0, 'nothing new to apply');
        assert(result.skipped.length === allFiles.length, 'all should be skipped');
    });

    // rollbackMigrations
    await test('rollbackMigrations removes last migration record', async () => {
        mockRows = [
            { name: '001_create_users_table.sql', applied_at: new Date() },
            { name: '002_create_characters_table.sql', applied_at: new Date() }
        ];
        const result = await rollbackMigrations({ steps: 1 });
        assert(result.rolledBack.length === 1, 'should rollback 1 migration');
        assert(result.rolledBack[0] === '002_create_characters_table.sql', 'should rollback last applied');
    });

    await test('rollbackMigrations with steps=2 removes last 2', async () => {
        mockRows = [
            { name: '001_create_users_table.sql', applied_at: new Date() },
            { name: '002_create_characters_table.sql', applied_at: new Date() },
            { name: '003_create_maps_table.sql', applied_at: new Date() }
        ];
        const result = await rollbackMigrations({ steps: 2 });
        assert(result.rolledBack.length === 2, 'should rollback 2 migrations');
    });

    await test('rollbackMigrations with no applied migrations returns empty', async () => {
        mockRows = [];
        const result = await rollbackMigrations({ steps: 1 });
        assert(result.rolledBack.length === 0, 'nothing to rollback');
    });

    // validateEnvironment
    await test('validateEnvironment returns valid when db connects', async () => {
        pingFails = false;
        // Provide all required env vars via config
        const result = await validateEnvironment({
            host: 'localhost', user: 'test', password: 'test', database: 'test'
        });
        assert(result.valid === true, 'should be valid');
        assert(result.issues.length === 0, 'should have no issues');
    });

    await test('validateEnvironment returns invalid when connection fails', async () => {
        pingFails = true;
        const result = await validateEnvironment({
            host: 'localhost', user: 'test', password: 'test', database: 'test'
        });
        assert(result.valid === false, 'should be invalid');
        assert(result.issues.length > 0, 'should have issues');
    });

    await test('validateEnvironment reports missing env vars', async () => {
        // Save and clear env vars
        const saved = {};
        ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'].forEach(k => {
            saved[k] = process.env[k];
            delete process.env[k];
        });
        const result = await validateEnvironment({});
        // Restore
        Object.entries(saved).forEach(([k, v]) => { if (v !== undefined) process.env[k] = v; });
        assert(result.valid === false, 'should be invalid without env vars');
        assert(result.issues.length > 0, 'should list missing vars');
    });

    // Summary
    console.log(`\n${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
})();
