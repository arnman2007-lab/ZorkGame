'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'privacy.html');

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
  if (!condition) throw new Error(message || 'Assertion failed');
}

console.log('Privacy Policy Tests');
console.log('====================');

let html;
test('privacy.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('has proper HTML structure', () => {
  assert(html.includes('<!DOCTYPE html>'), 'Missing DOCTYPE declaration');
  assert(html.includes('<html'), 'Missing <html> tag');
  assert(html.includes('<head>'), 'Missing <head> tag');
  assert(html.includes('<body'), 'Missing <body> tag');
});

test('has Privacy Policy title', () => {
  assert(html.toLowerCase().includes('privacy policy'), 'Missing "Privacy Policy" heading');
});

test('has information collection section', () => {
  assert(
    html.toLowerCase().includes('collect') || html.toLowerCase().includes('information we collect'),
    'Missing information collection section'
  );
});

test('has data usage section', () => {
  assert(
    html.toLowerCase().includes('how we use') || html.toLowerCase().includes('use your information'),
    'Missing data usage section'
  );
});

test('has data retention section', () => {
  assert(html.toLowerCase().includes('retention'), 'Missing data retention section');
});

test('has data sharing section', () => {
  assert(
    html.toLowerCase().includes('sharing') || html.toLowerCase().includes('data sharing'),
    'Missing data sharing section'
  );
});

test('has security section', () => {
  assert(html.toLowerCase().includes('security'), 'Missing security section');
});

test('has user rights section', () => {
  assert(
    html.toLowerCase().includes('your rights') || html.toLowerCase().includes('rights'),
    'Missing user rights section'
  );
});

test('has link to terms of service', () => {
  assert(html.includes('terms'), 'Missing reference to terms of service');
});

test('has link back to login page', () => {
  assert(html.includes('login.html'), 'Missing link to login page');
});

test('loads Tailwind CSS', () => {
  assert(html.includes('tailwind'), 'Missing Tailwind CSS link');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
