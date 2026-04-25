var ItemRarityColor = (function () {
  var RARITIES = {
    COMMON: 'common',
    UNCOMMON: 'uncommon',
    RARE: 'rare',
    EPIC: 'epic',
    LEGENDARY: 'legendary',
    ARTIFACT: 'artifact',
    QUEST: 'quest'
  };

  // CSS color values for each rarity tier
  var RARITY_COLORS = {
    common: '#9ca3af',
    uncommon: '#4ade80',
    rare: '#60a5fa',
    epic: '#c084fc',
    legendary: '#fb923c',
    artifact: '#f43f5e',
    quest: '#e8b84b'
  };

  // Human-readable rarity labels
  var RARITY_LABELS = {
    common: 'Common',
    uncommon: 'Uncommon',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
    artifact: 'Artifact',
    quest: 'Quest Item'
  };

  // Rarity tier order (lowest to highest)
  var RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'quest'];

  function normalizeRarity(rarity) {
    if (!rarity || typeof rarity !== 'string') return 'common';
    return rarity.toLowerCase().trim();
  }

  function isValidRarity(rarity) {
    if (!rarity || typeof rarity !== 'string') return false;
    return RARITY_ORDER.indexOf(rarity.toLowerCase().trim()) !== -1;
  }

  function getColor(rarity) {
    var normalized = normalizeRarity(rarity);
    return RARITY_COLORS[normalized] || RARITY_COLORS.common;
  }

  function getLabel(rarity) {
    var normalized = normalizeRarity(rarity);
    return RARITY_LABELS[normalized] || RARITY_LABELS.common;
  }

  function getTier(rarity) {
    var normalized = normalizeRarity(rarity);
    var idx = RARITY_ORDER.indexOf(normalized);
    return idx === -1 ? 0 : idx;
  }

  function compare(rarityA, rarityB) {
    return getTier(rarityA) - getTier(rarityB);
  }

  function colorizeText(text, rarity) {
    var color = getColor(rarity);
    return '<span style="color:' + color + ';">' + text + '</span>';
  }

  function applyToElement(el, rarity) {
    if (!el) return;
    el.style.color = getColor(rarity);
  }

  return {
    RARITIES: RARITIES,
    RARITY_COLORS: RARITY_COLORS,
    RARITY_LABELS: RARITY_LABELS,
    RARITY_ORDER: RARITY_ORDER,
    isValidRarity: isValidRarity,
    getColor: getColor,
    getLabel: getLabel,
    getTier: getTier,
    compare: compare,
    colorizeText: colorizeText,
    applyToElement: applyToElement
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ItemRarityColor;
}
