'use strict';

// LogoutConfirmService: intercepts logout and shows a confirmation modal
// when the player is currently in combat.
var LogoutConfirmService = (function () {
  var _inCombat = false;

  var CONFIRM_MESSAGE = 'You are currently in combat. Logging out will forfeit the battle. Are you sure you want to logout?';

  // Set whether the player is currently in combat.
  function setInCombat(state) {
    _inCombat = !!state;
  }

  // Returns true if the player is currently in combat.
  function isInCombat() {
    return _inCombat;
  }

  // Attempt logout. If in combat, shows a confirmation modal.
  // onLogout: called when logout is confirmed (or immediately if not in combat)
  // options: { confirmModal } - inject ConfirmModal for testing; falls back to global ConfirmModal
  function attemptLogout(onLogout, options) {
    var modal = (options && options.confirmModal) ||
      (typeof ConfirmModal !== 'undefined' ? ConfirmModal : null);

    if (!_inCombat) {
      if (typeof onLogout === 'function') onLogout();
      return;
    }

    if (!modal) {
      // No modal available — fall back to plain confirm()
      var win = (options && options.window) || (typeof window !== 'undefined' ? window : null);
      var ok = win ? win.confirm(CONFIRM_MESSAGE) : true;
      if (ok && typeof onLogout === 'function') onLogout();
      return;
    }

    modal.open(CONFIRM_MESSAGE, {
      confirmLabel: 'Logout',
      cancelLabel: 'Stay',
      onConfirm: function () {
        if (typeof onLogout === 'function') onLogout();
      },
      onCancel: null
    });
  }

  // Reset internal state for test isolation.
  function _reset() {
    _inCombat = false;
  }

  return {
    CONFIRM_MESSAGE: CONFIRM_MESSAGE,
    setInCombat: setInCombat,
    isInCombat: isInCombat,
    attemptLogout: attemptLogout,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = LogoutConfirmService;
}
