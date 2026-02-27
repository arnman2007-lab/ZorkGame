/**
 * Character selection handler.
 * Persists the selected character ID to sessionStorage and navigates to the game.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const CharacterSelectionHandler = (() => {
  const SESSION_KEY = 'selected_character_id';
  const GAME_URL = '/game.html';

  /**
   * Get the storage backend.
   * @param {Object} [options]
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @returns {Storage|Object|null}
   */
  function getStorage(options) {
    if (options && options.storage) return options.storage;
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
    return null;
  }

  /**
   * Navigate to a URL.
   * @param {string} url
   * @param {Object} [options]
   * @param {Function} [options.navigate] - Custom navigation function (for testing)
   */
  function navigate(url, options) {
    if (options && typeof options.navigate === 'function') {
      options.navigate(url);
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.href = url;
    }
  }

  /**
   * Select a character: persist its ID and navigate to the game.
   * @param {number|string} characterId
   * @param {Object} [options]
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @param {Function} [options.navigate] - Custom navigation function (for testing)
   * @returns {{ success: boolean, error: string|null }}
   */
  function select(characterId, options) {
    if (characterId === null || characterId === undefined || characterId === '') {
      return { success: false, error: 'No character ID provided' };
    }
    const storage = getStorage(options);
    if (!storage) {
      return { success: false, error: 'Storage is not available' };
    }
    try {
      storage.setItem(SESSION_KEY, String(characterId));
      navigate(GAME_URL, options);
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to select character' };
    }
  }

  /**
   * Get the currently selected character ID from sessionStorage.
   * @param {Object} [options]
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @returns {string|null}
   */
  function getSelectedCharacterId(options) {
    const storage = getStorage(options);
    if (!storage) return null;
    try {
      return storage.getItem(SESSION_KEY);
    } catch (err) {
      return null;
    }
  }

  /**
   * Clear the stored character selection.
   * @param {Object} [options]
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @returns {{ success: boolean, error: string|null }}
   */
  function clearSelection(options) {
    const storage = getStorage(options);
    if (!storage) return { success: false, error: 'Storage is not available' };
    try {
      storage.removeItem(SESSION_KEY);
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to clear selection' };
    }
  }

  return { select, getSelectedCharacterId, clearSelection, SESSION_KEY, GAME_URL };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CharacterSelectionHandler;
}
