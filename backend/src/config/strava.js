'use strict';

/**
 * Strava API configuration and utilities
 * Handles Strava OAuth2 flow and API interactions for fitness data
 */
class StravaAPI {
  constructor() {
    this.clientId = process.env.STRAVA_CLIENT_ID;
    this.clientSecret = process.env.STRAVA_CLIENT_SECRET;
    this.redirectUri = process.env.STRAVA_REDIRECT_URI;
    this.baseUrl = 'https://www.strava.com/api/v3';
    this.authUrl = 'https://www.strava.com/oauth';
    
    if (!this.clientId || !this.clientSecret || !this.redirectUri) {
      console.warn('Strava API configuration incomplete. Check environment variables.');
    }
  }

  /**
   * Get Strava OAuth2 authorization URL
   * @param {string} state Optional state parameter for CSRF protection
   * @returns {string} Authorization URL
   */
  getAuthorizationUrl(state = null) {
    const authUrl = `${this.authUrl}/authorize`;
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'read,activity:read_all,profile:read_all',
      approval_prompt: 'force',
    });

    if (state) {
      params.append('state', state);
    }

    return `${authUrl}?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   * @param {string} authorizationCode Authorization code from Strava
   * @returns {Promise<Object>} Token and athlete information
   */
  async exchangeCodeForToken(authorizationCode) {
    const tokenUrl = `${this.authUrl}/token`;
    
    const tokenData = {
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code: authorizationCode,
      grant_type: 'authorization_code',
    };

    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tokenData),
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Token exchange failed: ${response.status} ${errorData}`);
      }

      const tokenResponse = await response.json();
      
      if (tokenResponse.errors) {
        throw new Error(`Token exchange error: ${JSON.stringify(tokenResponse.errors)}`);
      }

      return {
        accessToken: tokenResponse.access_token,
        refreshToken: tokenResponse.refresh_token,
        expiresAt: tokenResponse.expires_at,
        athlete: {
          id: tokenResponse.athlete.id,
          username: tokenResponse.athlete.username,
          firstname: tokenResponse.athlete.firstname,
          lastname: tokenResponse.athlete.lastname,
          profile: tokenResponse.athlete.profile,
          city: tokenResponse.athlete.city,
          state: tokenResponse.athlete.state,
          country: tokenResponse.athlete.country,
        },
      };
    } catch (error) {
      console.error('Strava token exchange error:', error);
      throw new Error(`Failed to exchange authorization code: ${error.message}`);
    }
  }

  /**
   * Refresh Strava access token
   * @param {string} refreshToken Strava refresh token
   * @returns {Promise<Object>} New token information
   */
  async refreshAccessToken(refreshToken) {
    const tokenUrl = `${this.authUrl}/token`;
    
    const refreshData = {
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    };

    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(refreshData),
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Token refresh failed: ${response.status} ${errorData}`);
      }

      const tokenResponse = await response.json();
      
      if (tokenResponse.errors) {
        throw new Error(`Token refresh error: ${JSON.stringify(tokenResponse.errors)}`);
      }

      return {
        accessToken: tokenResponse.access_token,
        refreshToken: tokenResponse.refresh_token,
        expiresAt: tokenResponse.expires_at,
      };
    } catch (error) {
      console.error('Strava token refresh error:', error);
      throw new Error(`Failed to refresh token: ${error.message}`);
    }
  }

  /**
   * Get athlete profile information
   * @param {string} accessToken Strava access token
   * @returns {Promise<Object>} Athlete profile
   */
  async getAthleteProfile(accessToken) {
    try {
      const response = await this.makeAPIRequest('/athlete', accessToken);
      return response;
    } catch (error) {
      console.error('Failed to fetch athlete profile:', error);
      throw error;
    }
  }

  /**
   * Get athlete activities
   * @param {string} accessToken Strava access token
   * @param {Object} options Query options
   * @param {Date} options.after Activities after this date
   * @param {Date} options.before Activities before this date
   * @param {number} options.page Page number (default: 1)
   * @param {number} options.perPage Activities per page (max: 200, default: 30)
   * @returns {Promise<Array>} Array of activities
   */
  async getAthleteActivities(accessToken, options = {}) {
    const params = new URLSearchParams();
    
    if (options.after) {
      params.append('after', Math.floor(new Date(options.after).getTime() / 1000));
    }
    
    if (options.before) {
      params.append('before', Math.floor(new Date(options.before).getTime() / 1000));
    }
    
    params.append('page', (options.page || 1).toString());
    params.append('per_page', Math.min(options.perPage || 30, 200).toString());

    const endpoint = `/athlete/activities?${params.toString()}`;

    try {
      const activities = await this.makeAPIRequest(endpoint, accessToken);
      return activities;
    } catch (error) {
      console.error('Failed to fetch athlete activities:', error);
      throw error;
    }
  }

  /**
   * Get specific activity details
   * @param {string} activityId Strava activity ID
   * @param {string} accessToken Strava access token
   * @returns {Promise<Object>} Activity details
   */
  async getActivity(activityId, accessToken) {
    const endpoint = `/activities/${activityId}`;

    try {
      const activity = await this.makeAPIRequest(endpoint, accessToken);
      return activity;
    } catch (error) {
      console.error(`Failed to fetch activity ${activityId}:`, error);
      throw error;
    }
  }

  /**
   * Deauthorize application (disconnect from Strava)
   * @param {string} accessToken Strava access token
   * @returns {Promise<boolean>} Success status
   */
  async deauthorize(accessToken) {
    const deauthUrl = `${this.authUrl}/deauthorize`;

    try {
      const response = await fetch(deauthUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      return response.ok;
    } catch (error) {
      console.error('Strava deauthorization error:', error);
      return false;
    }
  }

  /**
   * Make authenticated API request to Strava
   * @param {string} endpoint API endpoint (without base URL)
   * @param {string} accessToken Strava access token
   * @param {Object} options Request options
   * @returns {Promise<Object>} API response
   */
  async makeAPIRequest(endpoint, accessToken, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...options.headers,
    };

    try {
      const response = await fetch(url, {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorData;
        
        try {
          errorData = JSON.parse(errorText);
        } catch {
          errorData = { message: errorText };
        }

        // Handle specific Strava errors
        if (response.status === 401) {
          throw new Error('Strava token expired or invalid');
        } else if (response.status === 403) {
          throw new Error('Strava API access forbidden');
        } else if (response.status === 429) {
          throw new Error('Strava API rate limit exceeded');
        }

        throw new Error(`Strava API error: ${response.status} ${errorData.message || errorText}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      if (error.message.includes('fetch')) {
        throw new Error('Network error connecting to Strava API');
      }
      throw error;
    }
  }

  /**
   * Check if access token is expired
   * @param {number} expiresAt Unix timestamp of token expiration
   * @returns {boolean} True if token is expired
   */
  isTokenExpired(expiresAt) {
    const now = Math.floor(Date.now() / 1000);
    const buffer = 300; // 5 minutes buffer
    return now >= (expiresAt - buffer);
  }

  /**
   * Get rate limit information from response headers
   * @param {Response} response Fetch response object
   * @returns {Object} Rate limit information
   */
  getRateLimitInfo(response) {
    return {
      limit: parseInt(response.headers.get('X-RateLimit-Limit')) || null,
      usage: parseInt(response.headers.get('X-RateLimit-Usage')) || null,
    };
  }

  /**
   * Check if Strava API is properly configured
   * @returns {boolean} Configuration status
   */
  isConfigured() {
    return !!(this.clientId && this.clientSecret && this.redirectUri);
  }

  /**
   * Validate webhook subscription (for real-time updates)
   * @param {string} hubMode Webhook mode
   * @param {string} hubChallenge Webhook challenge
   * @param {string} hubVerifyToken Webhook verify token
   * @returns {string|null} Challenge response or null if invalid
   */
  validateWebhook(hubMode, hubChallenge, hubVerifyToken) {
    const expectedToken = process.env.STRAVA_WEBHOOK_TOKEN || 'fittracker-webhook';
    
    if (hubMode === 'subscribe' && hubVerifyToken === expectedToken) {
      return hubChallenge;
    }
    
    return null;
  }
}

// Singleton instance
let instance = null;

/**
 * Get Strava API singleton instance
 * @returns {StravaAPI}
 */
function getStravaAPI() {
  if (!instance) {
    instance = new StravaAPI();
  }
  return instance;
}

module.exports = {
  StravaAPI,
  getStravaAPI,
};