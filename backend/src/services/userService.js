'use strict';

const { getDatabase } = require('../db/connection');
const User = require('../models/user');

/**
 * UserService
 * Business logic layer for user operations
 */
class UserService {
  /**
   * Create a new user from Google OAuth profile
   * @param {Object} googleProfile Google user profile
   * @returns {Promise<User>} Created user
   */
  static async createFromGoogleProfile(googleProfile) {
    const db = getDatabase();
    
    // Check if user already exists
    const existingUser = await db.get(
      'SELECT * FROM users WHERE google_id = ? OR email = ?',
      [googleProfile.id, googleProfile.email]
    );

    if (existingUser) {
      throw new Error('User already exists with this Google account or email');
    }

    // Create new user
    const user = User.fromGoogleProfile(googleProfile);
    const validation = user.validate();
    
    if (!validation.isValid) {
      throw new Error(`User validation failed: ${validation.errors.join(', ')}`);
    }

    const userData = user.toDatabase();
    
    try {
      await db.executeSQL(
        `INSERT INTO users (id, google_id, email, name, avatar_url) 
         VALUES (?, ?, ?, ?, ?)`,
        [userData.id, userData.google_id, userData.email, userData.name, userData.avatar_url]
      );

      // Fetch the created user
      const createdUserRow = await db.get('SELECT * FROM users WHERE id = ?', [userData.id]);
      return User.fromDatabase(createdUserRow);
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new Error('User with this email or Google ID already exists');
      }
      throw error;
    }
  }

  /**
   * Find user by ID
   * @param {string} userId User ID
   * @returns {Promise<User|null>} User or null if not found
   */
  static async findById(userId) {
    const db = getDatabase();
    const userRow = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
    
    return userRow ? User.fromDatabase(userRow) : null;
  }

  /**
   * Find user by Google ID
   * @param {string} googleId Google ID
   * @returns {Promise<User|null>} User or null if not found
   */
  static async findByGoogleId(googleId) {
    const db = getDatabase();
    const userRow = await db.get('SELECT * FROM users WHERE google_id = ?', [googleId]);
    
    return userRow ? User.fromDatabase(userRow) : null;
  }

  /**
   * Find user by email
   * @param {string} email Email address
   * @returns {Promise<User|null>} User or null if not found
   */
  static async findByEmail(email) {
    const db = getDatabase();
    const userRow = await db.get('SELECT * FROM users WHERE email = ?', [email]);
    
    return userRow ? User.fromDatabase(userRow) : null;
  }

  /**
   * Update user profile
   * @param {string} userId User ID
   * @param {Object} updates Profile updates
   * @returns {Promise<User>} Updated user
   */
  static async updateProfile(userId, updates) {
    const db = getDatabase();
    
    // Get current user
    const user = await UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Validate updates
    const allowedFields = ['name', 'avatar_url'];
    const updateData = {};
    const updateFields = [];
    const updateValues = [];

    for (const [key, value] of Object.entries(updates)) {
      const dbKey = key === 'avatarUrl' ? 'avatar_url' : key;
      if (allowedFields.includes(dbKey) && value !== undefined) {
        updateData[dbKey] = value;
        updateFields.push(`${dbKey} = ?`);
        updateValues.push(value);
      }
    }

    if (updateFields.length === 0) {
      return user; // No valid updates
    }

    // Add timestamp and user ID
    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(userId);

    // Update database
    const sql = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
    await db.executeSQL(sql, updateValues);

    // Return updated user
    return await UserService.findById(userId);
  }

  /**
   * Update Strava connection for user
   * @param {string} userId User ID
   * @param {Object} stravaData Strava connection data
   * @returns {Promise<User>} Updated user
   */
  static async updateStravaConnection(userId, stravaData) {
    const db = getDatabase();
    
    const user = await UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Update Strava connection
    await db.executeSQL(
      `UPDATE users SET 
         strava_connected = ?, 
         strava_athlete_id = ?, 
         strava_access_token = ?, 
         strava_refresh_token = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        true,
        stravaData.athleteId,
        stravaData.accessToken, // TODO: Encrypt in production
        stravaData.refreshToken, // TODO: Encrypt in production
        userId,
      ]
    );

    return await UserService.findById(userId);
  }

  /**
   * Disconnect Strava for user
   * @param {string} userId User ID
   * @returns {Promise<User>} Updated user
   */
  static async disconnectStrava(userId) {
    const db = getDatabase();
    
    const user = await UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Remove Strava connection
    await db.executeSQL(
      `UPDATE users SET 
         strava_connected = ?, 
         strava_athlete_id = NULL, 
         strava_access_token = NULL, 
         strava_refresh_token = NULL,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [false, userId]
    );

    return await UserService.findById(userId);
  }

  /**
   * Search users by name or email
   * @param {string} query Search query
   * @param {Object} options Search options
   * @returns {Promise<User[]>} Array of matching users
   */
  static async searchUsers(query, options = {}) {
    const { limit = 10, excludeUserId = null } = options;
    
    if (!query || query.trim().length < 2) {
      throw new Error('Search query must be at least 2 characters');
    }

    const db = getDatabase();
    const searchTerm = `%${query.trim()}%`;
    const searchLimit = Math.min(parseInt(limit), 50);

    let sql = `
      SELECT * FROM users 
      WHERE (name LIKE ? OR email LIKE ?)
    `;
    const params = [searchTerm, searchTerm];

    if (excludeUserId) {
      sql += ' AND id != ?';
      params.push(excludeUserId);
    }

    sql += ' ORDER BY name ASC LIMIT ?';
    params.push(searchLimit);

    const userRows = await db.all(sql, params);
    return userRows.map(row => User.fromDatabase(row));
  }

  /**
   * Get user activity statistics
   * @param {string} userId User ID
   * @returns {Promise<Object>} User statistics
   */
  static async getUserStats(userId) {
    const db = getDatabase();
    
    // Get activity statistics
    const activityStats = await db.get(
      `SELECT 
         COUNT(*) as total_activities,
         COALESCE(SUM(distance), 0) as total_distance,
         COALESCE(SUM(duration), 0) as total_duration,
         COALESCE(AVG(distance), 0) as avg_distance,
         COALESCE(AVG(duration), 0) as avg_duration,
         MIN(start_date) as first_activity,
         MAX(start_date) as last_activity
       FROM activities 
       WHERE user_id = ?`,
      [userId]
    );

    // Get challenge statistics
    const challengeStats = await db.get(
      `SELECT 
         COUNT(DISTINCT p.challenge_id) as total_challenges,
         COUNT(CASE WHEN p.goal_achieved THEN 1 END) as completed_challenges,
         COUNT(CASE WHEN p.status = 'joined' THEN 1 END) as active_challenges,
         COUNT(CASE WHEN c.creator_id = ? THEN 1 END) as created_challenges
       FROM participation p
       LEFT JOIN challenges c ON p.challenge_id = c.id
       WHERE p.user_id = ?`,
      [userId, userId]
    );

    // Get activity type breakdown
    const activityTypes = await db.all(
      `SELECT 
         activity_type,
         COUNT(*) as count,
         COALESCE(SUM(distance), 0) as total_distance,
         COALESCE(SUM(duration), 0) as total_duration
       FROM activities 
       WHERE user_id = ?
       GROUP BY activity_type
       ORDER BY count DESC`,
      [userId]
    );

    // Get recent activities
    const recentActivities = await db.all(
      `SELECT * FROM activities 
       WHERE user_id = ? 
       ORDER BY start_date DESC 
       LIMIT 5`,
      [userId]
    );

    return {
      activities: {
        total: activityStats.total_activities || 0,
        totalDistance: activityStats.total_distance || 0,
        totalDuration: activityStats.total_duration || 0,
        averageDistance: activityStats.avg_distance || 0,
        averageDuration: activityStats.avg_duration || 0,
        firstActivity: activityStats.first_activity,
        lastActivity: activityStats.last_activity,
      },
      challenges: {
        total: challengeStats.total_challenges || 0,
        completed: challengeStats.completed_challenges || 0,
        active: challengeStats.active_challenges || 0,
        created: challengeStats.created_challenges || 0,
      },
      activityTypes: activityTypes || [],
      recentActivities: recentActivities || [],
    };
  }

  /**
   * Delete user account and all related data
   * @param {string} userId User ID
   * @returns {Promise<void>}
   */
  static async deleteAccount(userId) {
    const db = getDatabase();
    
    const user = await UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Delete in transaction for data integrity
    await db.transaction(async () => {
      // Delete user's participations
      await db.executeSQL('DELETE FROM participation WHERE user_id = ?', [userId]);

      // Delete user's activities
      await db.executeSQL('DELETE FROM activities WHERE user_id = ?', [userId]);

      // Delete user's notifications
      await db.executeSQL('DELETE FROM notifications WHERE user_id = ?', [userId]);

      // Cancel user's challenges (don't delete to preserve other participants' data)
      await db.executeSQL(
        `UPDATE challenges SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP 
         WHERE creator_id = ? AND status IN ('draft', 'active')`,
        [userId]
      );

      // Finally delete the user
      await db.executeSQL('DELETE FROM users WHERE id = ?', [userId]);
    });
  }

  /**
   * Get users with Strava connection
   * @param {Object} options Query options
   * @returns {Promise<User[]>} Array of users with Strava
   */
  static async getUsersWithStrava(options = {}) {
    const { limit = 100, offset = 0 } = options;
    
    const db = getDatabase();
    const userRows = await db.all(
      `SELECT * FROM users 
       WHERE strava_connected = true 
       AND strava_access_token IS NOT NULL
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    return userRows.map(row => User.fromDatabase(row));
  }

  /**
   * Refresh Strava token for user
   * @param {string} userId User ID
   * @param {string} newAccessToken New access token
   * @param {string} newRefreshToken New refresh token
   * @returns {Promise<User>} Updated user
   */
  static async refreshStravaToken(userId, newAccessToken, newRefreshToken) {
    const db = getDatabase();
    
    await db.executeSQL(
      `UPDATE users SET 
         strava_access_token = ?, 
         strava_refresh_token = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newAccessToken, newRefreshToken, userId]
    );

    return await UserService.findById(userId);
  }
}

module.exports = UserService;