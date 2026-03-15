'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'terms.html');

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

console.log('Terms of Service Tests');
console.log('======================');

let html;
test('terms.html file exists', () => {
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

test('has Terms of Service title', () => {
  assert(html.toLowerCase().includes('terms of service'), 'Missing "Terms of Service" heading');
});

test('has acceptance of terms section', () => {
  assert(html.toLowerCase().includes('acceptance'), 'Missing acceptance of terms section');
});

test('has account responsibility section', () => {
  assert(html.toLowerCase().includes('account'), 'Missing account responsibility section');
});

test('has prohibited conduct section', () => {
  assert(html.toLowerCase().includes('prohibited'), 'Missing prohibited conduct section');
});

test('has enforcement/termination section', () => {
  assert(
    html.toLowerCase().includes('enforcement') || html.toLowerCase().includes('termination'),
    'Missing enforcement/termination section'
  );
});

test('has intellectual property section', () => {
  assert(html.toLowerCase().includes('intellectual property'), 'Missing intellectual property section');
});

test('has privacy policy link', () => {
  assert(html.includes('privacy'), 'Missing reference to privacy policy');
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
