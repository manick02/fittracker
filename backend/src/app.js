'use strict';

require('dotenv').config();

const express = require('express');
const { getDatabase } = require('./db/connection');
const SecurityMiddleware = require('./middleware/security');

/**
 * FitTracker Express Application
 * Main application setup with middleware, routes, and database initialization
 */
class FitTrackerApp {
  constructor() {
    this.app = express();
    this.port = process.env.PORT || 3000;
    this.db = null;
  }

  /**
   * Initialize the application
   */
  async initialize() {
    try {
      // Initialize database connection
      await this.initializeDatabase();
      
      // Configure middleware
      this.configureMiddleware();
      
      // Setup routes
      this.setupRoutes();
      
      // Setup error handling
      this.setupErrorHandling();
      
      console.log('FitTracker application initialized successfully');
    } catch (error) {
      console.error('Failed to initialize application:', error);
      throw error;
    }
  }

  /**
   * Initialize database connection and run migrations
   */
  async initializeDatabase() {
    try {
      this.db = getDatabase();
      await this.db.connect();
      await this.db.runMigrations();
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Database initialization failed:', error);
      throw error;
    }
  }

  /**
   * Configure Express middleware
   */
  configureMiddleware() {
    // Security middleware
    this.app.use(SecurityMiddleware.configureHelmet());
    this.app.use(SecurityMiddleware.configureCORS());
    this.app.use(SecurityMiddleware.configureCompression());

    // Basic Express middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging (only in development)
    if (process.env.NODE_ENV !== 'production') {
      this.app.use(SecurityMiddleware.requestLogger());
    }

    // Rate limiting
    const rateLimitWindow = parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000; // 15 minutes
    const rateLimitMax = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100;
    this.app.use('/api', SecurityMiddleware.rateLimit(rateLimitWindow, rateLimitMax));

    console.log('Express middleware configured');
  }

  /**
   * Setup application routes
   */
  setupRoutes() {
    // Health check endpoint
    this.app.get('/health', SecurityMiddleware.healthCheck());

    // API routes
    this.app.use('/api/auth', require('./routes/auth'));
    this.app.use('/api/users', require('./routes/users'));
    // this.app.use('/api/activities', require('./routes/activities'));
    // this.app.use('/api/challenges', require('./routes/challenges'));

    // Temporary root endpoint for development
    this.app.get('/', (req, res) => {
      res.json({
        name: 'FitTracker API',
        version: '1.0.0',
        status: 'running',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        features: [
          'Google OAuth2 Authentication',
          'Strava API Integration',
          'Fitness Challenge System',
          'Activity Tracking',
        ],
        endpoints: [
          'GET /health - Health check',
          'GET /api/test - API test',
          'GET /api/auth/google - Initiate Google OAuth',
          'GET /api/auth/me - Get current user',
          'GET /api/auth/strava - Connect Strava (requires auth)',
          'GET /api/users/profile - Get user profile (requires auth)',
        ],
      });
    });

    // Temporary test endpoints for development
    this.app.get('/api/test', (req, res) => {
      res.json({
        message: 'API is working',
        timestamp: new Date().toISOString(),
        database: this.db.isReady() ? 'connected' : 'disconnected',
      });
    });

    console.log('Routes configured');
  }

  /**
   * Setup error handling middleware
   */
  setupErrorHandling() {
    // Handle 404 for unknown routes
    this.app.use(SecurityMiddleware.notFoundHandler());

    // Global error handler
    this.app.use(SecurityMiddleware.errorHandler());

    console.log('Error handling configured');
  }

  /**
   * Start the Express server
   */
  async start() {
    try {
      await this.initialize();
      
      const server = this.app.listen(this.port, () => {
        console.log(`FitTracker API server running on port ${this.port}`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`Health check: http://localhost:${this.port}/health`);
        console.log(`API test: http://localhost:${this.port}/api/test`);
      });

      // Graceful shutdown
      this.setupGracefulShutdown(server);

      return server;
    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  }

  /**
   * Setup graceful shutdown handling
   */
  setupGracefulShutdown(server) {
    const shutdown = async (signal) => {
      console.log(`\nReceived ${signal}. Starting graceful shutdown...`);
      
      server.close(async () => {
        console.log('HTTP server closed');
        
        try {
          if (this.db) {
            await this.db.close();
            console.log('Database connection closed');
          }
          
          console.log('Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          console.error('Error during shutdown:', error);
          process.exit(1);
        }
      });
      
      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('Forcing shutdown after 10 seconds');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }

  /**
   * Get Express app instance
   */
  getApp() {
    return this.app;
  }

  /**
   * Get database instance
   */
  getDatabase() {
    return this.db;
  }
}

// Start the application if this file is run directly
if (require.main === module) {
  const app = new FitTrackerApp();
  app.start().catch(error => {
    console.error('Application startup failed:', error);
    process.exit(1);
  });
}

module.exports = FitTrackerApp;