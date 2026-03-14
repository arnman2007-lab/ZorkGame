/**
 * Tests for world events table migration
 * Validates: 046_create_world_events_table.sql
 * Tables: world_event_templates, world_events
 */

const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '046_create_world_events_table.sql');

console.log('\n=== World Events Table Migration Tests ===\n');

// ==========================================
// File existence
// ==========================================
console.log('--- File Tests ---');

test('migration file exists', () => {
  assert(fs.existsSync(migrationPath), '046_create_world_events_table.sql does not exist');
});

let sql = '';
test('migration file is readable', () => {
  sql = fs.readFileSync(migrationPath, 'utf8');
  assert(sql.length > 0, 'File is empty');
});

// ==========================================
// world_event_templates table
// ==========================================
console.log('\n--- world_event_templates table ---');

test('creates world_event_templates table', () => {
  assert(/CREATE TABLE IF NOT EXISTS world_event_templates/i.test(sql), 'Missing CREATE TABLE for world_event_templates');
});

test('templates table has id primary key', () => {
  assert(/id\s+INT UNSIGNED NOT NULL AUTO_INCREMENT/i.test(sql), 'Missing id column in world_event_templates');
  assert(/PRIMARY KEY\s*\(id\)/i.test(sql), 'Missing PRIMARY KEY on id');
});

test('templates table has event_type column', () => {
  assert(/event_type\s+VARCHAR/i.test(sql), 'Missing event_type column');
});

test('templates table has name column', () => {
  assert(/name\s+VARCHAR\(100\)/i.test(sql), 'Missing name VARCHAR(100) column');
});

test('templates table has description column', () => {
  assert(/description\s+TEXT/i.test(sql), 'Missing description TEXT column');
});

test('templates table has duration_ms column', () => {
  assert(/duration_ms\s+BIGINT/i.test(sql), 'Missing duration_ms column');
});

test('templates table has effects_json column', () => {
  assert(/effects_json\s+JSON/i.test(sql), 'Missing effects_json column');
});

test('templates table has affected_regions_json column', () => {
  assert(/affected_regions_json\s+JSON/i.test(sql), 'Missing affected_regions_json column');
});

test('templates table has trigger_weight column', () => {
  assert(/trigger_weight\s+INT/i.test(sql), 'Missing trigger_weight column');
});

test('templates table has min_player_count column', () => {
  assert(/min_player_count\s+INT/i.test(sql), 'Missing min_player_count column');
});

test('templates table has cooldown_ms column', () => {
  assert(/cooldown_ms\s+BIGINT/i.test(sql), 'Missing cooldown_ms column');
});

test('templates table has is_seasonal column', () => {
  assert(/is_seasonal\s+BOOLEAN/i.test(sql), 'Missing is_seasonal column');
});

test('templates table has is_active column', () => {
  assert(/is_active\s+BOOLEAN/i.test(sql), 'Missing is_active column');
});

test('templates table has created_at timestamp', () => {
  assert(/created_at\s+TIMESTAMP/i.test(sql), 'Missing created_at column');
});

test('templates table has index on event_type', () => {
  assert(/idx_template_type/i.test(sql), 'Missing idx_template_type index');
});

test('templates table has index on trigger_weight', () => {
  assert(/idx_template_weight/i.test(sql), 'Missing idx_template_weight index');
});

test('templates table has index on is_active', () => {
  assert(/idx_template_active/i.test(sql), 'Missing idx_template_active index');
});

// ==========================================
// world_events table
// ==========================================
console.log('\n--- world_events table ---');

test('creates world_events table', () => {
  assert(/CREATE TABLE IF NOT EXISTS world_events/i.test(sql), 'Missing CREATE TABLE for world_events');
});

test('world_events table has id primary key', () => {
  assert(sql.split('AUTO_INCREMENT').length >= 2, 'Missing AUTO_INCREMENT (expected on at least 2 tables)');
});

test('world_events table has template_id foreign key', () => {
  assert(/template_id\s+INT UNSIGNED NULL/i.test(sql), 'Missing template_id column');
  assert(/FOREIGN KEY \(template_id\) REFERENCES world_event_templates/i.test(sql), 'Missing FK on template_id');
});

test('world_events table has ON DELETE SET NULL for template_id', () => {
  assert(/ON DELETE SET NULL/i.test(sql), 'Missing ON DELETE SET NULL for template_id FK');
});

test('world_events table has state column', () => {
  assert(/state\s+VARCHAR\(20\)/i.test(sql), 'Missing state VARCHAR(20) column');
});

test('world_events table has start_time column', () => {
  assert(/start_time\s+BIGINT/i.test(sql), 'Missing start_time column');
});

test('world_events table has end_time column', () => {
  assert(/end_time\s+BIGINT/i.test(sql), 'Missing end_time column');
});

test('world_events table has duration_ms column (instances)', () => {
  // duration_ms appears in both tables
  const matches = sql.match(/duration_ms\s+BIGINT/gi);
  assert(matches && matches.length >= 2, 'duration_ms should appear in both tables');
});

test('world_events table has effects_json column', () => {
  // effects_json appears in both tables
  const matches = sql.match(/effects_json\s+JSON/gi);
  assert(matches && matches.length >= 2, 'effects_json should appear in both tables');
});

test('world_events table has cancel_reason column', () => {
  assert(/cancel_reason\s+VARCHAR/i.test(sql), 'Missing cancel_reason column');
});

test('world_events table has completed_at column', () => {
  assert(/completed_at\s+BIGINT/i.test(sql), 'Missing completed_at column');
});

test('world_events table has cancelled_at column', () => {
  assert(/cancelled_at\s+BIGINT/i.test(sql), 'Missing cancelled_at column');
});

test('world_events table has index on state', () => {
  assert(/idx_event_state/i.test(sql), 'Missing idx_event_state index');
});

test('world_events table has compound index on state + end_time for active lookups', () => {
  assert(/idx_event_active/i.test(sql), 'Missing idx_event_active compound index');
});

test('world_events table has index on event_type', () => {
  assert(/idx_event_type/i.test(sql), 'Missing idx_event_type index');
});

// ==========================================
// InnoDB + charset
// ==========================================
console.log('\n--- Engine and Charset ---');

test('uses InnoDB engine', () => {
  const count = (sql.match(/ENGINE=InnoDB/gi) || []).length;
  assert(count >= 2, 'Both tables should use ENGINE=InnoDB');
});

test('uses utf8mb4 charset', () => {
  assert(/utf8mb4/i.test(sql), 'Missing utf8mb4 charset');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
