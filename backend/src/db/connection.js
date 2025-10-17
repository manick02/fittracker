'use strict';

const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

/**
 * Database connection utility
 * Handles SQLite (development) and PostgreSQL (production) connections
 */
class Database {
  constructor() {
    this.db = null;
    this.isConnected = false;
  }

  /**
   * Initialize database connection based on environment
   * @returns {Promise<void>}
   */
  async connect() {
    const dbType = process.env.DB_TYPE || 'sqlite';

    try {
      if (dbType === 'sqlite') {
        await this.connectSQLite();
      } else if (dbType === 'postgresql') {
        await this.connectPostgreSQL();
      } else {
        throw new Error(`Unsupported database type: ${dbType}`);
      }

      this.isConnected = true;
      console.log(`Connected to ${dbType} database successfully`);
    } catch (error) {
      console.error('Database connection failed:', error.message);
      throw error;
    }
  }

  /**
   * Connect to SQLite database (development)
   * @returns {Promise<void>}
   */
  async connectSQLite() {
    return new Promise((resolve, reject) => {
      const dbPath = process.env.DB_PATH || path.join(process.cwd(), 'database.sqlite');
      
      this.db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          reject(new Error(`SQLite connection failed: ${err.message}`));
          return;
        }

        // Enable foreign key constraints
        this.db.run('PRAGMA foreign_keys = ON', (pragmaErr) => {
          if (pragmaErr) {
            reject(new Error(`Failed to enable foreign keys: ${pragmaErr.message}`));
            return;
          }

          // Enable WAL mode for better concurrent access
          this.db.run('PRAGMA journal_mode = WAL', (walErr) => {
            if (walErr) {
              console.warn('Failed to enable WAL mode:', walErr.message);
            }
            resolve();
          });
        });
      });
    });
  }

  /**
   * Connect to PostgreSQL database (production)
   * Note: This is a placeholder for PostgreSQL connection
   * @returns {Promise<void>}
   */
  async connectPostgreSQL() {
    // TODO: Implement PostgreSQL connection using pg library
    // This will be implemented when moving to production
    throw new Error('PostgreSQL support not yet implemented. Use SQLite for development.');
  }

  /**
   * Initialize migration tracking table
   * @returns {Promise<void>}
   */
  async initializeMigrationTracking() {
    const createMigrationsTable = `
      CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT UNIQUE NOT NULL,
        executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `;
    
    await this.executeSQL(createMigrationsTable);
  }

  /**
   * Check if migration has been run
   * @param {string} filename Migration filename
   * @returns {Promise<boolean>}
   */
  async isMigrationExecuted(filename) {
    const query = 'SELECT COUNT(*) as count FROM migrations WHERE filename = ?';
    const result = await this.executeSQL(query, [filename]);
    return result.count > 0;
  }

  /**
   * Record migration as executed
   * @param {string} filename Migration filename
   * @returns {Promise<void>}
   */
  async recordMigration(filename) {
    const query = 'INSERT INTO migrations (filename) VALUES (?)';
    await this.executeSQL(query, [filename]);
  }

  /**
   * Run database migrations
   * @returns {Promise<void>}
   */
  async runMigrations() {
    // First, ensure migration tracking table exists
    await this.initializeMigrationTracking();
    
    const migrationsPath = path.join(process.cwd(), 'migrations');
    
    if (!fs.existsSync(migrationsPath)) {
      console.log('No migrations directory found, skipping migrations');
      return;
    }

    const migrationFiles = fs.readdirSync(migrationsPath)
      .filter(file => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      // Check if migration has already been executed
      if (await this.isMigrationExecuted(file)) {
        console.log(`Migration ${file} already executed, skipping`);
        continue;
      }

      const filePath = path.join(migrationsPath, file);
      const sql = fs.readFileSync(filePath, 'utf8');
      
      try {
        await this.executeSQL(sql);
        await this.recordMigration(file);
        console.log(`Migration ${file} executed successfully`);
      } catch (error) {
        console.error(`Migration ${file} failed:`, error.message);
        throw error;
      }
    }
  }

  /**
   * Execute SQL query
   * @param {string} sql SQL query
   * @param {Array} params Query parameters
   * @returns {Promise<Object>} Query result
   */
  async executeSQL(sql, params = []) {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }

    return new Promise((resolve, reject) => {
      // For multi-statement SQL (like migrations), use exec
      if (sql.includes(';') && params.length === 0) {
        this.db.exec(sql, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve({ success: true });
          }
        });
        return;
      }

      // For single queries with parameters, use run/get/all
      this.db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({
            lastID: this.lastID,
            changes: this.changes,
          });
        }
      });
    });
  }

  /**
   * Get single row from database
   * @param {string} sql SQL query
   * @param {Array} params Query parameters
   * @returns {Promise<Object|null>} Single row or null
   */
  async get(sql, params = []) {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }

    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || null);
        }
      });
    });
  }

  /**
   * Get all rows from database
   * @param {string} sql SQL query
   * @param {Array} params Query parameters
   * @returns {Promise<Array>} Array of rows
   */
  async all(sql, params = []) {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }

    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Insert record and return the created record
   * @param {string} sql SQL insert query
   * @param {Array} params Query parameters
   * @param {string} selectSql SQL query to fetch the created record
   * @returns {Promise<Object|null>} Created record
   */
  async insertAndReturn(sql, params, selectSql) {
    const result = await this.executeSQL(sql, params);
    
    if (result.lastID) {
      // For SQLite, use lastID
      return await this.get(selectSql, [result.lastID]);
    } else {
      // For queries that don't return lastID, fetch by first param (usually ID)
      return await this.get(selectSql, [params[0]]);
    }
  }

  /**
   * Begin transaction
   * @returns {Promise<void>}
   */
  async beginTransaction() {
    await this.executeSQL('BEGIN TRANSACTION');
  }

  /**
   * Commit transaction
   * @returns {Promise<void>}
   */
  async commit() {
    await this.executeSQL('COMMIT');
  }

  /**
   * Rollback transaction
   * @returns {Promise<void>}
   */
  async rollback() {
    await this.executeSQL('ROLLBACK');
  }

  /**
   * Execute function within a transaction
   * @param {Function} fn Function to execute
   * @returns {Promise<any>} Function result
   */
  async transaction(fn) {
    await this.beginTransaction();
    
    try {
      const result = await fn();
      await this.commit();
      return result;
    } catch (error) {
      await this.rollback();
      throw error;
    }
  }

  /**
   * Close database connection
   * @returns {Promise<void>}
   */
  async close() {
    if (!this.db) {
      return;
    }

    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) {
          reject(err);
        } else {
          this.isConnected = false;
          this.db = null;
          resolve();
        }
      });
    });
  }

  /**
   * Get database instance (for direct access if needed)
   * @returns {Object} Database instance
   */
  getInstance() {
    return this.db;
  }

  /**
   * Check if database is connected
   * @returns {boolean}
   */
  isReady() {
    return this.isConnected && this.db !== null;
  }
}

// Singleton instance
let instance = null;

/**
 * Get database singleton instance
 * @returns {Database}
 */
function getDatabase() {
  if (!instance) {
    instance = new Database();
  }
  return instance;
}

module.exports = {
  Database,
  getDatabase,
};