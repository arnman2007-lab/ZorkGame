/**
 * Client-side login form validation.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const LoginValidation = (() => {
  /**
   * Validate login identifier (username or email).
   * Rules: not empty, at least 3 characters.
   * @param {string} identifier
   * @returns {{ valid: boolean, error: string }}
   */
  function validateIdentifier(identifier) {
    if (!identifier || identifier.length === 0) {
      return { valid: false, error: 'Username or email is required.' };
    }
    if (identifier.length < 3) {
      return { valid: false, error: 'Must be at least 3 characters.' };
    }
    return { valid: true, error: '' };
  }

  /**
   * Validate password for login.
   * Rules: not empty.
   * @param {string} password
   * @returns {{ valid: boolean, error: string }}
   */
  function validatePassword(password) {
    if (!password || password.length === 0) {
      return { valid: false, error: 'Password is required.' };
    }
    return { valid: true, error: '' };
  }

  /**
   * Validate all login fields at once.
   * @param {{ identifier: string, password: string }} fields
   * @returns {{ valid: boolean, errors: { identifier?: string, password?: string } }}
   */
  function validateLoginForm(fields) {
    const errors = {};

    const identifierResult = validateIdentifier(fields.identifier);
    if (!identifierResult.valid) errors.identifier = identifierResult.error;

    const passwordResult = validatePassword(fields.password);
    if (!passwordResult.valid) errors.password = passwordResult.error;

    return { valid: Object.keys(errors).length === 0, errors };
  }

  return {
    validateIdentifier,
    validatePassword,
    validateLoginForm,
  };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LoginValidation;
}
