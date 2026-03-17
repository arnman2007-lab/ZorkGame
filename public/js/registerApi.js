/**
 * Client-side registration API call handler.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const RegisterApi = (() => {
  const DEFAULT_API_URL = '/api/auth/register';

  /**
   * Call the registration API endpoint.
   * @param {{ username: string, email: string, password: string }} credentials
   * @param {{ fetchFn?: Function, apiUrl?: string }} options - for dependency injection in tests
   * @returns {Promise<{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }>}
   */
  async function registerUser({ username, email, password }, options = {}) {
    const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    const apiUrl = options.apiUrl || DEFAULT_API_URL;

    if (!fetchFn) {
      return {
        success: false,
        networkError: true,
        message: 'Fetch is not available.',
        data: null,
        status: 0,
      };
    }

    const csrfToken = typeof document !== 'undefined'
      ? (document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/) || [])[1] || ''
      : '';

    let response;
    try {
      response = await fetchFn(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ username, email, password }),
      });
    } catch (err) {
      return {
        success: false,
        networkError: true,
        message: 'Network error. Please try again.',
        data: null,
        status: 0,
      };
    }

    let data;
    try {
      data = await response.json();
    } catch (err) {
      data = {};
    }

    if (!response.ok) {
      return {
        success: false,
        networkError: false,
        message: (data && data.message) ? data.message : 'Registration failed. Please try again.',
        data,
        status: response.status,
      };
    }

    return {
      success: true,
      networkError: false,
      message: (data && data.message) ? data.message : 'Account created successfully.',
      data,
      status: response.status,
    };
  }

  return { registerUser };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RegisterApi;
}
