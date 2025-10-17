'use strict';

const jwt = require('jsonwebtoken');
const { getDatabase } = require('../db/connection');
const User = require('../models/user');

/**
 * Authentication middleware for protecting routes
 */
class AuthMiddleware {
  /**
   * Verify JWT token and attach user to request
   * @param {Object} req Express request object
   * @param {Object} res Express response object
   * @param {Function} next Express next function
   */
  static async authenticateToken(req, res, next) {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

      if (!token) {
        return res.status(401).json({
          error: 'Access token required',
          code: 'MISSING_TOKEN',
        });
      }

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error('JWT_SECRET not configured');
        return res.status(500).json({
          error: 'Server configuration error',
          code: 'SERVER_ERROR',
        });
      }

      // Verify the token
      const decoded = jwt.verify(token, jwtSecret);
      
      // Fetch user from database to ensure they still exist
      const db = getDatabase();
      const userRow = await db.get(
        'SELECT * FROM users WHERE id = ?',
        [decoded.userId]
      );

      if (!userRow) {
        return res.status(401).json({
          error: 'User not found',
          code: 'USER_NOT_FOUND',
        });
      }

      // Attach user to request
      req.user = User.fromDatabase(userRow);
      req.token = token;
      
      next();
    } catch (error) {
      if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({
          error: 'Invalid token',
          code: 'INVALID_TOKEN',
        });
      }
      
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
          error: 'Token expired',
          code: 'TOKEN_EXPIRED',
        });
      }

      console.error('Authentication error:', error);
      return res.status(500).json({
        error: 'Authentication failed',
        code: 'AUTH_ERROR',
      });
    }
  }

  /**
   * Generate JWT token for user
   * @param {User} user User object
   * @returns {string} JWT token
   */
  static generateToken(user) {
    const jwtSecret = process.env.JWT_SECRET;
    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

    if (!jwtSecret) {
      throw new Error('JWT_SECRET not configured');
    }

    const payload = {
      userId: user.id,
      email: user.email,
      googleId: user.googleId,
    };

    return jwt.sign(payload, jwtSecret, { expiresIn });
  }

  /**
   * Optional authentication - attach user if token is valid, but don't require it
   * @param {Object} req Express request object
   * @param {Object} res Express response object
   * @param {Function} next Express next function
   */
  static async optionalAuth(req, res, next) {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        // No token provided, continue without user
        return next();
      }

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error('JWT_SECRET not configured');
        return next();
      }

      try {
        const decoded = jwt.verify(token, jwtSecret);
        
        const db = getDatabase();
        const userRow = await db.get(
          'SELECT * FROM users WHERE id = ?',
          [decoded.userId]
        );

        if (userRow) {
          req.user = User.fromDatabase(userRow);
          req.token = token;
        }
      } catch (tokenError) {
        // Invalid or expired token - continue without user
        console.warn('Optional auth token validation failed:', tokenError.message);
      }

      next();
    } catch (error) {
      console.error('Optional authentication error:', error);
      // Continue without user on any error
      next();
    }
  }

  /**
   * Require Strava connection for protected endpoints
   * @param {Object} req Express request object
   * @param {Object} res Express response object
   * @param {Function} next Express next function
   */
  static requireStrava(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED',
      });
    }

    if (!req.user.stravaConnected || !req.user.hasValidStravaTokens()) {
      return res.status(403).json({
        error: 'Strava connection required',
        code: 'STRAVA_REQUIRED',
        message: 'This endpoint requires a connected Strava account',
      });
    }

    next();
  }

  /**
   * Check if user owns the resource (for user-specific endpoints)
   * @param {string} userIdParam Name of the URL parameter containing user ID
   * @returns {Function} Middleware function
   */
  static requireOwnership(userIdParam = 'userId') {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'AUTH_REQUIRED',
        });
      }

      const resourceUserId = req.params[userIdParam];
      if (req.user.id !== resourceUserId) {
        return res.status(403).json({
          error: 'Access denied',
          code: 'ACCESS_DENIED',
          message: 'You can only access your own resources',
        });
      }

      next();
    };
  }

  /**
   * Check if user can modify the resource (creator or admin)
   * This is a placeholder for future role-based access control
   * @param {string} creatorIdParam Name of the parameter containing creator ID
   * @returns {Function} Middleware function
   */
  static requireModifyPermission(creatorIdParam = 'creatorId') {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'AUTH_REQUIRED',
        });
      }

      const creatorId = req.params[creatorIdParam] || req.body[creatorIdParam];
      if (req.user.id !== creatorId) {
        return res.status(403).json({
          error: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'You can only modify your own resources',
        });
      }

      next();
    };
  }

  /**
   * Rate limiting middleware (basic implementation)
   * @param {number} maxRequests Maximum requests per window
   * @param {number} windowMs Window size in milliseconds
   * @returns {Function} Middleware function
   */
  static rateLimit(maxRequests = 100, windowMs = 15 * 60 * 1000) {
    const requests = new Map();

    return (req, res, next) => {
      const identifier = req.ip || req.connection.remoteAddress;
      const now = Date.now();
      const windowStart = now - windowMs;

      // Clean up old entries
      if (requests.has(identifier)) {
        const userRequests = requests.get(identifier);
        const validRequests = userRequests.filter(timestamp => timestamp > windowStart);
        requests.set(identifier, validRequests);
      }

      // Get current request count
      const userRequests = requests.get(identifier) || [];
      
      if (userRequests.length >= maxRequests) {
        return res.status(429).json({
          error: 'Too many requests',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: Math.ceil(windowMs / 1000),
        });
      }

      // Add current request
      userRequests.push(now);
      requests.set(identifier, userRequests);

      next();
    };
  }
}

module.exports = AuthMiddleware;