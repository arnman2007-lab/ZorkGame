const path = require('path');
const fs = require('fs');

const ECOSYSTEM_PATH = path.join(__dirname, '..', 'ecosystem.config.js');

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
  } catch (err) {
    console.error(`  FAIL: ${description}`);
    console.error(`    ${err.message}`);
    process.exit(1);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

console.log('PM2 Ecosystem Config Tests');

test('ecosystem.config.js file exists', () => {
  assert(fs.existsSync(ECOSYSTEM_PATH), 'ecosystem.config.js not found');
});

const config = require(ECOSYSTEM_PATH);

test('exports an object with apps array', () => {
  assert(config && typeof config === 'object', 'config must be an object');
  assert(Array.isArray(config.apps), 'config.apps must be an array');
  assert(config.apps.length > 0, 'config.apps must have at least one entry');
});

const app = config.apps[0];

test('app has required name field', () => {
  assert(typeof app.name === 'string' && app.name.length > 0, 'app.name must be a non-empty string');
});

test('app script points to server/index.js', () => {
  assert(app.script === 'server/index.js', `app.script must be 'server/index.js', got '${app.script}'`);
});

test('app has production env config', () => {
  assert(app.env_production && typeof app.env_production === 'object', 'env_production must be defined');
  assert(app.env_production.NODE_ENV === 'production', 'env_production.NODE_ENV must be "production"');
  assert(typeof app.env_production.PORT === 'number', 'env_production.PORT must be a number');
});

test('app has memory restart limit', () => {
  assert(typeof app.max_memory_restart === 'string', 'max_memory_restart must be defined');
});

test('app has log file configuration', () => {
  assert(typeof app.error_file === 'string', 'error_file must be defined');
  assert(typeof app.out_file === 'string', 'out_file must be defined');
});

test('app has restart resilience settings', () => {
  assert(typeof app.restart_delay === 'number', 'restart_delay must be defined');
  assert(typeof app.max_restarts === 'number', 'max_restarts must be defined');
});

test('deploy section exists with production target', () => {
  assert(config.deploy && typeof config.deploy === 'object', 'deploy section must exist');
  assert(config.deploy.production && typeof config.deploy.production === 'object', 'deploy.production must exist');
});

console.log('\nAll PM2 config tests passed.');
