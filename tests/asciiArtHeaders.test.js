'use strict';

const AsciiArtHeaders = require('../public/js/asciiArtHeaders');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', JSON.stringify(expected), '| got:', JSON.stringify(actual));
    failed++;
  }
}

// ---- TYPES constant ----
console.log('\n-- TYPES constant --');
assertEqual(AsciiArtHeaders.TYPES.TOWN, 'town', 'TYPES.TOWN is "town"');
assertEqual(AsciiArtHeaders.TYPES.FOREST, 'forest', 'TYPES.FOREST is "forest"');
assertEqual(AsciiArtHeaders.TYPES.MOUNTAIN, 'mountain', 'TYPES.MOUNTAIN is "mountain"');
assertEqual(AsciiArtHeaders.TYPES.DUNGEON, 'dungeon', 'TYPES.DUNGEON is "dungeon"');
assertEqual(AsciiArtHeaders.TYPES.CAVE, 'cave', 'TYPES.CAVE is "cave"');
assertEqual(AsciiArtHeaders.TYPES.COASTAL, 'coastal', 'TYPES.COASTAL is "coastal"');
assertEqual(AsciiArtHeaders.TYPES.INN, 'inn', 'TYPES.INN is "inn"');
assertEqual(AsciiArtHeaders.TYPES.CASTLE, 'castle', 'TYPES.CASTLE is "castle"');
assertEqual(AsciiArtHeaders.TYPES.SHOP, 'shop', 'TYPES.SHOP is "shop"');
assertEqual(AsciiArtHeaders.TYPES.DEFAULT, 'default', 'TYPES.DEFAULT is "default"');

// ---- detectType ----
console.log('\n-- detectType --');
assertEqual(AsciiArtHeaders.detectType('Town Gate'), 'town', 'detectType: "Town Gate" -> town');
assertEqual(AsciiArtHeaders.detectType('Ironhaven City Square'), 'town', 'detectType: city -> town');
assertEqual(AsciiArtHeaders.detectType('Whispering Grove'), 'forest', 'detectType: grove -> forest');
assertEqual(AsciiArtHeaders.detectType('Dark Forest'), 'forest', 'detectType: forest -> forest');
assertEqual(AsciiArtHeaders.detectType('Iron Peak'), 'mountain', 'detectType: peak -> mountain');
assertEqual(AsciiArtHeaders.detectType('Mountain Pass'), 'mountain', 'detectType: mountain -> mountain');
assertEqual(AsciiArtHeaders.detectType('Dungeon Level 1'), 'dungeon', 'detectType: dungeon -> dungeon');
assertEqual(AsciiArtHeaders.detectType('Ancient Tomb'), 'dungeon', 'detectType: tomb -> dungeon');
assertEqual(AsciiArtHeaders.detectType('Crystal Cavern'), 'cave', 'detectType: cavern -> cave');
assertEqual(AsciiArtHeaders.detectType('Dark Cave'), 'cave', 'detectType: cave -> cave');
assertEqual(AsciiArtHeaders.detectType('Sandy Shore'), 'coastal', 'detectType: shore -> coastal');
assertEqual(AsciiArtHeaders.detectType('Deepwater Harbor'), 'coastal', 'detectType: harbor -> coastal');
assertEqual(AsciiArtHeaders.detectType('The Rusty Axe Tavern'), 'inn', 'detectType: tavern -> inn');
assertEqual(AsciiArtHeaders.detectType('Cozy Inn'), 'inn', 'detectType: inn -> inn');
assertEqual(AsciiArtHeaders.detectType('Castle Keep'), 'castle', 'detectType: castle -> castle');
assertEqual(AsciiArtHeaders.detectType('Watch Tower'), 'castle', 'detectType: tower -> castle');
assertEqual(AsciiArtHeaders.detectType('Blacksmith Shop'), 'shop', 'detectType: blacksmith -> shop');
assertEqual(AsciiArtHeaders.detectType('Alchemist Store'), 'shop', 'detectType: store -> shop');
assertEqual(AsciiArtHeaders.detectType('Random Place'), 'default', 'detectType: no keywords -> default');
assertEqual(AsciiArtHeaders.detectType(''), 'default', 'detectType: empty string -> default');
assertEqual(AsciiArtHeaders.detectType(null), 'default', 'detectType: null -> default');
assertEqual(AsciiArtHeaders.detectType(undefined), 'default', 'detectType: undefined -> default');
assert(AsciiArtHeaders.detectType('TOWN GATE') === 'town', 'detectType is case-insensitive');

// ---- getBorderLine ----
console.log('\n-- getBorderLine --');
assert(typeof AsciiArtHeaders.getBorderLine('town') === 'string', 'getBorderLine("town") returns a string');
assert(typeof AsciiArtHeaders.getBorderLine('forest') === 'string', 'getBorderLine("forest") returns a string');
assert(typeof AsciiArtHeaders.getBorderLine('dungeon') === 'string', 'getBorderLine("dungeon") returns a string');
assert(typeof AsciiArtHeaders.getBorderLine('default') === 'string', 'getBorderLine("default") returns a string');
assert(typeof AsciiArtHeaders.getBorderLine('unknown_type') === 'string', 'getBorderLine(unknown) falls back to string');
assert(AsciiArtHeaders.getBorderLine('town').length > 0, 'getBorderLine("town") is non-empty');
assert(AsciiArtHeaders.getBorderLine('coastal').indexOf('~') !== -1, 'coastal border contains ~');
assert(AsciiArtHeaders.getBorderLine('dungeon').indexOf('#') !== -1, 'dungeon border contains #');
assert(AsciiArtHeaders.getBorderLine('forest').indexOf('^') !== -1, 'forest border contains ^');
assert(AsciiArtHeaders.getBorderLine('mountain').indexOf('/') !== -1, 'mountain border contains /');

// ---- formatHeader ----
console.log('\n-- formatHeader --');
var townHeader = AsciiArtHeaders.formatHeader('Town Gate');
assert(typeof townHeader === 'string', 'formatHeader returns a string');
assert(townHeader.indexOf('\n') !== -1, 'formatHeader result is multi-line');
assert(townHeader.indexOf('Town Gate') !== -1, 'formatHeader includes the title');
var townLines = townHeader.split('\n');
assertEqual(townLines.length, 3, 'formatHeader has 3 lines');
assert(townLines[0] === townLines[2], 'formatHeader top and bottom borders match');

var forestHeader = AsciiArtHeaders.formatHeader('Whispering Grove');
assert(forestHeader.indexOf('Whispering Grove') !== -1, 'formatHeader includes forest title');
assert(forestHeader.indexOf('^') !== -1, 'forest formatHeader has ^ in borders');

var dungeonHeader = AsciiArtHeaders.formatHeader('Dark Dungeon');
assert(dungeonHeader.indexOf('#') !== -1, 'dungeon formatHeader has # in borders');

// formatHeader with explicit type override
var overrideHeader = AsciiArtHeaders.formatHeader('Some Place', { type: 'coastal' });
assert(overrideHeader.indexOf('~') !== -1, 'type override: explicit coastal type uses ~ border');

// formatHeader with empty/null title
var nullHeader = AsciiArtHeaders.formatHeader(null);
assert(nullHeader.indexOf('Unknown Location') !== -1, 'formatHeader with null uses "Unknown Location"');
var emptyHeader = AsciiArtHeaders.formatHeader('');
assert(emptyHeader.indexOf('Unknown Location') !== -1, 'formatHeader with empty string uses "Unknown Location"');

// ---- getBanner ----
console.log('\n-- getBanner --');
var townBanner = AsciiArtHeaders.getBanner('Town Gate');
assert(typeof townBanner === 'string', 'getBanner returns a string');
assert(townBanner.indexOf('Town Gate') !== -1, 'getBanner includes the title');
assert(townBanner.indexOf('\n') === -1, 'getBanner is single-line');

var forestBanner = AsciiArtHeaders.getBanner('Dark Forest');
assert(forestBanner.indexOf('Dark Forest') !== -1, 'getBanner includes forest title');

// getBanner with type override
var coastalBanner = AsciiArtHeaders.getBanner('Some Place', { type: 'coastal' });
assert(coastalBanner.indexOf('~') !== -1, 'getBanner type override uses coastal brackets');

// getBanner with null title
var nullBanner = AsciiArtHeaders.getBanner(null);
assert(nullBanner.indexOf('Unknown Location') !== -1, 'getBanner null title uses "Unknown Location"');

// All types produce unique banners
console.log('\n-- all types produce non-empty banners --');
Object.keys(AsciiArtHeaders.TYPES).forEach(function (typeKey) {
  var type = AsciiArtHeaders.TYPES[typeKey];
  var banner = AsciiArtHeaders.getBanner('Test Location', { type: type });
  assert(banner.length > 0 && banner.indexOf('Test Location') !== -1,
    'getBanner for type ' + type + ' includes title');
});

// ---- BORDER_LINES coverage ----
console.log('\n-- BORDER_LINES all types defined --');
var expectedTypes = ['town', 'forest', 'mountain', 'dungeon', 'cave', 'coastal', 'inn', 'castle', 'shop', 'default'];
expectedTypes.forEach(function (t) {
  assert(typeof AsciiArtHeaders.BORDER_LINES[t] === 'string' && AsciiArtHeaders.BORDER_LINES[t].length > 0,
    'BORDER_LINES.' + t + ' is a non-empty string');
});

// ---- Summary ----
console.log('\n-----------------------------------------');
console.log('Tests passed:', passed);
console.log('Tests failed:', failed);
if (failed > 0) process.exit(1);
