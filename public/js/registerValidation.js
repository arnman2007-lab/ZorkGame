/**
 * Client-side registration form validation.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const RegisterValidation = (() => {
  /**
   * Validate username.
   * Rules: 3–20 characters, alphanumeric and underscores only.
   * @param {string} username
   * @returns {{ valid: boolean, error: string }}
   */
  function validateUsername(username) {
    if (!username || username.length === 0) {
      return { valid: false, error: 'Username is required.' };
    }
    if (username.length < 3) {
      return { valid: false, error: 'Username must be at least 3 characters.' };
    }
    if (username.length > 20) {
      return { valid: false, error: 'Username must be 20 characters or fewer.' };
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return { valid: false, error: 'Username may only contain letters, numbers, and underscores.' };
    }
    return { valid: true, error: '' };
  }

  /**
   * Validate email address format.
   * @param {string} email
   * @returns {{ valid: boolean, error: string }}
   */
  function validateEmail(email) {
    if (!email || email.length === 0) {
      return { valid: false, error: 'Email is required.' };
    }
    // RFC 5322-compatible simplified regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { valid: false, error: 'Please enter a valid email address.' };
    }
    return { valid: true, error: '' };
  }

  /**
   * Assess password strength.
   * Returns strength level: 'weak' | 'medium' | 'strong'
   * Criteria:
   *   weak   — fewer than 8 characters, or missing 2+ categories
   *   medium — 8+ chars with 2 of: uppercase, lowercase, number, special char
   *   strong — 8+ chars with 3+ of: uppercase, lowercase, number, special char
   * @param {string} password
   * @returns {{ strength: string, score: number }}
   */
  function assessPasswordStrength(password) {
    if (!password) return { strength: 'weak', score: 0 };

    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    let strength;
    if (score <= 2 || password.length < 8) {
      strength = 'weak';
    } else if (score <= 4) {
      strength = 'medium';
    } else {
      strength = 'strong';
    }

    return { strength, score };
  }

  /**
   * Validate password meets minimum requirements.
   * Rules: at least 8 characters, at least one uppercase, one lowercase, one number.
   * @param {string} password
   * @returns {{ valid: boolean, error: string }}
   */
  function validatePassword(password) {
    if (!password || password.length === 0) {
      return { valid: false, error: 'Password is required.' };
    }
    if (password.length < 8) {
      return { valid: false, error: 'Password must be at least 8 characters.' };
    }
    if (!/[A-Z]/.test(password)) {
      return { valid: false, error: 'Password must contain at least one uppercase letter.' };
    }
    if (!/[a-z]/.test(password)) {
      return { valid: false, error: 'Password must contain at least one lowercase letter.' };
    }
    if (!/[0-9]/.test(password)) {
      return { valid: false, error: 'Password must contain at least one number.' };
    }
    return { valid: true, error: '' };
  }

  /**
   * Validate all registration fields at once.
   * @param {{ username: string, email: string, password: string }} fields
   * @returns {{ valid: boolean, errors: { username?: string, email?: string, password?: string } }}
   */
  function validateRegistrationForm(fields) {
    const errors = {};

    const usernameResult = validateUsername(fields.username);
    if (!usernameResult.valid) errors.username = usernameResult.error;

    const emailResult = validateEmail(fields.email);
    if (!emailResult.valid) errors.email = emailResult.error;

    const passwordResult = validatePassword(fields.password);
    if (!passwordResult.valid) errors.password = passwordResult.error;

    return { valid: Object.keys(errors).length === 0, errors };
  }

  return {
    validateUsername,
    validateEmail,
    validatePassword,
    assessPasswordStrength,
    validateRegistrationForm,
  };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RegisterValidation;
}
