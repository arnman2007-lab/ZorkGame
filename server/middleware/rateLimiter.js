const rateLimit = require('express-rate-limit');

const isTest = process.env.NODE_ENV === 'test';

// General API rate limit: 100 requests per minute per IP (unlimited in test)
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 100000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: { message: 'Too many requests, please try again later.', code: 'RATE_LIMIT_EXCEEDED' }
  }
});

// Auth endpoints (login/register): 10 requests per 15 minutes per IP (unlimited in test)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: { message: 'Too many authentication attempts, please try again later.', code: 'AUTH_RATE_LIMIT_EXCEEDED' }
  }
});

// Admin endpoints: 300 requests per minute per IP (unlimited in test)
const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 100000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: { message: 'Too many admin requests, please try again later.', code: 'ADMIN_RATE_LIMIT_EXCEEDED' }
  }
});

module.exports = { generalLimiter, authLimiter, adminLimiter };
