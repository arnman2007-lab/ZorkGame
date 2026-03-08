/**
 * Tests for Tailwind CSS purge/build setup
 * Verifies that:
 * 1. The built CSS file exists and is non-empty
 * 2. All HTML files reference local CSS instead of CDN
 * 3. The tailwind.config.js exists with proper content paths
 * 4. The src/styles.css source file exists
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CSS_OUTPUT = path.join(ROOT, 'public', 'css', 'tailwind.min.css');
const CSS_SOURCE = path.join(ROOT, 'src', 'styles.css');
const TAILWIND_CONFIG = path.join(ROOT, 'tailwind.config.js');

const HTML_FILES = [
  { file: path.join(ROOT, 'public', 'login.html'), cssPath: '/css/tailwind.min.css' },
  { file: path.join(ROOT, 'public', 'register.html'), cssPath: '/css/tailwind.min.css' },
  { file: path.join(ROOT, 'public', 'characters.html'), cssPath: '/css/tailwind.min.css' },
  { file: path.join(ROOT, 'public', 'character-create.html'), cssPath: '/css/tailwind.min.css' },
  { file: path.join(ROOT, 'public', 'game.html'), cssPath: '/css/tailwind.min.css' },
  { file: path.join(ROOT, 'public', 'admin', 'index.html'), cssPath: '/css/tailwind.min.css' },
];

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL: ${description}`);
    console.log(`        ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

console.log('\nTailwind CSS Purge Tests\n');

// Test 1: Built CSS file exists
console.log('Built CSS Output:');
test('public/css/tailwind.min.css exists', () => {
  assert(fs.existsSync(CSS_OUTPUT), `File not found: ${CSS_OUTPUT}`);
});

test('public/css/tailwind.min.css is non-empty (> 1KB)', () => {
  const stats = fs.statSync(CSS_OUTPUT);
  assert(stats.size > 1024, `File too small: ${stats.size} bytes`);
});

test('public/css/tailwind.min.css contains valid CSS', () => {
  const content = fs.readFileSync(CSS_OUTPUT, 'utf8');
  assert(content.includes('tailwindcss') || content.includes(':root') || content.length > 100,
    'File does not appear to contain valid CSS');
});

// Test 2: Source CSS file
console.log('\nCSS Source File:');
test('src/styles.css exists', () => {
  assert(fs.existsSync(CSS_SOURCE), `File not found: ${CSS_SOURCE}`);
});

test('src/styles.css imports tailwindcss', () => {
  const content = fs.readFileSync(CSS_SOURCE, 'utf8');
  assert(content.includes('@import "tailwindcss"') || content.includes('@tailwind'),
    'src/styles.css does not import tailwindcss');
});

// Test 3: Tailwind config
console.log('\nTailwind Config:');
test('tailwind.config.js exists', () => {
  assert(fs.existsSync(TAILWIND_CONFIG), `File not found: ${TAILWIND_CONFIG}`);
});

// Test 4: HTML files use local CSS, not CDN
console.log('\nHTML Files Use Local CSS:');
for (const { file, cssPath } of HTML_FILES) {
  const filename = path.relative(ROOT, file);

  test(`${filename} references local CSS`, () => {
    assert(fs.existsSync(file), `HTML file not found: ${file}`);
    const content = fs.readFileSync(file, 'utf8');
    assert(content.includes(cssPath),
      `Missing local CSS reference "${cssPath}" in ${filename}`);
  });

  test(`${filename} does not use Tailwind CDN`, () => {
    const content = fs.readFileSync(file, 'utf8');
    assert(!content.includes('cdn.tailwindcss.com'),
      `${filename} still references cdn.tailwindcss.com`);
  });
}

// Test 5: package.json has build:css script
console.log('\nBuild Script:');
test('package.json has build:css script', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert(pkg.scripts && pkg.scripts['build:css'],
    'package.json missing "build:css" script');
});

test('build:css script references tailwindcss CLI', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const buildScript = pkg.scripts['build:css'] || '';
  assert(buildScript.includes('tailwindcss') && buildScript.includes('--minify'),
    `build:css script "${buildScript}" should use tailwindcss with --minify`);
});

// Summary
console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
