'use strict';

// AsciiArtHeaders: generates decorative ASCII art headers for location titles.
// Purely functional — no DOM required, works in Node.js tests.
var AsciiArtHeaders = (function () {

  // Location type constants
  var TYPES = {
    TOWN:     'town',
    FOREST:   'forest',
    MOUNTAIN: 'mountain',
    DUNGEON:  'dungeon',
    CAVE:     'cave',
    COASTAL:  'coastal',
    INN:      'inn',
    CASTLE:   'castle',
    SHOP:     'shop',
    DEFAULT:  'default'
  };

  // Keywords that trigger each type (checked in order, first match wins)
  var TYPE_KEYWORDS = {
    town:     ['town', 'city', 'village', 'gate', 'square', 'district', 'plaza', 'crossroads', 'market place'],
    forest:   ['forest', 'woods', 'grove', 'jungle', 'thicket', 'woodland', 'clearing', 'glade'],
    mountain: ['mountain', 'peak', 'summit', 'cliff', 'ridge', 'pass', 'highland', 'hill', 'crag'],
    dungeon:  ['dungeon', 'vault', 'prison', 'cell', 'chamber', 'tomb', 'crypt', 'catacomb'],
    cave:     ['cave', 'cavern', 'grotto', 'tunnel', 'underground', 'mine', 'burrow', 'pit'],
    coastal:  ['coast', 'beach', 'shore', 'ocean', 'harbor', 'port', 'bay', 'cove', 'dock', 'pier', 'sea'],
    inn:      ['inn', 'tavern', 'pub', 'lodge', 'hostel', 'alehouse'],
    castle:   ['castle', 'keep', 'tower', 'fortress', 'citadel', 'bastion', 'stronghold'],
    shop:     ['shop', 'store', 'trader', 'merchant', 'blacksmith', 'alchemist', 'apothecary']
  };

  // Fixed-width border lines used above and below the location title
  var BORDER_LINES = {
    town:     '+--+--+--+--+--+--+',
    forest:   ' ^  ^  ^  ^  ^  ^ ',
    mountain: '/\\/\\/\\/\\/\\/',
    dungeon:  '#-#-#-#-#-#-#-#-#',
    cave:     '. . . . . . . . . ',
    coastal:  '~ ~ ~ ~ ~ ~ ~ ~ ~',
    inn:      '[==================]',
    castle:   '[|][|][|][|][|][|]',
    shop:     '$--$--$--$--$--$--$',
    default:  '-------------------'
  };

  // Single-line banner wrappers (prefix, suffix) around the location title
  var BANNER_WRAPPERS = {
    town:     ['+[', ']+'],
    forest:   ['-{', '}-'],
    mountain: ['/[', ']/'],
    dungeon:  ['#[', ']#'],
    cave:     ['([', '])'],
    coastal:  ['~[', ']~'],
    inn:      ['[|', '|]'],
    castle:   ['|[', ']|'],
    shop:     ['$[', ']$'],
    default:  ['=[', ']=' ]
  };

  /**
   * Detect location type from title keywords.
   * @param {string} title - Location title
   * @returns {string} Location type constant
   */
  function detectType(title) {
    if (!title || typeof title !== 'string') return TYPES.DEFAULT;
    var lower = title.toLowerCase();
    var typeNames = Object.keys(TYPE_KEYWORDS);
    for (var i = 0; i < typeNames.length; i++) {
      var typeName = typeNames[i];
      var keywords = TYPE_KEYWORDS[typeName];
      for (var j = 0; j < keywords.length; j++) {
        if (lower.indexOf(keywords[j]) !== -1) {
          return typeName;
        }
      }
    }
    return TYPES.DEFAULT;
  }

  /**
   * Get the border line for a given location type.
   * @param {string} type - Location type
   * @returns {string} Border line string
   */
  function getBorderLine(type) {
    return BORDER_LINES[type] || BORDER_LINES.default;
  }

  /**
   * Format a multi-line ASCII art header for a location title.
   * Returns: border \n  title \n border
   * @param {string} title - Location title
   * @param {Object} [options] - Options: { type }
   * @returns {string} Formatted multi-line header
   */
  function formatHeader(title, options) {
    var opts = options || {};
    var type = opts.type || detectType(title);
    var border = getBorderLine(type);
    var displayTitle = (title && title.trim()) ? title : 'Unknown Location';
    return border + '\n  ' + displayTitle + '\n' + border;
  }

  /**
   * Get a single-line banner with type-appropriate brackets wrapping the title.
   * @param {string} title - Location title
   * @param {Object} [options] - Options: { type }
   * @returns {string} Single-line banner string
   */
  function getBanner(title, options) {
    var opts = options || {};
    var type = opts.type || detectType(title);
    var displayTitle = (title && title.trim()) ? title : 'Unknown Location';
    var wrap = BANNER_WRAPPERS[type] || BANNER_WRAPPERS.default;
    return wrap[0] + ' ' + displayTitle + ' ' + wrap[1];
  }

  return {
    TYPES: TYPES,
    TYPE_KEYWORDS: TYPE_KEYWORDS,
    BORDER_LINES: BORDER_LINES,
    BANNER_WRAPPERS: BANNER_WRAPPERS,
    detectType: detectType,
    getBorderLine: getBorderLine,
    formatHeader: formatHeader,
    getBanner: getBanner
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AsciiArtHeaders;
}
