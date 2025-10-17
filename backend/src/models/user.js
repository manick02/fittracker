'use strict';

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

/**
 * User entity model
 * Handles user account data, Google OAuth2 integration, and Strava connections
 */
class User {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.googleId = data.google_id || data.googleId;
    this.email = data.email;
    this.name = data.name;
    this.avatarUrl = data.avatar_url || data.avatarUrl;
    this.stravaConnected = data.strava_connected || data.stravaConnected || false;
    this.stravaAthleteId = data.strava_athlete_id || data.stravaAthleteId;
    this.stravaAccessToken = data.strava_access_token || data.stravaAccessToken;
    this.stravaRefreshToken = data.strava_refresh_token || data.stravaRefreshToken;
    this.createdAt = data.created_at || data.createdAt;
    this.updatedAt = data.updated_at || data.updatedAt;
  }

  /**
   * Validate user data before saving
   * @returns {Object} { isValid: boolean, errors: string[] }
   */
  validate() {
    const errors = [];

    if (!this.googleId) {
      errors.push('Google ID is required');
    }

    if (!this.email) {
      errors.push('Email is required');
    } else if (!this.isValidEmail(this.email)) {
      errors.push('Email format is invalid');
    }

    if (!this.name || this.name.trim().length === 0) {
      errors.push('Name is required and cannot be empty');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Check if email format is valid
   * @param {string} email
   * @returns {boolean}
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Convert to database format
   * @returns {Object} Database-ready object
   */
  toDatabase() {
    return {
      id: this.id,
      google_id: this.googleId,
      email: this.email,
      name: this.name,
      avatar_url: this.avatarUrl,
      strava_connected: this.stravaConnected,
      strava_athlete_id: this.stravaAthleteId,
      strava_access_token: this.stravaAccessToken,
      strava_refresh_token: this.stravaRefreshToken,
    };
  }

  /**
   * Convert to API response format (excludes sensitive data)
   * @returns {Object} API-safe object
   */
  toAPI() {
    return {
      id: this.id,
      email: this.email,
      name: this.name,
      avatarUrl: this.avatarUrl,
      stravaConnected: this.stravaConnected,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  /**
   * Update Strava connection details
   * @param {Object} stravaData
   * @param {string} stravaData.athleteId
   * @param {string} stravaData.accessToken
   * @param {string} stravaData.refreshToken
   */
  updateStravaConnection(stravaData) {
    this.stravaConnected = true;
    this.stravaAthleteId = stravaData.athleteId;
    this.stravaAccessToken = stravaData.accessToken;
    this.stravaRefreshToken = stravaData.refreshToken;
  }

  /**
   * Disconnect Strava account
   */
  disconnectStrava() {
    this.stravaConnected = false;
    this.stravaAthleteId = null;
    this.stravaAccessToken = null;
    this.stravaRefreshToken = null;
  }

  /**
   * Check if user has valid Strava tokens
   * @returns {boolean}
   */
  hasValidStravaTokens() {
    return this.stravaConnected && this.stravaAccessToken && this.stravaRefreshToken;
  }

  /**
   * Create from Google OAuth2 profile
   * @param {Object} googleProfile
   * @returns {User}
   */
  static fromGoogleProfile(googleProfile) {
    return new User({
      googleId: googleProfile.id,
      email: googleProfile.email,
      name: googleProfile.name,
      avatarUrl: googleProfile.picture,
    });
  }

  /**
   * Create from database row
   * @param {Object} row Database row object
   * @returns {User}
   */
  static fromDatabase(row) {
    return new User({
      id: row.id,
      google_id: row.google_id,
      email: row.email,
      name: row.name,
      avatar_url: row.avatar_url,
      strava_connected: Boolean(row.strava_connected),
      strava_athlete_id: row.strava_athlete_id,
      strava_access_token: row.strava_access_token,
      strava_refresh_token: row.strava_refresh_token,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  }
}

module.exports = User;