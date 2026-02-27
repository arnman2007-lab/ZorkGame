'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'register.html');
const API_JS_PATH = path.join(__dirname, '..', 'public', 'js', 'registerApi.js');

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

console.log('Registration Form Tests');
console.log('=======================');

// Load the HTML file
let html;
test('register.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('has username input field', () => {
  assert(html.includes('id="register-username"'), 'Missing element with id="register-username"');
  assert(html.includes('name="username"'), 'Missing name="username" attribute');
  assert(html.includes('type="text"'), 'Username input should be type="text"');
});

test('has email input field', () => {
  assert(html.includes('id="register-email"'), 'Missing element with id="register-email"');
  assert(html.includes('name="email"'), 'Missing name="email" attribute');
  assert(html.includes('type="email"'), 'Email input should be type="email"');
});

test('has password input field', () => {
  assert(html.includes('id="register-password"'), 'Missing element with id="register-password"');
  assert(html.includes('name="password"'), 'Missing name="password" attribute');
  assert(html.includes('type="password"'), 'Password input should be type="password"');
});

test('has a submit button', () => {
  assert(html.includes('type="submit"'), 'Missing submit button');
  assert(html.includes('id="register-btn"'), 'Missing element with id="register-btn"');
});

test('has a register form element', () => {
  assert(html.includes('id="register-form"'), 'Missing element with id="register-form"');
  assert(html.includes('<form'), 'Missing <form> tag');
});

test('has error display element', () => {
  assert(html.includes('id="register-error"'), 'Missing element with id="register-error"');
});

test('has success display element', () => {
  assert(html.includes('id="register-success"'), 'Missing element with id="register-success"');
});

test('calls /api/auth/register endpoint', () => {
  // API call logic lives in registerApi.js; HTML must load that script
  assert(html.includes('registerApi.js'), 'register.html must load registerApi.js');
  const apiJs = fs.readFileSync(API_JS_PATH, 'utf8');
  assert(apiJs.includes('/api/auth/register'), 'registerApi.js must reference /api/auth/register');
  assert(apiJs.includes("method: 'POST'"), 'registerApi.js must use POST method');
});

test('has link to login page', () => {
  assert(html.includes('login.html'), 'Missing link to login page');
});

test('has proper HTML structure', () => {
  assert(html.includes('<!DOCTYPE html>'), 'Missing DOCTYPE declaration');
  assert(html.includes('<html'), 'Missing <html> tag');
  assert(html.includes('<head>'), 'Missing <head> tag');
  assert(html.includes('<body'), 'Missing <body> tag');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
