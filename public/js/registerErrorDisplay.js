/**
 * Registration error display logic.
 * Processes an API result and returns display instructions for the registration form.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const RegisterErrorDisplay = (() => {
  /**
   * Process a failed registration API result into display instructions.
   *
   * @param {{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }} result
   * @returns {{ banner: string|null, fields: { username?: string, email?: string, password?: string } }}
   *   - banner: message to show in the global error div (null = hide it)
   *   - fields: per-field error messages to show inline
   */
  function processRegistrationError(result) {
    const fields = {};

    if (result.networkError) {
      return {
        banner: 'Network error. Please check your connection and try again.',
        fields,
      };
    }

    const data = result.data || {};

    // 400: server-side field validation errors (e.g. data.errors.username)
    if (result.status === 400 && data.errors && typeof data.errors === 'object') {
      if (data.errors.username) fields.username = data.errors.username;
      if (data.errors.email)    fields.email    = data.errors.email;
      if (data.errors.password) fields.password = data.errors.password;

      const banner = Object.keys(fields).length > 0
        ? 'Please fix the errors above.'
        : result.message || 'Validation failed.';

      return { banner, fields };
    }

    // 409: conflict — username or email already taken
    if (result.status === 409) {
      const field = data.details && data.details.field;
      if (field === 'username') {
        fields.username = result.message || 'Username already exists.';
        return { banner: fields.username, fields };
      }
      if (field === 'email') {
        fields.email = result.message || 'Email already exists.';
        return { banner: fields.email, fields };
      }
    }

    // Generic fallback
    return {
      banner: result.message || 'Registration failed. Please try again.',
      fields,
    };
  }

  return { processRegistrationError };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RegisterErrorDisplay;
}
