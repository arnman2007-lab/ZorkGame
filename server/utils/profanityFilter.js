/**
 * Profanity Filter Utility
 * Checks text for inappropriate words commonly filtered in games
 */

// Common profanity words and slurs that should be blocked
// This list is intentionally not exhaustive but covers common cases
const DEFAULT_BLOCKED_WORDS = [
  // Common profanity
  'fuck', 'fucking', 'fucker', 'fucked', 'fuk', 'fck',
  'shit', 'shitting', 'shitter', 'sht',
  'ass', 'asshole', 'arse', 'arsehole',
  'bitch', 'bitches', 'btch',
  'damn', 'damned', 'dammit',
  'crap', 'crappy',
  'dick', 'dicks', 'dickhead',
  'cock', 'cocks', 'cocksucker',
  'cunt', 'cunts',
  'bastard', 'bastards',
  'whore', 'whores',
  'slut', 'sluts',
  'piss', 'pissed', 'pissing',
  'pussy', 'pussies',
  'tits', 'titty', 'titties',
  'boob', 'boobs', 'booby',
  'fag', 'fags', 'faggot', 'faggots',
  'homo',
  'gay', // Only when used as slur context
  'retard', 'retarded', 'retards',
  'nigger', 'nigga', 'niggas',
  'chink', 'chinks',
  'spic', 'spics',
  'kike', 'kikes',
  'wetback',
  'beaner',
  'gook',
  'cracker',
  'honky',
  'jap', 'japs',
  // Sexual terms
  'porn', 'porno',
  'sex', 'sexy', 'sexual',
  'rape', 'rapist', 'raping',
  'molest',
  'pedophile', 'pedo',
  // Violence-related in gaming contexts that should be blocked
  'kill yourself', 'kys',
  // Common leetspeak variations
  'f4ck', 'sh1t', 'b1tch', 'a55', 'd1ck', 'c0ck',
  // Admin/system impersonation
  'admin', 'administrator', 'moderator', 'gamemaster', 'gm',
  'system', 'server', 'support', 'helpdesk',
];

// Words that should be blocked when they appear as whole words only
const WHOLE_WORD_ONLY = new Set([
  'ass', 'gay', 'jap', 'sex', 'gm',
]);

let blockedWords = [...DEFAULT_BLOCKED_WORDS];

/**
 * Normalize text for comparison
 * Removes common character substitutions used to bypass filters
 * @param {string} text - Text to normalize
 * @returns {string} - Normalized text
 */
function normalizeText(text) {
  if (!text || typeof text !== 'string') return '';

  return text
    .toLowerCase()
    // Replace common leetspeak substitutions
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i')
    // Remove repeated characters (e.g., "fuuuck" -> "fuck")
    .replace(/(.)\1{2,}/g, '$1$1')
    // Remove common separator characters used to evade filters
    .replace(/[_\-.*]/g, '');
}

/**
 * Check if text contains any blocked words
 * @param {string} text - Text to check
 * @returns {{ clean: boolean, matches: string[] }} - Result with clean status and matched words
 */
function checkProfanity(text) {
  if (!text || typeof text !== 'string') {
    return { clean: true, matches: [] };
  }

  const normalized = normalizeText(text);
  const matches = [];

  for (const word of blockedWords) {
    const normalizedWord = normalizeText(word);

    if (WHOLE_WORD_ONLY.has(word)) {
      // For whole-word matches, use word boundaries
      const regex = new RegExp(`\\b${escapeRegex(normalizedWord)}\\b`, 'i');
      if (regex.test(normalized)) {
        matches.push(word);
      }
    } else {
      // For other words, check if they appear anywhere in the text
      if (normalized.includes(normalizedWord)) {
        matches.push(word);
      }
    }
  }

  return {
    clean: matches.length === 0,
    matches: [...new Set(matches)] // Remove duplicates
  };
}

/**
 * Check if text is clean (no profanity)
 * @param {string} text - Text to check
 * @returns {boolean} - True if text is clean
 */
function isClean(text) {
  return checkProfanity(text).clean;
}

/**
 * Escape special regex characters
 * @param {string} string - String to escape
 * @returns {string} - Escaped string
 */
function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Add words to the blocked list
 * @param {string|string[]} words - Word or array of words to add
 */
function addBlockedWords(words) {
  const wordsArray = Array.isArray(words) ? words : [words];
  for (const word of wordsArray) {
    if (word && typeof word === 'string' && !blockedWords.includes(word.toLowerCase())) {
      blockedWords.push(word.toLowerCase());
    }
  }
}

/**
 * Remove words from the blocked list
 * @param {string|string[]} words - Word or array of words to remove
 */
function removeBlockedWords(words) {
  const wordsArray = Array.isArray(words) ? words : [words];
  const wordsToRemove = new Set(wordsArray.map(w => w.toLowerCase()));
  blockedWords = blockedWords.filter(w => !wordsToRemove.has(w));
}

/**
 * Get current blocked words list
 * @returns {string[]} - Copy of blocked words array
 */
function getBlockedWords() {
  return [...blockedWords];
}

/**
 * Reset blocked words to defaults
 */
function reset() {
  blockedWords = [...DEFAULT_BLOCKED_WORDS];
}

/**
 * Censor text by replacing blocked words with asterisks
 * @param {string} text - Text to censor
 * @param {string} [replacement='*'] - Character to use for replacement
 * @returns {string} - Censored text
 */
function censorText(text, replacement = '*') {
  if (!text || typeof text !== 'string') return text;

  let result = text;
  const normalized = normalizeText(text);

  for (const word of blockedWords) {
    const normalizedWord = normalizeText(word);

    // Find all occurrences of the word in the original text
    // We need to handle case-insensitive replacement on the original
    const regex = new RegExp(escapeRegex(word), 'gi');
    result = result.replace(regex, replacement.repeat(word.length));
  }

  return result;
}

module.exports = {
  checkProfanity,
  isClean,
  addBlockedWords,
  removeBlockedWords,
  getBlockedWords,
  reset,
  censorText,
  normalizeText
};
