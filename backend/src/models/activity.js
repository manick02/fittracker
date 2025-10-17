'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * Activity entity model
 * Represents individual fitness activities imported from Strava
 */
class Activity {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.userId = data.user_id || data.userId;
    this.stravaActivityId = data.strava_activity_id || data.stravaActivityId;
    this.name = data.name;
    this.activityType = data.activity_type || data.activityType;
    this.distance = data.distance || 0;
    this.duration = data.duration;
    this.startDate = data.start_date || data.startDate;
    this.averageSpeed = data.average_speed || data.averageSpeed;
    this.elevationGain = data.elevation_gain || data.elevationGain;
    this.calories = data.calories;
    this.syncedAt = data.synced_at || data.syncedAt;
    this.createdAt = data.created_at || data.createdAt;
  }

  /**
   * Valid activity types supported by the application
   */
  static get VALID_TYPES() {
    return ['run', 'ride', 'swim', 'walk', 'hike', 'workout', 'yoga', 'other'];
  }

  /**
   * Validate activity data before saving
   * @returns {Object} { isValid: boolean, errors: string[] }
   */
  validate() {
    const errors = [];

    if (!this.userId) {
      errors.push('User ID is required');
    }

    if (!this.stravaActivityId) {
      errors.push('Strava activity ID is required');
    }

    if (!this.name || this.name.trim().length === 0) {
      errors.push('Activity name is required');
    }

    if (!this.activityType) {
      errors.push('Activity type is required');
    } else if (!Activity.VALID_TYPES.includes(this.activityType)) {
      errors.push(`Activity type must be one of: ${Activity.VALID_TYPES.join(', ')}`);
    }

    if (typeof this.distance !== 'number' || this.distance < 0) {
      errors.push('Distance must be a non-negative number');
    }

    if (!this.duration || this.duration <= 0) {
      errors.push('Duration must be positive');
    }

    if (!this.startDate) {
      errors.push('Start date is required');
    } else {
      const startTime = new Date(this.startDate);
      const now = new Date();
      if (startTime > now) {
        errors.push('Start date cannot be in the future');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Convert distance from meters to miles
   * @returns {number} Distance in miles
   */
  getDistanceInMiles() {
    return this.distance * 0.000621371; // meters to miles
  }

  /**
   * Convert distance from meters to kilometers
   * @returns {number} Distance in kilometers
   */
  getDistanceInKilometers() {
    return this.distance / 1000; // meters to kilometers
  }

  /**
   * Get duration in minutes
   * @returns {number} Duration in minutes
   */
  getDurationInMinutes() {
    return Math.round(this.duration / 60);
  }

  /**
   * Get duration in hours
   * @returns {number} Duration in hours
   */
  getDurationInHours() {
    return this.duration / 3600;
  }

  /**
   * Calculate pace in minutes per mile
   * @returns {number|null} Pace in minutes per mile, or null if no distance
   */
  getPacePerMile() {
    if (this.distance === 0) return null;
    const distanceInMiles = this.getDistanceInMiles();
    const durationInMinutes = this.getDurationInMinutes();
    return durationInMinutes / distanceInMiles;
  }

  /**
   * Calculate pace in minutes per kilometer
   * @returns {number|null} Pace in minutes per kilometer, or null if no distance
   */
  getPacePerKilometer() {
    if (this.distance === 0) return null;
    const distanceInKm = this.getDistanceInKilometers();
    const durationInMinutes = this.getDurationInMinutes();
    return durationInMinutes / distanceInKm;
  }

  /**
   * Check if activity contributes to a challenge goal
   * @param {Object} challenge Challenge object with goal_type and activity_types
   * @returns {boolean}
   */
  contributesToChallenge(challenge) {
    // Check if activity type is allowed for this challenge
    const allowedTypes = Array.isArray(challenge.activity_types) 
      ? challenge.activity_types 
      : JSON.parse(challenge.activity_types);
    
    return allowedTypes.includes(this.activityType);
  }

  /**
   * Calculate contribution value for a challenge goal
   * @param {Object} challenge Challenge object with goal_type
   * @returns {number} Contribution value
   */
  getContributionValue(challenge) {
    if (!this.contributesToChallenge(challenge)) {
      return 0;
    }

    switch (challenge.goal_type) {
      case 'distance':
        return challenge.goal_unit === 'miles' 
          ? this.getDistanceInMiles() 
          : this.getDistanceInKilometers();
      case 'time':
        return this.getDurationInMinutes();
      case 'activity_count':
        return 1;
      default:
        return 0;
    }
  }

  /**
   * Convert to database format
   * @returns {Object} Database-ready object
   */
  toDatabase() {
    return {
      id: this.id,
      user_id: this.userId,
      strava_activity_id: this.stravaActivityId,
      name: this.name,
      activity_type: this.activityType,
      distance: this.distance,
      duration: this.duration,
      start_date: this.startDate,
      average_speed: this.averageSpeed,
      elevation_gain: this.elevationGain,
      calories: this.calories,
      synced_at: this.syncedAt,
    };
  }

  /**
   * Convert to API response format
   * @returns {Object} API-ready object
   */
  toAPI() {
    return {
      id: this.id,
      name: this.name,
      activityType: this.activityType,
      distance: this.distance,
      distanceInMiles: this.getDistanceInMiles(),
      distanceInKilometers: this.getDistanceInKilometers(),
      duration: this.duration,
      durationInMinutes: this.getDurationInMinutes(),
      startDate: this.startDate,
      averageSpeed: this.averageSpeed,
      elevationGain: this.elevationGain,
      calories: this.calories,
      pacePerMile: this.getPacePerMile(),
      pacePerKilometer: this.getPacePerKilometer(),
      syncedAt: this.syncedAt,
      createdAt: this.createdAt,
    };
  }

  /**
   * Create from Strava API response
   * @param {Object} stravaActivity Strava API activity object
   * @param {string} userId User ID who owns this activity
   * @returns {Activity}
   */
  static fromStravaAPI(stravaActivity, userId) {
    return new Activity({
      userId,
      stravaActivityId: stravaActivity.id.toString(),
      name: stravaActivity.name,
      activityType: Activity.mapStravaType(stravaActivity.type),
      distance: stravaActivity.distance,
      duration: stravaActivity.moving_time,
      startDate: stravaActivity.start_date,
      averageSpeed: stravaActivity.average_speed,
      elevationGain: stravaActivity.total_elevation_gain,
    });
  }

  /**
   * Map Strava activity type to our internal types
   * @param {string} stravaType Strava activity type
   * @returns {string} Internal activity type
   */
  static mapStravaType(stravaType) {
    const typeMapping = {
      'Run': 'run',
      'Ride': 'ride',
      'Swim': 'swim',
      'Walk': 'walk',
      'Hike': 'hike',
      'Workout': 'workout',
      'Yoga': 'yoga',
      'WeightTraining': 'workout',
      'Crossfit': 'workout',
      'AlpineSki': 'other',
      'BackcountrySki': 'other',
      'Canoeing': 'other',
      'Kayaking': 'other',
      'Rowing': 'other',
      'Snowboard': 'other',
      'Snowshoe': 'hike',
    };

    return typeMapping[stravaType] || 'other';
  }

  /**
   * Create from database row
   * @param {Object} row Database row object
   * @returns {Activity}
   */
  static fromDatabase(row) {
    return new Activity({
      id: row.id,
      user_id: row.user_id,
      strava_activity_id: row.strava_activity_id,
      name: row.name,
      activity_type: row.activity_type,
      distance: row.distance,
      duration: row.duration,
      start_date: row.start_date,
      average_speed: row.average_speed,
      elevation_gain: row.elevation_gain,
      calories: row.calories,
      synced_at: row.synced_at,
      created_at: row.created_at,
    });
  }
}

module.exports = Activity;