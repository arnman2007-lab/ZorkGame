'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'login.html');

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

console.log('Login Form Tests');
console.log('================');

const LOGIN_API_PATH = path.join(__dirname, '..', 'public', 'js', 'loginApi.js');

let html;
let loginApiJs = '';
test('login.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
  if (fs.existsSync(LOGIN_API_PATH)) {
    loginApiJs = fs.readFileSync(LOGIN_API_PATH, 'utf8');
  }
});

test('has identifier input field (username or email)', () => {
  assert(html.includes('id="login-identifier"'), 'Missing element with id="login-identifier"');
  assert(html.includes('name="identifier"'), 'Missing name="identifier" attribute');
  assert(html.includes('type="text"'), 'Identifier input should be type="text"');
});

test('has password input field', () => {
  assert(html.includes('id="login-password"'), 'Missing element with id="login-password"');
  assert(html.includes('name="password"'), 'Missing name="password" attribute');
  assert(html.includes('type="password"'), 'Password input should be type="password"');
});

test('has a submit button', () => {
  assert(html.includes('type="submit"'), 'Missing submit button');
  assert(html.includes('id="login-btn"'), 'Missing element with id="login-btn"');
});

test('has a login form element', () => {
  assert(html.includes('id="login-form"'), 'Missing element with id="login-form"');
  assert(html.includes('<form'), 'Missing <form> tag');
});

test('has error display element', () => {
  assert(html.includes('id="login-error"'), 'Missing element with id="login-error"');
});

test('has success display element', () => {
  assert(html.includes('id="login-success"'), 'Missing element with id="login-success"');
});

test('calls /api/auth/login endpoint', () => {
  // The endpoint reference may be in the inline HTML or in the external loginApi.js module
  const combined = html + loginApiJs;
  assert(combined.includes('/api/auth/login'), 'Missing /api/auth/login endpoint reference in login.html or loginApi.js');
  assert(combined.includes("method: 'POST'") || combined.includes('method:"POST"') || combined.includes("method: \"POST\""), 'Login must use POST method');
});

test('has link to register page', () => {
  assert(html.includes('register.html'), 'Missing link to register page');
});

test('has forgot password link', () => {
  assert(html.includes('id="forgot-password-link"'), 'Missing element with id="forgot-password-link"');
  assert(html.includes('reset-password.html'), 'Forgot password link should point to reset-password.html');
  assert(html.includes('Forgot password?') || html.includes('Forgot Password?'), 'Forgot password link text missing');
});

test('has proper HTML structure', () => {
  assert(html.includes('<!DOCTYPE html>'), 'Missing DOCTYPE declaration');
  assert(html.includes('<html'), 'Missing <html> tag');
  assert(html.includes('<head>'), 'Missing <head> tag');
  assert(html.includes('<body'), 'Missing <body> tag');
});

test('has handleLogin function', () => {
  assert(html.includes('handleLogin'), 'Missing handleLogin function');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
