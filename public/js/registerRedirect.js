/**
 * Registration success redirect handler.
 * Shows a success message and redirects to the login page after a short delay.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const RegisterRedirect = (() => {
  const DEFAULT_LOGIN_URL = '/login.html';
  const DEFAULT_DELAY_MS = 1500;

  /**
   * Show the success message and redirect to the login page.
   * @param {HTMLElement} successEl - The element to display the success message in
   * @param {object} [options]
   * @param {string} [options.loginUrl] - URL to redirect to (default: /login.html)
   * @param {number} [options.delayMs] - Delay before redirect in ms (default: 1500)
   * @param {Function} [options.timerFn] - setTimeout replacement for testing
   * @param {Function} [options.redirectFn] - Redirect function replacement for testing
   * @param {string} [options.message] - Success message text override
   */
  function handleRegistrationSuccess(successEl, options) {
    const opts = options || {};
    const loginUrl = opts.loginUrl || DEFAULT_LOGIN_URL;
    const delayMs = opts.delayMs !== undefined ? opts.delayMs : DEFAULT_DELAY_MS;
    const timerFn = opts.timerFn || setTimeout;
    const redirectFn = opts.redirectFn || function(url) { window.location.href = url; };
    const message = opts.message || 'Account created! Redirecting to login...';

    successEl.textContent = message;
    successEl.classList.remove('hidden');

    timerFn(function() { redirectFn(loginUrl); }, delayMs);
  }

  return { handleRegistrationSuccess };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RegisterRedirect;
}
