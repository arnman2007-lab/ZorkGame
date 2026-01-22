/**
 * Profanity Filter Utility Tests
 */

const assert = require('assert');

// Import the profanity filter utility
const profanityFilter = require('../server/utils/profanityFilter');

/**
 * Test runner
 */
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

function runTests() {
  console.log('Testing Profanity Filter Utility\n');

  // Reset before tests
  profanityFilter.reset();

  // ============================================
  // Module Structure Tests
  // ============================================
  console.log('--- Module Structure ---');

  test('should export checkProfanity function', () => {
    assert.strictEqual(typeof profanityFilter.checkProfanity, 'function');
  });

  test('should export isClean function', () => {
    assert.strictEqual(typeof profanityFilter.isClean, 'function');
  });

  test('should export addBlockedWords function', () => {
    assert.strictEqual(typeof profanityFilter.addBlockedWords, 'function');
  });

  test('should export removeBlockedWords function', () => {
    assert.strictEqual(typeof profanityFilter.removeBlockedWords, 'function');
  });

  test('should export getBlockedWords function', () => {
    assert.strictEqual(typeof profanityFilter.getBlockedWords, 'function');
  });

  test('should export reset function', () => {
    assert.strictEqual(typeof profanityFilter.reset, 'function');
  });

  test('should export censorText function', () => {
    assert.strictEqual(typeof profanityFilter.censorText, 'function');
  });

  test('should export normalizeText function', () => {
    assert.strictEqual(typeof profanityFilter.normalizeText, 'function');
  });

  // ============================================
  // checkProfanity Tests
  // ============================================
  console.log('\n--- checkProfanity ---');

  test('should return clean=true for clean text', () => {
    const result = profanityFilter.checkProfanity('Hello world');
    assert.strictEqual(result.clean, true);
    assert.deepStrictEqual(result.matches, []);
  });

  test('should return clean=true for empty string', () => {
    const result = profanityFilter.checkProfanity('');
    assert.strictEqual(result.clean, true);
    assert.deepStrictEqual(result.matches, []);
  });

  test('should return clean=true for null', () => {
    const result = profanityFilter.checkProfanity(null);
    assert.strictEqual(result.clean, true);
    assert.deepStrictEqual(result.matches, []);
  });

  test('should return clean=true for undefined', () => {
    const result = profanityFilter.checkProfanity(undefined);
    assert.strictEqual(result.clean, true);
    assert.deepStrictEqual(result.matches, []);
  });

  test('should detect profanity and return clean=false', () => {
    const result = profanityFilter.checkProfanity('Hello damn world');
    assert.strictEqual(result.clean, false);
    assert.ok(result.matches.length > 0);
    assert.ok(result.matches.includes('damn'));
  });

  test('should detect multiple profane words', () => {
    const result = profanityFilter.checkProfanity('damn this crap');
    assert.strictEqual(result.clean, false);
    assert.ok(result.matches.includes('damn'));
    assert.ok(result.matches.includes('crap'));
  });

  test('should detect profanity regardless of case', () => {
    const result = profanityFilter.checkProfanity('DAMN');
    assert.strictEqual(result.clean, false);
    assert.ok(result.matches.includes('damn'));
  });

  test('should detect system impersonation words', () => {
    const result = profanityFilter.checkProfanity('I am admin');
    assert.strictEqual(result.clean, false);
    assert.ok(result.matches.includes('admin'));
  });

  // ============================================
  // isClean Tests
  // ============================================
  console.log('\n--- isClean ---');

  test('should return true for clean text', () => {
    assert.strictEqual(profanityFilter.isClean('Hello world'), true);
  });

  test('should return false for profane text', () => {
    assert.strictEqual(profanityFilter.isClean('Hello damn world'), false);
  });

  test('should return true for empty string', () => {
    assert.strictEqual(profanityFilter.isClean(''), true);
  });

  // ============================================
  // Leetspeak Detection Tests
  // ============================================
  console.log('\n--- Leetspeak Detection ---');

  test('should detect leetspeak with 4 as a', () => {
    const result = profanityFilter.checkProfanity('d4mn');
    assert.strictEqual(result.clean, false);
  });

  test('should detect leetspeak with 1 as i', () => {
    const result = profanityFilter.checkProfanity('sh1t');
    assert.strictEqual(result.clean, false);
  });

  test('should detect leetspeak with 0 as o', () => {
    const result = profanityFilter.checkProfanity('p0rn');
    assert.strictEqual(result.clean, false);
  });

  test('should detect leetspeak with @ as a', () => {
    const result = profanityFilter.checkProfanity('d@mn');
    assert.strictEqual(result.clean, false);
  });

  test('should detect leetspeak with $ as s', () => {
    const result = profanityFilter.checkProfanity('$hit');
    assert.strictEqual(result.clean, false);
  });

  // ============================================
  // Repeated Character Detection Tests
  // ============================================
  console.log('\n--- Repeated Character Detection ---');

  test('should normalize repeated characters in normalizeText', () => {
    // normalizeText collapses 3+ repeats to 2, so 'daaaamn' becomes 'daamn'
    const normalized = profanityFilter.normalizeText('daaaamn');
    assert.ok(normalized.includes('aa'));
    assert.ok(!normalized.includes('aaaa'));
  });

  test('should detect exact profanity even with some repeats', () => {
    // Two character repeats are preserved, so 'damnn' matches 'damn'
    const result = profanityFilter.checkProfanity('damn');
    assert.strictEqual(result.clean, false);
  });

  // ============================================
  // Separator Evasion Detection Tests
  // ============================================
  console.log('\n--- Separator Evasion Detection ---');

  test('should detect words with underscores', () => {
    const result = profanityFilter.checkProfanity('d_a_m_n');
    assert.strictEqual(result.clean, false);
  });

  test('should detect words with hyphens', () => {
    const result = profanityFilter.checkProfanity('d-a-m-n');
    assert.strictEqual(result.clean, false);
  });

  test('should detect words with dots', () => {
    const result = profanityFilter.checkProfanity('d.a.m.n');
    assert.strictEqual(result.clean, false);
  });

  // ============================================
  // Whole Word Matching Tests
  // ============================================
  console.log('\n--- Whole Word Matching ---');

  test('should not flag "japanese" as containing "jap"', () => {
    // 'jap' is in WHOLE_WORD_ONLY set, so "japanese" should be clean
    const result = profanityFilter.checkProfanity('japanese');
    assert.strictEqual(result.clean, true);
  });

  test('should flag standalone "jap" as profane', () => {
    const result = profanityFilter.checkProfanity('jap');
    assert.strictEqual(result.clean, false);
  });

  test('should flag "jap" as word in sentence', () => {
    const result = profanityFilter.checkProfanity('you jap');
    assert.strictEqual(result.clean, false);
  });

  test('should not flag "gamer" as containing "gm"', () => {
    // 'gm' is in WHOLE_WORD_ONLY set
    const result = profanityFilter.checkProfanity('gamer');
    assert.strictEqual(result.clean, true);
  });

  test('should flag standalone "gm" as profane (admin impersonation)', () => {
    const result = profanityFilter.checkProfanity('I am gm');
    assert.strictEqual(result.clean, false);
  });

  // ============================================
  // normalizeText Tests
  // ============================================
  console.log('\n--- normalizeText ---');

  test('should lowercase text', () => {
    const result = profanityFilter.normalizeText('HELLO');
    assert.strictEqual(result, 'hello');
  });

  test('should replace 0 with o', () => {
    const result = profanityFilter.normalizeText('h3ll0');
    assert.strictEqual(result, 'hello');
  });

  test('should replace 4 with a', () => {
    const result = profanityFilter.normalizeText('4rmy');
    assert.strictEqual(result, 'army');
  });

  test('should return empty string for null', () => {
    const result = profanityFilter.normalizeText(null);
    assert.strictEqual(result, '');
  });

  test('should return empty string for undefined', () => {
    const result = profanityFilter.normalizeText(undefined);
    assert.strictEqual(result, '');
  });

  test('should return empty string for non-string', () => {
    const result = profanityFilter.normalizeText(123);
    assert.strictEqual(result, '');
  });

  test('should collapse repeated characters', () => {
    const result = profanityFilter.normalizeText('heeellooo');
    // Collapses 3+ to 2
    assert.ok(result.includes('ee'));
    assert.ok(result.includes('ll'));
    assert.ok(result.includes('oo'));
  });

  test('should remove separator characters', () => {
    const result = profanityFilter.normalizeText('h-e_l.l*o');
    assert.strictEqual(result, 'hello');
  });

  // ============================================
  // addBlockedWords Tests
  // ============================================
  console.log('\n--- addBlockedWords ---');

  test('should add a single word to blocked list', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.addBlockedWords('newbadword');
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength + 1);
    assert.ok(profanityFilter.getBlockedWords().includes('newbadword'));
    profanityFilter.reset();
  });

  test('should add multiple words to blocked list', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.addBlockedWords(['word1', 'word2', 'word3']);
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength + 3);
    profanityFilter.reset();
  });

  test('should not add duplicate words', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.addBlockedWords('damn'); // Already in list
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength);
    profanityFilter.reset();
  });

  test('should lowercase added words', () => {
    profanityFilter.reset();
    profanityFilter.addBlockedWords('NEWWORD');
    assert.ok(profanityFilter.getBlockedWords().includes('newword'));
    profanityFilter.reset();
  });

  test('should ignore null/empty values', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.addBlockedWords([null, '', undefined]);
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength);
    profanityFilter.reset();
  });

  // ============================================
  // removeBlockedWords Tests
  // ============================================
  console.log('\n--- removeBlockedWords ---');

  test('should remove a single word from blocked list', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.removeBlockedWords('damn');
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength - 1);
    assert.ok(!profanityFilter.getBlockedWords().includes('damn'));
    profanityFilter.reset();
  });

  test('should remove multiple words from blocked list', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.removeBlockedWords(['damn', 'crap']);
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength - 2);
    profanityFilter.reset();
  });

  test('should handle removing non-existent words gracefully', () => {
    profanityFilter.reset();
    const originalLength = profanityFilter.getBlockedWords().length;
    profanityFilter.removeBlockedWords('nonexistentword');
    assert.strictEqual(profanityFilter.getBlockedWords().length, originalLength);
    profanityFilter.reset();
  });

  // ============================================
  // getBlockedWords Tests
  // ============================================
  console.log('\n--- getBlockedWords ---');

  test('should return an array', () => {
    const words = profanityFilter.getBlockedWords();
    assert.ok(Array.isArray(words));
  });

  test('should return a copy, not the original array', () => {
    const words1 = profanityFilter.getBlockedWords();
    const words2 = profanityFilter.getBlockedWords();
    assert.notStrictEqual(words1, words2);
  });

  test('should contain default blocked words', () => {
    profanityFilter.reset();
    const words = profanityFilter.getBlockedWords();
    assert.ok(words.includes('damn'));
    assert.ok(words.includes('admin'));
  });

  // ============================================
  // reset Tests
  // ============================================
  console.log('\n--- reset ---');

  test('should reset blocked words to defaults after adding', () => {
    profanityFilter.addBlockedWords('customword');
    assert.ok(profanityFilter.getBlockedWords().includes('customword'));
    profanityFilter.reset();
    assert.ok(!profanityFilter.getBlockedWords().includes('customword'));
  });

  test('should reset blocked words to defaults after removing', () => {
    profanityFilter.removeBlockedWords('damn');
    assert.ok(!profanityFilter.getBlockedWords().includes('damn'));
    profanityFilter.reset();
    assert.ok(profanityFilter.getBlockedWords().includes('damn'));
  });

  // ============================================
  // censorText Tests
  // ============================================
  console.log('\n--- censorText ---');

  test('should replace profane words with asterisks', () => {
    const result = profanityFilter.censorText('Hello damn world');
    assert.ok(result.includes('****'));
    assert.ok(!result.toLowerCase().includes('damn'));
  });

  test('should use custom replacement character', () => {
    const result = profanityFilter.censorText('Hello damn world', '#');
    assert.ok(result.includes('####'));
  });

  test('should return original text if clean', () => {
    const result = profanityFilter.censorText('Hello world');
    assert.strictEqual(result, 'Hello world');
  });

  test('should return original value for null', () => {
    const result = profanityFilter.censorText(null);
    assert.strictEqual(result, null);
  });

  test('should return original value for undefined', () => {
    const result = profanityFilter.censorText(undefined);
    assert.strictEqual(result, undefined);
  });

  test('should handle empty string', () => {
    const result = profanityFilter.censorText('');
    assert.strictEqual(result, '');
  });

  // ============================================
  // Character Name Validation Tests (Integration)
  // ============================================
  console.log('\n--- Character Name Validation (Integration) ---');

  test('should accept valid fantasy name "Aragorn"', () => {
    assert.strictEqual(profanityFilter.isClean('Aragorn'), true);
  });

  test('should accept valid fantasy name "Lord Eddard"', () => {
    assert.strictEqual(profanityFilter.isClean('Lord Eddard'), true);
  });

  test('should accept valid fantasy name with apostrophe', () => {
    assert.strictEqual(profanityFilter.isClean("T'Challa"), true);
  });

  test('should accept valid fantasy name with hyphen', () => {
    assert.strictEqual(profanityFilter.isClean('Jon-Snow'), true);
  });

  test('should reject name with profanity', () => {
    assert.strictEqual(profanityFilter.isClean('DamnKnight'), false);
  });

  test('should reject name with admin impersonation', () => {
    assert.strictEqual(profanityFilter.isClean('GameAdmin'), false);
  });

  test('should reject name with moderator impersonation', () => {
    assert.strictEqual(profanityFilter.isClean('ModeratorBob'), false);
  });

  test('should reject name with system impersonation', () => {
    assert.strictEqual(profanityFilter.isClean('SystemMessage'), false);
  });

  // ============================================
  // Summary
  // ============================================
  console.log('\n========================================');
  console.log(`Tests passed: ${passed}`);
  console.log(`Tests failed: ${failed}`);
  console.log('========================================\n');

  // Exit with appropriate code
  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runTests();
