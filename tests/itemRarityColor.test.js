'use strict';

const ItemRarityColor = require('../public/js/itemRarityColor');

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

// ---- RARITIES constant ----
console.log('\n-- RARITIES constant --');
assertEqual(ItemRarityColor.RARITIES.COMMON, 'common', 'RARITIES.COMMON is "common"');
assertEqual(ItemRarityColor.RARITIES.UNCOMMON, 'uncommon', 'RARITIES.UNCOMMON is "uncommon"');
assertEqual(ItemRarityColor.RARITIES.RARE, 'rare', 'RARITIES.RARE is "rare"');
assertEqual(ItemRarityColor.RARITIES.EPIC, 'epic', 'RARITIES.EPIC is "epic"');
assertEqual(ItemRarityColor.RARITIES.LEGENDARY, 'legendary', 'RARITIES.LEGENDARY is "legendary"');

// ---- RARITY_COLORS ----
console.log('\n-- RARITY_COLORS --');
assert(typeof ItemRarityColor.RARITY_COLORS.common === 'string', 'RARITY_COLORS.common is a string');
assert(typeof ItemRarityColor.RARITY_COLORS.uncommon === 'string', 'RARITY_COLORS.uncommon is a string');
assert(typeof ItemRarityColor.RARITY_COLORS.rare === 'string', 'RARITY_COLORS.rare is a string');
assert(typeof ItemRarityColor.RARITY_COLORS.epic === 'string', 'RARITY_COLORS.epic is a string');
assert(typeof ItemRarityColor.RARITY_COLORS.legendary === 'string', 'RARITY_COLORS.legendary is a string');
assert(ItemRarityColor.RARITY_COLORS.uncommon !== ItemRarityColor.RARITY_COLORS.common, 'uncommon color differs from common');
assert(ItemRarityColor.RARITY_COLORS.rare !== ItemRarityColor.RARITY_COLORS.common, 'rare color differs from common');
assert(ItemRarityColor.RARITY_COLORS.epic !== ItemRarityColor.RARITY_COLORS.rare, 'epic color differs from rare');
assert(ItemRarityColor.RARITY_COLORS.legendary !== ItemRarityColor.RARITY_COLORS.epic, 'legendary color differs from epic');

// ---- RARITY_LABELS ----
console.log('\n-- RARITY_LABELS --');
assertEqual(ItemRarityColor.RARITY_LABELS.common, 'Common', 'RARITY_LABELS.common is "Common"');
assertEqual(ItemRarityColor.RARITY_LABELS.uncommon, 'Uncommon', 'RARITY_LABELS.uncommon is "Uncommon"');
assertEqual(ItemRarityColor.RARITY_LABELS.rare, 'Rare', 'RARITY_LABELS.rare is "Rare"');
assertEqual(ItemRarityColor.RARITY_LABELS.epic, 'Epic', 'RARITY_LABELS.epic is "Epic"');
assertEqual(ItemRarityColor.RARITY_LABELS.legendary, 'Legendary', 'RARITY_LABELS.legendary is "Legendary"');

// ---- RARITY_ORDER ----
console.log('\n-- RARITY_ORDER --');
assert(Array.isArray(ItemRarityColor.RARITY_ORDER), 'RARITY_ORDER is an array');
assertEqual(ItemRarityColor.RARITY_ORDER.length, 5, 'RARITY_ORDER has 5 entries');
assertEqual(ItemRarityColor.RARITY_ORDER[0], 'common', 'RARITY_ORDER[0] is "common"');
assertEqual(ItemRarityColor.RARITY_ORDER[4], 'legendary', 'RARITY_ORDER[4] is "legendary"');

// ---- isValidRarity ----
console.log('\n-- isValidRarity --');
assert(ItemRarityColor.isValidRarity('common'), 'isValidRarity: common -> true');
assert(ItemRarityColor.isValidRarity('uncommon'), 'isValidRarity: uncommon -> true');
assert(ItemRarityColor.isValidRarity('rare'), 'isValidRarity: rare -> true');
assert(ItemRarityColor.isValidRarity('epic'), 'isValidRarity: epic -> true');
assert(ItemRarityColor.isValidRarity('legendary'), 'isValidRarity: legendary -> true');
assert(ItemRarityColor.isValidRarity('RARE'), 'isValidRarity: "RARE" (uppercase) -> true');
assert(ItemRarityColor.isValidRarity('  rare  '), 'isValidRarity: "  rare  " (padded) -> true');
assert(!ItemRarityColor.isValidRarity('mythic'), 'isValidRarity: mythic -> false');
assert(!ItemRarityColor.isValidRarity(''), 'isValidRarity: "" -> false');
assert(!ItemRarityColor.isValidRarity(null), 'isValidRarity: null -> false');
assert(!ItemRarityColor.isValidRarity(undefined), 'isValidRarity: undefined -> false');
assert(!ItemRarityColor.isValidRarity(42), 'isValidRarity: 42 -> false');

// ---- getColor ----
console.log('\n-- getColor --');
assertEqual(ItemRarityColor.getColor('common'), ItemRarityColor.RARITY_COLORS.common, 'getColor: common');
assertEqual(ItemRarityColor.getColor('uncommon'), ItemRarityColor.RARITY_COLORS.uncommon, 'getColor: uncommon');
assertEqual(ItemRarityColor.getColor('rare'), ItemRarityColor.RARITY_COLORS.rare, 'getColor: rare');
assertEqual(ItemRarityColor.getColor('epic'), ItemRarityColor.RARITY_COLORS.epic, 'getColor: epic');
assertEqual(ItemRarityColor.getColor('legendary'), ItemRarityColor.RARITY_COLORS.legendary, 'getColor: legendary');
assertEqual(ItemRarityColor.getColor('EPIC'), ItemRarityColor.RARITY_COLORS.epic, 'getColor: EPIC (uppercase)');
assertEqual(ItemRarityColor.getColor('unknown'), ItemRarityColor.RARITY_COLORS.common, 'getColor: unknown -> fallback to common color');
assertEqual(ItemRarityColor.getColor(null), ItemRarityColor.RARITY_COLORS.common, 'getColor: null -> fallback to common color');
assertEqual(ItemRarityColor.getColor(undefined), ItemRarityColor.RARITY_COLORS.common, 'getColor: undefined -> fallback to common color');

// ---- getLabel ----
console.log('\n-- getLabel --');
assertEqual(ItemRarityColor.getLabel('common'), 'Common', 'getLabel: common -> "Common"');
assertEqual(ItemRarityColor.getLabel('uncommon'), 'Uncommon', 'getLabel: uncommon -> "Uncommon"');
assertEqual(ItemRarityColor.getLabel('rare'), 'Rare', 'getLabel: rare -> "Rare"');
assertEqual(ItemRarityColor.getLabel('epic'), 'Epic', 'getLabel: epic -> "Epic"');
assertEqual(ItemRarityColor.getLabel('legendary'), 'Legendary', 'getLabel: legendary -> "Legendary"');
assertEqual(ItemRarityColor.getLabel('RARE'), 'Rare', 'getLabel: RARE (uppercase) -> "Rare"');
assertEqual(ItemRarityColor.getLabel('unknown'), 'Common', 'getLabel: unknown -> fallback to "Common"');
assertEqual(ItemRarityColor.getLabel(null), 'Common', 'getLabel: null -> fallback to "Common"');

// ---- getTier ----
console.log('\n-- getTier --');
assertEqual(ItemRarityColor.getTier('common'), 0, 'getTier: common -> 0');
assertEqual(ItemRarityColor.getTier('uncommon'), 1, 'getTier: uncommon -> 1');
assertEqual(ItemRarityColor.getTier('rare'), 2, 'getTier: rare -> 2');
assertEqual(ItemRarityColor.getTier('epic'), 3, 'getTier: epic -> 3');
assertEqual(ItemRarityColor.getTier('legendary'), 4, 'getTier: legendary -> 4');
assertEqual(ItemRarityColor.getTier('unknown'), 0, 'getTier: unknown -> 0 (default)');
assertEqual(ItemRarityColor.getTier(null), 0, 'getTier: null -> 0 (default)');

// ---- compare ----
console.log('\n-- compare --');
assert(ItemRarityColor.compare('common', 'rare') < 0, 'compare: common < rare');
assert(ItemRarityColor.compare('legendary', 'epic') > 0, 'compare: legendary > epic');
assert(ItemRarityColor.compare('rare', 'rare') === 0, 'compare: rare === rare');
assert(ItemRarityColor.compare('uncommon', 'legendary') < 0, 'compare: uncommon < legendary');
assert(ItemRarityColor.compare('epic', 'common') > 0, 'compare: epic > common');

// ---- colorizeText ----
console.log('\n-- colorizeText --');
var commonColor = ItemRarityColor.RARITY_COLORS.common;
var rareColor = ItemRarityColor.RARITY_COLORS.rare;
var legendaryColor = ItemRarityColor.RARITY_COLORS.legendary;

var result = ItemRarityColor.colorizeText('Iron Sword', 'common');
assert(result.indexOf('Iron Sword') !== -1, 'colorizeText: output contains text');
assert(result.indexOf(commonColor) !== -1, 'colorizeText: output contains common color');
assert(result.indexOf('<span') !== -1, 'colorizeText: output is a span element');

result = ItemRarityColor.colorizeText('Dragon Blade', 'legendary');
assert(result.indexOf('Dragon Blade') !== -1, 'colorizeText: legendary item text present');
assert(result.indexOf(legendaryColor) !== -1, 'colorizeText: legendary color present');

result = ItemRarityColor.colorizeText('Blue Staff', 'rare');
assert(result.indexOf(rareColor) !== -1, 'colorizeText: rare color present');

// ---- applyToElement ----
console.log('\n-- applyToElement --');
var mockEl = { style: { color: '' } };
ItemRarityColor.applyToElement(mockEl, 'rare');
assertEqual(mockEl.style.color, rareColor, 'applyToElement: sets element color to rare color');

ItemRarityColor.applyToElement(mockEl, 'legendary');
assertEqual(mockEl.style.color, legendaryColor, 'applyToElement: sets element color to legendary color');

ItemRarityColor.applyToElement(null, 'rare');
assert(true, 'applyToElement: null element does not throw');

// ---- integration: tooltip-like use ----
console.log('\n-- integration: tooltip rarity label --');
var epicColor = ItemRarityColor.RARITY_COLORS.epic;
var span = ItemRarityColor.colorizeText('Shadow Cloak', 'epic');
assert(span.indexOf(epicColor) !== -1, 'integration: epic item gets epic color in span');
assert(span.indexOf('Shadow Cloak') !== -1, 'integration: item name preserved in span');
assertEqual(ItemRarityColor.getLabel('epic'), 'Epic', 'integration: getLabel returns "Epic" for rarity display');

// ---- summary ----
console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
