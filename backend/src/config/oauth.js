'use strict';

/**
 * Google OAuth2 configuration and utilities
 * Handles Google OAuth2 flow for user authentication
 */
class GoogleOAuth {
  constructor() {
    this.clientId = process.env.GOOGLE_CLIENT_ID;
    this.clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    this.redirectUri = process.env.GOOGLE_REDIRECT_URI;
    
    if (!this.clientId || !this.clientSecret || !this.redirectUri) {
      console.warn('Google OAuth2 configuration incomplete. Check environment variables.');
    }
  }

  /**
   * Get Google OAuth2 authorization URL
   * @param {string} state Optional state parameter for CSRF protection
   * @returns {string} Authorization URL
   */
  getAuthorizationUrl(state = null) {
    const baseUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid profile email',
      access_type: 'offline',
      prompt: 'consent',
    });

    if (state) {
      params.append('state', state);
    }

    return `${baseUrl}?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   * @param {string} authorizationCode Authorization code from Google
   * @returns {Promise<Object>} Token response from Google
   */
  async exchangeCodeForToken(authorizationCode) {
    const tokenUrl = 'https://oauth2.googleapis.com/token';
    
    const tokenData = {
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code: authorizationCode,
      grant_type: 'authorization_code',
      redirect_uri: this.redirectUri,
    };

    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(tokenData).toString(),
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Token exchange failed: ${response.status} ${errorData}`);
      }

      const tokenResponse = await response.json();
      
      if (tokenResponse.error) {
        throw new Error(`Token exchange error: ${tokenResponse.error_description || tokenResponse.error}`);
      }

      return tokenResponse;
    } catch (error) {
      console.error('Google token exchange error:', error);
      throw new Error(`Failed to exchange authorization code: ${error.message}`);
    }
  }

  /**
   * Get user profile information from Google
   * @param {string} accessToken Google access token
   * @returns {Promise<Object>} User profile information
   */
  async getUserProfile(accessToken) {
    const profileUrl = 'https://www.googleapis.com/oauth2/v2/userinfo';

    try {
      const response = await fetch(profileUrl, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Profile fetch failed: ${response.status} ${errorData}`);
      }

      const profile = await response.json();
      
      if (profile.error) {
        throw new Error(`Profile fetch error: ${profile.error.message || profile.error}`);
      }

      return {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        picture: profile.picture,
        verified_email: profile.verified_email,
      };
    } catch (error) {
      console.error('Google profile fetch error:', error);
      throw new Error(`Failed to fetch user profile: ${error.message}`);
    }
  }

  /**
   * Verify Google ID token (for client-side authentication)
   * @param {string} idToken Google ID token
   * @returns {Promise<Object>} Verified token payload
   */
  async verifyIdToken(idToken) {
    const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`;

    try {
      const response = await fetch(verifyUrl);
      
      if (!response.ok) {
        throw new Error(`Token verification failed: ${response.status}`);
      }

      const tokenInfo = await response.json();
      
      if (tokenInfo.error) {
        throw new Error(`Token verification error: ${tokenInfo.error_description || tokenInfo.error}`);
      }

      // Verify the token is for our application
      if (tokenInfo.aud !== this.clientId) {
        throw new Error('Token audience mismatch');
      }

      // Check token expiration
      const now = Math.floor(Date.now() / 1000);
      if (tokenInfo.exp < now) {
        throw new Error('Token has expired');
      }

      return {
        id: tokenInfo.sub,
        email: tokenInfo.email,
        name: tokenInfo.name,
        picture: tokenInfo.picture,
        verified_email: tokenInfo.email_verified === 'true',
      };
    } catch (error) {
      console.error('Google ID token verification error:', error);
      throw new Error(`Failed to verify ID token: ${error.message}`);
    }
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refreshToken Google refresh token
   * @returns {Promise<Object>} New token response
   */
  async refreshAccessToken(refreshToken) {
    const tokenUrl = 'https://oauth2.googleapis.com/token';
    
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
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(refreshData).toString(),
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Token refresh failed: ${response.status} ${errorData}`);
      }

      const tokenResponse = await response.json();
      
      if (tokenResponse.error) {
        throw new Error(`Token refresh error: ${tokenResponse.error_description || tokenResponse.error}`);
      }

      return tokenResponse;
    } catch (error) {
      console.error('Google token refresh error:', error);
      throw new Error(`Failed to refresh token: ${error.message}`);
    }
  }

  /**
   * Revoke Google access token
   * @param {string} accessToken Google access token to revoke
   * @returns {Promise<boolean>} Success status
   */
  async revokeToken(accessToken) {
    const revokeUrl = `https://oauth2.googleapis.com/revoke?token=${accessToken}`;

    try {
      const response = await fetch(revokeUrl, {
        method: 'POST',
      });

      return response.ok;
    } catch (error) {
      console.error('Google token revocation error:', error);
      return false;
    }
  }

  /**
   * Check if Google OAuth2 is properly configured
   * @returns {boolean} Configuration status
   */
  isConfigured() {
    return !!(this.clientId && this.clientSecret && this.redirectUri);
  }

  /**
   * Generate state parameter for CSRF protection
   * @returns {string} Random state string
   */
  generateState() {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  /**
   * Validate state parameter
   * @param {string} receivedState State received from Google
   * @param {string} expectedState State stored in session
   * @returns {boolean} Validation result
   */
  validateState(receivedState, expectedState) {
    return receivedState === expectedState;
  }
}

// Singleton instance
let instance = null;

/**
 * Get Google OAuth2 singleton instance
 * @returns {GoogleOAuth}
 */
function getGoogleOAuth() {
  if (!instance) {
    instance = new GoogleOAuth();
  }
  return instance;
}

module.exports = {
  GoogleOAuth,
  getGoogleOAuth,
};