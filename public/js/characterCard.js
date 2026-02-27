/**
 * Character card renderer for the character selection screen.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const CharacterCard = (() => {
  /**
   * Escape HTML special characters to prevent XSS.
   * @param {*} str - value to escape
   * @returns {string}
   */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Render an HTML string for a single character card.
   * @param {{ id: number|string, name: string, level: number|string, race: string, class: string }} character
   * @returns {string} HTML string for the card
   */
  function render(character) {
    return `
      <div class="character-card bg-slate-800 border border-slate-700 rounded-lg p-4 flex flex-col gap-2">
        <div class="flex items-start justify-between">
          <span class="character-name font-semibold text-amber-400">${escapeHtml(character.name)}</span>
          <span class="character-level text-xs text-slate-400">Lv ${escapeHtml(character.level)}</span>
        </div>
        <div class="character-race-class text-sm text-slate-300">
          ${escapeHtml(character.race)} ${escapeHtml(character.class)}
        </div>
        <div class="flex gap-2 mt-2">
          <button
            class="character-play-btn flex-1 bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold rounded px-3 py-1 text-sm transition-colors"
            onclick="handleCharacterSelect(${Number(character.id)})">
            Play
          </button>
          <button
            class="character-delete-btn bg-red-900 hover:bg-red-800 text-red-300 hover:text-red-200 rounded px-3 py-1 text-sm transition-colors"
            data-character-id="${Number(character.id)}"
            data-character-name="${escapeHtml(character.name)}"
            onclick="handleDeleteCharacter(this.dataset.characterId, this.dataset.characterName)">
            Delete
          </button>
        </div>
      </div>
    `.trim();
  }

  return { render, escapeHtml };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CharacterCard;
}
