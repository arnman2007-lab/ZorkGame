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
  function _lockLabel(character) {
    if (!character.is_locked) return '';
    var exp = character.lock_expires_at ? new Date(character.lock_expires_at) : null;
    var until = exp ? ' until ' + exp.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ' (indefinite)';
    var reason = character.lock_reason ? escapeHtml(character.lock_reason) : 'No reason given';
    return `<div class="mt-1 px-2 py-1 bg-red-950 border border-red-800 rounded text-xs text-red-300">
      Locked${escapeHtml(until)} &mdash; ${reason}
    </div>`;
  }

  function render(character) {
    var locked = !!character.is_locked;
    var borderClass = locked ? 'border-red-800' : 'border-slate-700';
    return `
      <div class="character-card bg-slate-800 border ${borderClass} rounded-lg p-4 flex flex-col gap-2">
        <div class="flex items-start justify-between">
          <span class="character-name font-semibold ${locked ? 'text-red-400' : 'text-amber-400'}">${escapeHtml(character.name)}</span>
          <span class="character-level text-xs text-slate-400">Lv ${escapeHtml(character.level)}</span>
        </div>
        <div class="character-race-class text-sm text-slate-300">
          ${escapeHtml(character.race)} ${escapeHtml(character.class)}
        </div>
        ${_lockLabel(character)}
        <div class="flex gap-2 mt-2">
          ${locked
            ? `<button class="flex-1 bg-slate-700 text-slate-500 rounded px-3 py-1 text-sm cursor-not-allowed" disabled title="Character is locked by admin">Locked</button>`
            : `<button class="character-play-btn flex-1 bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold rounded px-3 py-1 text-sm transition-colors" onclick="handleCharacterSelect(${Number(character.id)})">Play</button>`
          }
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
