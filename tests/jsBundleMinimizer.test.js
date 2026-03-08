'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const JS_DIR = path.join(PUBLIC_DIR, 'js');
const DIST_DIR = path.join(JS_DIR, 'dist');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('  PASS: ' + name);
    passed++;
  } catch (err) {
    console.log('  FAIL: ' + name);
    console.log('        ' + err.message);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

console.log('JS Bundle Minimizer Tests');
console.log('=========================');

test('build.js script exists', function () {
  assert(fs.existsSync(path.join(ROOT, 'build.js')), 'build.js not found in project root');
});

test('build script runs without error', function () {
  execSync('node build.js', { cwd: ROOT, stdio: 'pipe' });
});

test('dist directory is created by build', function () {
  assert(fs.existsSync(DIST_DIR), 'public/js/dist/ directory should be created by build');
});

test('game.bundle.min.js is created', function () {
  assert(
    fs.existsSync(path.join(DIST_DIR, 'game.bundle.min.js')),
    'game.bundle.min.js should exist in public/js/dist/'
  );
});

test('game bundle is non-empty', function () {
  const content = fs.readFileSync(path.join(DIST_DIR, 'game.bundle.min.js'), 'utf8');
  assert(content.length > 500, 'game bundle should have substantial content');
});

test('game bundle is smaller than sum of source files', function () {
  const htmlContent = fs.readFileSync(path.join(PUBLIC_DIR, 'game.html'), 'utf8');

  // Extract JS files referenced in original bundle comment markers
  const bundleContent = fs.readFileSync(path.join(DIST_DIR, 'game.bundle.min.js'), 'utf8');
  const fileMarkers = bundleContent.match(/\/\* === ([^=]+) === \*\//g) || [];
  const fileNames = fileMarkers.map(function (m) {
    const match = m.match(/\/\* === ([^=]+) === \*\//);
    return match ? match[1].trim() : null;
  }).filter(Boolean);

  assert(fileNames.length > 0, 'Bundle should contain file section markers');

  let originalBytes = 0;
  fileNames.forEach(function (fileName) {
    const jsPath = path.join(JS_DIR, fileName);
    if (fs.existsSync(jsPath)) {
      originalBytes += fs.statSync(jsPath).size;
    }
  });

  const bundleBytes = fs.statSync(path.join(DIST_DIR, 'game.bundle.min.js')).size;
  assert(
    bundleBytes < originalBytes,
    'Bundle (' + bundleBytes + 'B) should be smaller than sum of source files (' + originalBytes + 'B)'
  );
});

test('game bundle removes JSDoc block comments', function () {
  const content = fs.readFileSync(path.join(DIST_DIR, 'game.bundle.min.js'), 'utf8');
  assert(!content.includes('/**'), 'JSDoc /** comments should be stripped from bundle');
});

test('game.html references the bundle file', function () {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'game.html'), 'utf8');
  assert(html.includes('game.bundle.min.js'), 'game.html should reference game.bundle.min.js');
});

test('game bundle includes tokenStorage content', function () {
  const content = fs.readFileSync(path.join(DIST_DIR, 'game.bundle.min.js'), 'utf8');
  assert(content.includes('TokenStorage'), 'Bundle should include TokenStorage from tokenStorage.js');
});

test('game bundle includes websocket connection content', function () {
  const content = fs.readFileSync(path.join(DIST_DIR, 'game.bundle.min.js'), 'utf8');
  assert(content.includes('WebSocket') || content.includes('wsConnection'), 'Bundle should include WebSocket connection code');
});

test('bundle has file section markers for traceability', function () {
  const content = fs.readFileSync(path.join(DIST_DIR, 'game.bundle.min.js'), 'utf8');
  assert(content.includes('/* === ') && content.includes(' === */'), 'Bundle should have file section markers for debugging');
});

if (failed > 0) {
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(1);
} else {
  console.log('\nAll ' + passed + ' tests passed');
}
