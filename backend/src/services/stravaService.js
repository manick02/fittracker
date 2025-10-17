'use strict';

const { getStravaAPI } = require('../config/strava');
const { getDatabase } = require('../db/connection');
const UserService = require('./userService');
const Activity = require('../models/activity');

/**
 * StravaService
 * Business logic layer for Strava API operations
 */
class StravaService {
  /**
   * Connect user to Strava using authorization code
   * @param {string} userId User ID
   * @param {string} authCode Authorization code from Strava
   * @returns {Promise<Object>} Connection result with athlete data
   */
  static async connectUser(userId, authCode) {
    const stravaAPI = getStravaAPI();
    
    // Exchange code for token and athlete data
    const tokenData = await stravaAPI.exchangeCodeForToken(authCode);
    
    // Update user with Strava connection
    await UserService.updateStravaConnection(userId, {
      athleteId: tokenData.athlete.id.toString(),
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
    });

    return {
      athlete: tokenData.athlete,
      connected: true,
    };
  }

  /**
   * Disconnect user from Strava
   * @param {string} userId User ID
   * @returns {Promise<void>}
   */
  static async disconnectUser(userId) {
    const user = await UserService.findById(userId);
    if (!user || !user.stravaConnected) {
      throw new Error('User not connected to Strava');
    }

    const stravaAPI = getStravaAPI();
    
    // Revoke Strava access token
    if (user.stravaAccessToken) {
      try {
        await stravaAPI.deauthorize(user.stravaAccessToken);
      } catch (error) {
        console.warn('Failed to revoke Strava token:', error.message);
        // Continue with disconnection even if revocation fails
      }
    }

    // Remove Strava connection from user
    await UserService.disconnectStrava(userId);
  }

  /**
   * Get athlete profile from Strava
   * @param {string} userId User ID
   * @returns {Promise<Object>} Athlete profile
   */
  static async getAthleteProfile(userId) {
    const user = await UserService.findById(userId);
    if (!user || !user.stravaConnected) {
      throw new Error('User not connected to Strava');
    }

    const stravaAPI = getStravaAPI();
    const accessToken = await StravaService.ensureValidToken(user);
    
    return await stravaAPI.getAthleteProfile(accessToken);
  }

  /**
   * Sync activities from Strava for a user
   * @param {string} userId User ID
   * @param {Object} options Sync options
   * @returns {Promise<Object>} Sync result
   */
  static async syncActivities(userId, options = {}) {
    const user = await UserService.findById(userId);
    if (!user || !user.stravaConnected) {
      throw new Error('User not connected to Strava');
    }

    const stravaAPI = getStravaAPI();
    const accessToken = await StravaService.ensureValidToken(user);
    
    const db = getDatabase();
    
    // Get the last synced activity date
    const lastActivity = await db.get(
      'SELECT MAX(start_date) as last_sync FROM activities WHERE user_id = ?',
      [userId]
    );

    const syncOptions = {
      page: 1,
      perPage: 50,
      ...options,
    };

    // If we have a last sync date, only get activities after that
    if (lastActivity && lastActivity.last_sync) {
      syncOptions.after = new Date(lastActivity.last_sync);
    }

    let totalSynced = 0;
    let totalPages = 1;
    let currentPage = 1;

    const syncResults = {
      synced: 0,
      skipped: 0,
      errors: [],
    };

    try {
      while (currentPage <= totalPages) {
        syncOptions.page = currentPage;
        
        const activities = await stravaAPI.getAthleteActivities(accessToken, syncOptions);
        
        if (activities.length === 0) {
          break; // No more activities
        }

        for (const stravaActivity of activities) {
          try {
            // Check if activity already exists
            const existingActivity = await db.get(
              'SELECT id FROM activities WHERE user_id = ? AND strava_activity_id = ?',
              [userId, stravaActivity.id.toString()]
            );

            if (existingActivity) {
              syncResults.skipped++;
              continue;
            }

            // Create activity from Strava data
            const activity = Activity.fromStravaAPI(stravaActivity, userId);
            const validation = activity.validate();

            if (!validation.isValid) {
              syncResults.errors.push({
                activityId: stravaActivity.id,
                error: validation.errors.join(', '),
              });
              continue;
            }

            // Save activity to database
            const activityData = activity.toDatabase();
            await db.executeSQL(
              `INSERT INTO activities 
               (id, user_id, strava_activity_id, name, activity_type, distance, 
                duration, start_date, average_speed, elevation_gain, synced_at) 
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
              [
                activityData.id,
                activityData.user_id,
                activityData.strava_activity_id,
                activityData.name,
                activityData.activity_type,
                activityData.distance,
                activityData.duration,
                activityData.start_date,
                activityData.average_speed,
                activityData.elevation_gain,
              ]
            );

            syncResults.synced++;
          } catch (error) {
            console.error(`Error syncing activity ${stravaActivity.id}:`, error);
            syncResults.errors.push({
              activityId: stravaActivity.id,
              error: error.message,
            });
          }
        }

        // If we got less than the requested per page, we're done
        if (activities.length < syncOptions.perPage) {
          break;
        }

        currentPage++;
        
        // Safety limit to prevent infinite loops
        if (currentPage > 10) {
          console.warn('Sync stopped at page 10 to prevent excessive API calls');
          break;
        }
      }

      return syncResults;
    } catch (error) {
      console.error('Activity sync error:', error);
      throw new Error(`Failed to sync activities: ${error.message}`);
    }
  }

  /**
   * Sync single activity from Strava
   * @param {string} userId User ID
   * @param {string} stravaActivityId Strava activity ID
   * @returns {Promise<Activity>} Synced activity
   */
  static async syncSingleActivity(userId, stravaActivityId) {
    const user = await UserService.findById(userId);
    if (!user || !user.stravaConnected) {
      throw new Error('User not connected to Strava');
    }

    const stravaAPI = getStravaAPI();
    const accessToken = await StravaService.ensureValidToken(user);
    
    // Get activity details from Strava
    const stravaActivity = await stravaAPI.getActivity(stravaActivityId, accessToken);
    
    // Create activity from Strava data
    const activity = Activity.fromStravaAPI(stravaActivity, userId);
    const validation = activity.validate();

    if (!validation.isValid) {
      throw new Error(`Invalid activity data: ${validation.errors.join(', ')}`);
    }

    const db = getDatabase();
    
    // Check if activity already exists
    const existingActivity = await db.get(
      'SELECT * FROM activities WHERE user_id = ? AND strava_activity_id = ?',
      [userId, stravaActivityId]
    );

    if (existingActivity) {
      return Activity.fromDatabase(existingActivity);
    }

    // Save activity to database
    const activityData = activity.toDatabase();
    await db.executeSQL(
      `INSERT INTO activities 
       (id, user_id, strava_activity_id, name, activity_type, distance, 
        duration, start_date, average_speed, elevation_gain, synced_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [
        activityData.id,
        activityData.user_id,
        activityData.strava_activity_id,
        activityData.name,
        activityData.activity_type,
        activityData.distance,
        activityData.duration,
        activityData.start_date,
        activityData.average_speed,
        activityData.elevation_gain,
      ]
    );

    return activity;
  }

  /**
   * Ensure user has valid Strava access token, refresh if needed
   * @param {User} user User object
   * @returns {Promise<string>} Valid access token
   */
  static async ensureValidToken(user) {
    if (!user.stravaConnected || !user.stravaAccessToken) {
      throw new Error('User not connected to Strava');
    }

    // For now, return the existing token
    // In production, implement token expiration checking and refresh
    // const stravaAPI = getStravaAPI();
    // if (stravaAPI.isTokenExpired(user.stravaTokenExpiresAt)) {
    //   const tokenData = await stravaAPI.refreshAccessToken(user.stravaRefreshToken);
    //   await UserService.refreshStravaToken(user.id, tokenData.accessToken, tokenData.refreshToken);
    //   return tokenData.accessToken;
    // }

    return user.stravaAccessToken;
  }

  /**
   * Refresh Strava access token for user
   * @param {string} userId User ID
   * @returns {Promise<string>} New access token
   */
  static async refreshUserToken(userId) {
    const user = await UserService.findById(userId);
    if (!user || !user.stravaConnected || !user.stravaRefreshToken) {
      throw new Error('User not connected to Strava or missing refresh token');
    }

    const stravaAPI = getStravaAPI();
    const tokenData = await stravaAPI.refreshAccessToken(user.stravaRefreshToken);
    
    await UserService.refreshStravaToken(userId, tokenData.accessToken, tokenData.refreshToken);
    
    return tokenData.accessToken;
  }

  /**
   * Get Strava rate limit information for monitoring
   * @returns {Object} Rate limit info
   */
  static getRateLimitInfo() {
    // This would be tracked from API responses
    // For now, return placeholder data
    return {
      limit: 100,
      usage: 0,
      resetTime: null,
    };
  }

  /**
   * Batch sync activities for all connected users
   * @param {Object} options Batch sync options
   * @returns {Promise<Object>} Batch sync results
   */
  static async batchSyncActivities(options = {}) {
    const { limit = 50 } = options;
    
    // Get users with Strava connections
    const users = await UserService.getUsersWithStrava({ limit });
    
    const batchResults = {
      usersProcessed: 0,
      totalSynced: 0,
      errors: [],
    };

    for (const user of users) {
      try {
        const syncResult = await StravaService.syncActivities(user.id, {
          perPage: 20, // Smaller batches for batch processing
        });
        
        batchResults.usersProcessed++;
        batchResults.totalSynced += syncResult.synced;
        
        if (syncResult.errors.length > 0) {
          batchResults.errors.push({
            userId: user.id,
            errors: syncResult.errors,
          });
        }
      } catch (error) {
        console.error(`Batch sync error for user ${user.id}:`, error);
        batchResults.errors.push({
          userId: user.id,
          error: error.message,
        });
      }
    }

    return batchResults;
  }

  /**
   * Handle Strava webhook event
   * @param {Object} webhookEvent Webhook event data
   * @returns {Promise<void>}
   */
  static async handleWebhookEvent(webhookEvent) {
    const { object_type, object_id, aspect_type, owner_id } = webhookEvent;

    if (object_type !== 'activity') {
      return; // Only handle activity events
    }

    try {
      // Find user by Strava athlete ID
      const db = getDatabase();
      const userRow = await db.get(
        'SELECT * FROM users WHERE strava_athlete_id = ?',
        [owner_id.toString()]
      );

      if (!userRow) {
        console.warn(`No user found for Strava athlete ID: ${owner_id}`);
        return;
      }

      const user = User.fromDatabase(userRow);

      switch (aspect_type) {
        case 'create':
          // Sync new activity
          await StravaService.syncSingleActivity(user.id, object_id.toString());
          console.log(`Synced new activity ${object_id} for user ${user.id}`);
          break;
          
        case 'update':
          // Re-sync updated activity
          await StravaService.syncSingleActivity(user.id, object_id.toString());
          console.log(`Updated activity ${object_id} for user ${user.id}`);
          break;
          
        case 'delete':
          // Delete activity from our database
          await db.executeSQL(
            'DELETE FROM activities WHERE user_id = ? AND strava_activity_id = ?',
            [user.id, object_id.toString()]
          );
          console.log(`Deleted activity ${object_id} for user ${user.id}`);
          break;
      }
    } catch (error) {
      console.error('Webhook event processing error:', error);
      throw error;
    }
  }
}

module.exports = StravaService;