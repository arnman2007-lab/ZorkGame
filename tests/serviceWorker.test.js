/**
 * Tests for service worker (sw.js) - validates structure and content
 */
const fs = require('fs');
const path = require('path');

const SW_PATH = path.join(__dirname, '../public/sw.js');

describe('Service Worker', () => {
  let swContent;

  beforeAll(() => {
    swContent = fs.readFileSync(SW_PATH, 'utf8');
  });

  test('sw.js file exists', () => {
    expect(fs.existsSync(SW_PATH)).toBe(true);
  });

  test('has install event listener', () => {
    expect(swContent).toMatch(/addEventListener\(['"]install['"]/);
  });

  test('has activate event listener', () => {
    expect(swContent).toMatch(/addEventListener\(['"]activate['"]/);
  });

  test('has fetch event listener', () => {
    expect(swContent).toMatch(/addEventListener\(['"]fetch['"]/);
  });

  test('caches static assets on install', () => {
    expect(swContent).toMatch(/STATIC_ASSETS/);
    expect(swContent).toMatch(/cache\.addAll/);
  });

  test('cleans old caches on activate', () => {
    expect(swContent).toMatch(/caches\.delete/);
  });

  test('uses network-first for API calls', () => {
    expect(swContent).toMatch(/\/api\//);
    expect(swContent).toMatch(/network-first/i);
  });

  test('uses cache-first for static assets', () => {
    expect(swContent).toMatch(/caches\.match/);
    expect(swContent).toMatch(/cache-first/i);
  });

  test('skips non-GET requests', () => {
    expect(swContent).toMatch(/request\.method.*GET/);
  });

  test('skips WebSocket connections', () => {
    expect(swContent).toMatch(/wss?:/);
  });

  test('calls skipWaiting on install', () => {
    expect(swContent).toMatch(/skipWaiting/);
  });

  test('calls clients.claim on activate', () => {
    expect(swContent).toMatch(/clients\.claim/);
  });

  test('has offline fallback for API calls', () => {
    expect(swContent).toMatch(/offline/i);
    expect(swContent).toMatch(/503/);
  });

  test('HTML files register service worker', () => {
    const htmlFiles = ['login.html', 'register.html', 'characters.html', 'character-create.html', 'game.html'];
    for (const file of htmlFiles) {
      const htmlPath = path.join(__dirname, '../public', file);
      const content = fs.readFileSync(htmlPath, 'utf8');
      expect(content).toMatch(/serviceWorker.*register.*sw\.js/s);
    }
  });
});
