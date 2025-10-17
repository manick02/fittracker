'use strict';

const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

/**
 * Security middleware configuration
 * Provides CORS, security headers, and other security-related middleware
 */
class SecurityMiddleware {
  /**
   * Configure CORS middleware
   * @returns {Function} CORS middleware
   */
  static configureCORS() {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    
    const corsOptions = {
      origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        const allowedOrigins = [
          frontendUrl,
          'http://localhost:3000',
          'http://localhost:5173',
          'http://127.0.0.1:5173',
        ];

        // In production, be more restrictive
        if (process.env.NODE_ENV === 'production') {
          const productionOrigins = [frontendUrl];
          if (productionOrigins.includes(origin)) {
            return callback(null, true);
          } else {
            return callback(new Error('Not allowed by CORS'), false);
          }
        }

        // In development, allow configured origins
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        } else {
          return callback(new Error('Not allowed by CORS'), false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
      allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'Cache-Control',
        'Pragma',
      ],
      exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
      maxAge: 86400, // 24 hours
    };

    return cors(corsOptions);
  }

  /**
   * Configure Helmet security middleware
   * @returns {Function} Helmet middleware
   */
  static configureHelmet() {
    return helmet({
      // Content Security Policy
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
          scriptSrc: ["'self'"],
          connectSrc: [
            "'self'",
            'https://www.googleapis.com',
            'https://accounts.google.com',
            'https://www.strava.com',
            'https://api.strava.com',
          ],
          frameSrc: ['https://accounts.google.com'],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
        },
      },
      
      // Cross-Origin-Embedder-Policy
      crossOriginEmbedderPolicy: false, // Disabled for OAuth flows
      
      // Cross-Origin-Opener-Policy
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      
      // Cross-Origin-Resource-Policy
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      
      // Expect-CT (Certificate Transparency)
      expectCt: {
        enforce: process.env.NODE_ENV === 'production',
        maxAge: 30 * 24 * 60 * 60, // 30 days
      },
      
      // Hide X-Powered-By header
      hidePoweredBy: true,
      
      // HTTP Strict Transport Security
      hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true,
      },
      
      // X-Content-Type-Options
      noSniff: true,
      
      // X-Frame-Options
      frameguard: { action: 'deny' },
      
      // X-XSS-Protection
      xssFilter: true,
      
      // Referrer Policy
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    });
  }

  /**
   * Configure compression middleware
   * @returns {Function} Compression middleware
   */
  static configureCompression() {
    return compression({
      // Only compress responses larger than 1KB
      threshold: 1024,
      
      // Compression level (0-9, 6 is default)
      level: 6,
      
      // Don't compress if client doesn't support it
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }
        return compression.filter(req, res);
      },
    });
  }

  /**
   * Request logging middleware
   * @returns {Function} Logging middleware
   */
  static requestLogger() {
    return (req, res, next) => {
      const start = Date.now();
      
      // Log request
      console.log(`${req.method} ${req.path} - ${req.ip} - ${new Date().toISOString()}`);
      
      // Log response when finished
      res.on('finish', () => {
        const duration = Date.now() - start;
        const statusColor = res.statusCode >= 400 ? '\x1b[31m' : '\x1b[32m'; // Red for errors, green for success
        const resetColor = '\x1b[0m';
        
        console.log(
          `${req.method} ${req.path} - ${statusColor}${res.statusCode}${resetColor} - ${duration}ms`
        );
      });
      
      next();
    };
  }

  /**
   * Error handling middleware
   * @returns {Function} Error handling middleware
   */
  static errorHandler() {
    return (err, req, res, next) => {
      console.error('Error:', err);
      
      // Don't leak error details in production
      const isDevelopment = process.env.NODE_ENV !== 'production';
      
      // Handle specific error types
      if (err.name === 'ValidationError') {
        return res.status(400).json({
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: isDevelopment ? err.message : undefined,
        });
      }
      
      if (err.name === 'UnauthorizedError') {
        return res.status(401).json({
          error: 'Unauthorized',
          code: 'UNAUTHORIZED',
          details: isDevelopment ? err.message : undefined,
        });
      }
      
      if (err.code === 'SQLITE_CONSTRAINT') {
        return res.status(400).json({
          error: 'Database constraint violation',
          code: 'CONSTRAINT_ERROR',
          details: isDevelopment ? err.message : undefined,
        });
      }
      
      // Default error response
      res.status(500).json({
        error: 'Internal server error',
        code: 'INTERNAL_ERROR',
        details: isDevelopment ? err.message : undefined,
        stack: isDevelopment ? err.stack : undefined,
      });
    };
  }

  /**
   * Not found middleware (404 handler)
   * @returns {Function} Not found middleware
   */
  static notFoundHandler() {
    return (req, res) => {
      res.status(404).json({
        error: 'Endpoint not found',
        code: 'NOT_FOUND',
        path: req.path,
        method: req.method,
      });
    };
  }

  /**
   * Health check middleware
   * @returns {Function} Health check middleware
   */
  static healthCheck() {
    return (req, res) => {
      const uptime = process.uptime();
      const healthCheck = {
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: `${Math.floor(uptime / 60)} minutes`,
        environment: process.env.NODE_ENV || 'development',
        version: process.env.npm_package_version || '1.0.0',
      };
      
      res.status(200).json(healthCheck);
    };
  }

  /**
   * Basic rate limiting middleware
   * @param {number} windowMs Time window in milliseconds
   * @param {number} max Maximum requests per window
   * @returns {Function} Rate limiting middleware
   */
  static rateLimit(windowMs = 15 * 60 * 1000, max = 100) {
    const requests = new Map();

    return (req, res, next) => {
      const key = req.ip || req.connection.remoteAddress || 'unknown';
      const now = Date.now();
      const windowStart = now - windowMs;

      // Get or create request log for this IP
      if (!requests.has(key)) {
        requests.set(key, []);
      }

      const requestLog = requests.get(key);
      
      // Remove expired requests
      const validRequests = requestLog.filter(timestamp => timestamp > windowStart);
      
      // Check if limit exceeded
      if (validRequests.length >= max) {
        return res.status(429).json({
          error: 'Too many requests',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: Math.ceil(windowMs / 1000),
        });
      }

      // Add current request
      validRequests.push(now);
      requests.set(key, validRequests);

      // Clean up old entries periodically
      if (Math.random() < 0.01) { // 1% chance
        SecurityMiddleware.cleanupRateLimit(requests, windowStart);
      }

      next();
    };
  }

  /**
   * Clean up expired rate limit entries
   * @param {Map} requests Request tracking map
   * @param {number} windowStart Window start timestamp
   */
  static cleanupRateLimit(requests, windowStart) {
    for (const [key, timestamps] of requests.entries()) {
      const validTimestamps = timestamps.filter(timestamp => timestamp > windowStart);
      if (validTimestamps.length === 0) {
        requests.delete(key);
      } else {
        requests.set(key, validTimestamps);
      }
    }
  }
}

module.exports = SecurityMiddleware;