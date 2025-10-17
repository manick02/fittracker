'use strict';

const express = require('express');
const { getDatabase } = require('../db/connection');
const AuthMiddleware = require('../middleware/auth');
const User = require('../models/user');

const router = express.Router();

/**
 * User profile routes
 * Handles user profile management and CRUD operations
 */

/**
 * GET /users/profile
 * Get current user's profile
 */
router.get('/profile', AuthMiddleware.authenticateToken, (req, res) => {
  try {
    res.json({
      user: req.user.toAPI(),
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      error: 'Failed to get profile',
      code: 'PROFILE_ERROR',
    });
  }
});

/**
 * PUT /users/profile
 * Update current user's profile
 */
router.put('/profile', AuthMiddleware.authenticateToken, async (req, res) => {
  const { name } = req.body;

  try {
    // Validate input
    if (!name || name.trim().length === 0) {
      return res.status(400).json({
        error: 'Name is required',
        code: 'VALIDATION_ERROR',
      });
    }

    // Update user in database
    const db = getDatabase();
    await db.executeSQL(
      'UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name.trim(), req.user.id]
    );

    // Update user object
    req.user.name = name.trim();

    res.json({
      message: 'Profile updated successfully',
      user: req.user.toAPI(),
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      error: 'Failed to update profile',
      code: 'UPDATE_PROFILE_ERROR',
    });
  }
});

/**
 * GET /users/:userId
 * Get specific user's public profile
 */
router.get('/:userId', AuthMiddleware.optionalAuth, async (req, res) => {
  const { userId } = req.params;

  try {
    const db = getDatabase();
    const userRow = await db.get(
      'SELECT id, email, name, avatar_url, strava_connected, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (!userRow) {
      return res.status(404).json({
        error: 'User not found',
        code: 'USER_NOT_FOUND',
      });
    }

    const user = User.fromDatabase(userRow);
    
    // Return public profile (limited information)
    res.json({
      user: {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl,
        stravaConnected: user.stravaConnected,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      error: 'Failed to get user',
      code: 'GET_USER_ERROR',
    });
  }
});

/**
 * DELETE /users/account
 * Delete current user's account
 */
router.delete('/account', AuthMiddleware.authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    
    // Begin transaction for account deletion
    await db.transaction(async () => {
      // Delete user's participations
      await db.executeSQL(
        'DELETE FROM participation WHERE user_id = ?',
        [req.user.id]
      );

      // Delete user's activities
      await db.executeSQL(
        'DELETE FROM activities WHERE user_id = ?',
        [req.user.id]
      );

      // Delete user's notifications
      await db.executeSQL(
        'DELETE FROM notifications WHERE user_id = ?',
        [req.user.id]
      );

      // Delete challenges created by user (with cascade)
      await db.executeSQL(
        'DELETE FROM challenges WHERE creator_id = ?',
        [req.user.id]
      );

      // Finally delete the user
      await db.executeSQL(
        'DELETE FROM users WHERE id = ?',
        [req.user.id]
      );
    });

    res.json({
      message: 'Account deleted successfully',
    });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      error: 'Failed to delete account',
      code: 'DELETE_ACCOUNT_ERROR',
    });
  }
});

/**
 * GET /users/search
 * Search for users by name or email (for challenge invitations)
 */
router.get('/search', AuthMiddleware.authenticateToken, async (req, res) => {
  const { q, limit = 10 } = req.query;

  try {
    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        error: 'Search query must be at least 2 characters',
        code: 'INVALID_SEARCH_QUERY',
      });
    }

    const searchTerm = `%${q.trim()}%`;
    const searchLimit = Math.min(parseInt(limit), 50); // Max 50 results

    const db = getDatabase();
    const users = await db.all(
      `SELECT id, name, email, avatar_url, strava_connected, created_at 
       FROM users 
       WHERE (name LIKE ? OR email LIKE ?) AND id != ?
       ORDER BY name ASC 
       LIMIT ?`,
      [searchTerm, searchTerm, req.user.id, searchLimit]
    );

    const searchResults = users.map(userRow => {
      const user = User.fromDatabase(userRow);
      return {
        id: user.id,
        name: user.name,
        email: user.email, // Include email for search results
        avatarUrl: user.avatarUrl,
        stravaConnected: user.stravaConnected,
        createdAt: user.createdAt,
      };
    });

    res.json({
      users: searchResults,
      count: searchResults.length,
      query: q.trim(),
    });
  } catch (error) {
    console.error('User search error:', error);
    res.status(500).json({
      error: 'Failed to search users',
      code: 'USER_SEARCH_ERROR',
    });
  }
});

/**
 * GET /users/stats
 * Get current user's activity statistics
 */
router.get('/stats', AuthMiddleware.authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    
    // Get activity statistics
    const stats = await db.get(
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
      [req.user.id]
    );

    // Get challenge statistics
    const challengeStats = await db.get(
      `SELECT 
         COUNT(DISTINCT p.challenge_id) as total_challenges,
         COUNT(CASE WHEN p.goal_achieved THEN 1 END) as completed_challenges,
         COUNT(CASE WHEN p.status = 'joined' THEN 1 END) as active_challenges
       FROM participation p
       WHERE p.user_id = ?`,
      [req.user.id]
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
      [req.user.id]
    );

    res.json({
      activities: {
        total: stats.total_activities || 0,
        totalDistance: stats.total_distance || 0,
        totalDuration: stats.total_duration || 0,
        averageDistance: stats.avg_distance || 0,
        averageDuration: stats.avg_duration || 0,
        firstActivity: stats.first_activity,
        lastActivity: stats.last_activity,
      },
      challenges: {
        total: challengeStats.total_challenges || 0,
        completed: challengeStats.completed_challenges || 0,
        active: challengeStats.active_challenges || 0,
      },
      activityTypes: activityTypes || [],
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      error: 'Failed to get user statistics',
      code: 'USER_STATS_ERROR',
    });
  }
});

module.exports = router;