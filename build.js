'use strict';

/**
 * JS Bundle Builder
 * Concatenates and minifies JS files into page-specific bundles in public/js/dist/.
 * The manifest below defines which files go into each bundle.
 */

const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, 'public');
const JS_DIR = path.join(PUBLIC_DIR, 'js');
const DIST_DIR = path.join(JS_DIR, 'dist');

if (!fs.existsSync(DIST_DIR)) {
  fs.mkdirSync(DIST_DIR, { recursive: true });
}

/**
 * Bundle manifest: maps bundle name to ordered list of source JS files.
 */
const BUNDLES = {
  'register.bundle.min.js': [
    'registerValidation.js',
    'registerApi.js',
    'registerErrorDisplay.js',
    'registerRedirect.js',
  ],
  'login.bundle.min.js': [
    'tokenStorage.js',
    'loginValidation.js',
    'loginApi.js',
  ],
  'characters.bundle.min.js': [
    'tokenStorage.js',
    'characterCard.js',
    'characterSelectionHandler.js',
    'charactersApi.js',
  ],
  'character-create.bundle.min.js': [
    'tokenStorage.js',
    'racesApi.js',
    'classesApi.js',
    'statRoller.js',
    'charactersApi.js',
  ],
  'game.bundle.min.js': [
    'tokenStorage.js',
    'commandInput.js',
    'inventoryTooltip.js',
    'inventoryDragDrop.js',
    'inventoryContextMenu.js',
    'inventoryFilter.js',
    'inventoryWeightIndicator.js',
    'equipmentSlots.js',
    'combatOverlay.js',
    'combatTurnIndicator.js',
    'combatActionButtons.js',
    'combatLog.js',
    'combatEnemyHealthBars.js',
    'combatSkillMenu.js',
    'minimapCanvas.js',
    'npcDialogue.js',
    'mobInspect.js',
    'itemActions.js',
    'exitMove.js',
    'playerActions.js',
    'gameTooltip.js',
    'loadingIndicator.js',
    'confirmModal.js',
    'wsConnection.js',
    'wsStatusIndicator.js',
    'wsReconnect.js',
    'wsMessageQueue.js',
    'movementBroadcaster.js',
    'chatBroadcaster.js',
    'combatBroadcaster.js',
    'itemNotificationBroadcaster.js',
    'npcNotificationBroadcaster.js',
    'serverAnnouncementDisplay.js',
    'achievementNotification.js',
  ],
};

/**
 * Basic JS minification:
 * - Remove JSDoc and block comments
 * - Remove standalone comment lines (// ...)
 * - Collapse consecutive blank lines
 * - Trim trailing whitespace per line
 */
function minifyJs(code) {
  // Remove block comments /** ... */ and /* ... */
  let result = code.replace(/\/\*[\s\S]*?\*\//g, '');

  // Remove lines that consist only of whitespace + single-line comment
  result = result.replace(/^[ \t]*\/\/[^\n]*$/gm, '');

  // Collapse 3+ consecutive blank lines into 1
  result = result.replace(/\n{3,}/g, '\n\n');

  // Remove trailing whitespace from each line
  result = result.replace(/[ \t]+$/gm, '');

  return result.trim();
}

const totalStats = { bundles: 0, originalBytes: 0, bundleBytes: 0, fileCount: 0 };

Object.keys(BUNDLES).forEach(function (bundleName) {
  const jsFiles = BUNDLES[bundleName];
  let originalBytes = 0;
  const parts = [];

  jsFiles.forEach(function (jsFile) {
    const jsPath = path.join(JS_DIR, jsFile);
    if (!fs.existsSync(jsPath)) {
      console.warn('  WARN: ' + jsFile + ' not found, skipping');
      return;
    }
    const content = fs.readFileSync(jsPath, 'utf8');
    originalBytes += Buffer.byteLength(content, 'utf8');
    // Minify each file individually, then wrap with preserved section marker
    const minifiedSection = minifyJs(content);
    parts.push('/* === ' + jsFile + ' === */\n' + minifiedSection);
  });

  const minified = parts.join('\n\n');
  const bundlePath = path.join(DIST_DIR, bundleName);
  fs.writeFileSync(bundlePath, minified, 'utf8');

  const bundleBytes = Buffer.byteLength(minified, 'utf8');
  const savings = originalBytes > 0 ? Math.round((1 - bundleBytes / originalBytes) * 100) : 0;

  console.log(
    bundleName + ': ' + jsFiles.length + ' files, ' +
    (originalBytes / 1024).toFixed(1) + 'KB \u2192 ' +
    (bundleBytes / 1024).toFixed(1) + 'KB (' + savings + '% reduction)'
  );

  totalStats.bundles++;
  totalStats.originalBytes += originalBytes;
  totalStats.bundleBytes += bundleBytes;
  totalStats.fileCount += jsFiles.length;
});

const totalSavings = totalStats.originalBytes > 0
  ? Math.round((1 - totalStats.bundleBytes / totalStats.originalBytes) * 100)
  : 0;

console.log(
  '\nTotal: ' + totalStats.fileCount + ' files in ' + totalStats.bundles + ' bundles, ' +
  (totalStats.originalBytes / 1024).toFixed(1) + 'KB \u2192 ' +
  (totalStats.bundleBytes / 1024).toFixed(1) + 'KB (' + totalSavings + '% reduction)'
);
