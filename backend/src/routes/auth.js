'use strict';

const express = require('express');
const { getDatabase } = require('../db/connection');
const { getGoogleOAuth } = require('../config/oauth');
const { getStravaAPI } = require('../config/strava');
const AuthMiddleware = require('../middleware/auth');
const User = require('../models/user');

const router = express.Router();

/**
 * Authentication routes
 * Handles Google OAuth2 and Strava OAuth2 flows
 */

/**
 * GET /auth/google
 * Initiate Google OAuth2 flow
 */
router.get('/google', (req, res) => {
  try {
    const googleOAuth = getGoogleOAuth();
    
    if (!googleOAuth.isConfigured()) {
      return res.status(500).json({
        error: 'Google OAuth2 not configured',
        code: 'OAUTH_NOT_CONFIGURED',
      });
    }

    // Generate state for CSRF protection
    const state = googleOAuth.generateState();
    
    // Store state in session or use a different method for verification
    // For now, we'll include it in the URL
    const authUrl = googleOAuth.getAuthorizationUrl(state);
    
    res.json({
      authUrl,
      state, // In production, this should be stored server-side
    });
  } catch (error) {
    console.error('Google OAuth initiation error:', error);
    res.status(500).json({
      error: 'Failed to initiate Google OAuth',
      code: 'OAUTH_INIT_ERROR',
    });
  }
});

/**
 * GET /auth/google/callback
 * Handle Google OAuth2 callback
 */
router.get('/google/callback', async (req, res) => {
  const { code, state, error } = req.query;

  try {
    // Handle OAuth errors
    if (error) {
      return res.status(400).json({
        error: 'Google OAuth error',
        code: 'OAUTH_ERROR',
        details: error,
      });
    }

    if (!code) {
      return res.status(400).json({
        error: 'Authorization code not provided',
        code: 'MISSING_AUTH_CODE',
      });
    }

    const googleOAuth = getGoogleOAuth();
    
    // Exchange code for token
    const tokenResponse = await googleOAuth.exchangeCodeForToken(code);
    
    // Get user profile
    const userProfile = await googleOAuth.getUserProfile(tokenResponse.access_token);
    
    if (!userProfile.verified_email) {
      return res.status(400).json({
        error: 'Google account email not verified',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    // Find or create user in database
    const db = getDatabase();
    let userRow = await db.get(
      'SELECT * FROM users WHERE google_id = ? OR email = ?',
      [userProfile.id, userProfile.email]
    );

    let user;
    if (userRow) {
      // Update existing user
      user = User.fromDatabase(userRow);
      user.name = userProfile.name;
      user.avatarUrl = userProfile.picture;
      
      await db.executeSQL(
        'UPDATE users SET name = ?, avatar_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [user.name, user.avatarUrl, user.id]
      );
    } else {
      // Create new user
      user = User.fromGoogleProfile(userProfile);
      const validation = user.validate();
      
      if (!validation.isValid) {
        return res.status(400).json({
          error: 'Invalid user data',
          code: 'VALIDATION_ERROR',
          details: validation.errors,
        });
      }

      const userData = user.toDatabase();
      await db.executeSQL(
        `INSERT INTO users (id, google_id, email, name, avatar_url) 
         VALUES (?, ?, ?, ?, ?)`,
        [userData.id, userData.google_id, userData.email, userData.name, userData.avatar_url]
      );
    }

    // Generate JWT token
    const jwtToken = AuthMiddleware.generateToken(user);
    
    // In production, redirect to frontend with token
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const redirectUrl = `${frontendUrl}/auth/callback?token=${jwtToken}`;
    
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('Google OAuth callback error:', error);
    
    // Redirect to frontend with error
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const errorUrl = `${frontendUrl}/auth/error?message=${encodeURIComponent(error.message)}`;
    
    res.redirect(errorUrl);
  }
});

/**
 * POST /auth/google/verify
 * Verify Google ID token (for client-side authentication)
 */
router.post('/google/verify', async (req, res) => {
  const { idToken } = req.body;

  try {
    if (!idToken) {
      return res.status(400).json({
        error: 'ID token required',
        code: 'MISSING_ID_TOKEN',
      });
    }

    const googleOAuth = getGoogleOAuth();
    
    // Verify ID token
    const userProfile = await googleOAuth.verifyIdToken(idToken);
    
    if (!userProfile.verified_email) {
      return res.status(400).json({
        error: 'Google account email not verified',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    // Find or create user in database
    const db = getDatabase();
    let userRow = await db.get(
      'SELECT * FROM users WHERE google_id = ? OR email = ?',
      [userProfile.id, userProfile.email]
    );

    let user;
    if (userRow) {
      // Update existing user
      user = User.fromDatabase(userRow);
      user.name = userProfile.name;
      user.avatarUrl = userProfile.picture;
      
      await db.executeSQL(
        'UPDATE users SET name = ?, avatar_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [user.name, user.avatarUrl, user.id]
      );
    } else {
      // Create new user
      user = User.fromGoogleProfile(userProfile);
      const validation = user.validate();
      
      if (!validation.isValid) {
        return res.status(400).json({
          error: 'Invalid user data',
          code: 'VALIDATION_ERROR',
          details: validation.errors,
        });
      }

      const userData = user.toDatabase();
      await db.executeSQL(
        `INSERT INTO users (id, google_id, email, name, avatar_url) 
         VALUES (?, ?, ?, ?, ?)`,
        [userData.id, userData.google_id, userData.email, userData.name, userData.avatar_url]
      );
    }

    // Generate JWT token
    const jwtToken = AuthMiddleware.generateToken(user);
    
    res.json({
      token: jwtToken,
      user: user.toAPI(),
    });
  } catch (error) {
    console.error('Google ID token verification error:', error);
    res.status(400).json({
      error: 'Invalid ID token',
      code: 'INVALID_ID_TOKEN',
      details: error.message,
    });
  }
});

/**
 * POST /auth/logout
 * Logout user (revoke token)
 */
router.post('/logout', AuthMiddleware.authenticateToken, async (req, res) => {
  try {
    // In a more sophisticated implementation, we would:
    // 1. Add token to blacklist
    // 2. Revoke Google/Strava tokens
    // 3. Clear any stored sessions
    
    res.json({
      message: 'Successfully logged out',
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Logout failed',
      code: 'LOGOUT_ERROR',
    });
  }
});

/**
 * GET /auth/me
 * Get current user information
 */
router.get('/me', AuthMiddleware.authenticateToken, (req, res) => {
  try {
    res.json({
      user: req.user.toAPI(),
    });
  } catch (error) {
    console.error('Get user info error:', error);
    res.status(500).json({
      error: 'Failed to get user information',
      code: 'USER_INFO_ERROR',
    });
  }
});

/**
 * GET /auth/strava
 * Initiate Strava OAuth2 flow
 */
router.get('/strava', AuthMiddleware.authenticateToken, (req, res) => {
  try {
    const stravaAPI = getStravaAPI();
    
    if (!stravaAPI.isConfigured()) {
      return res.status(500).json({
        error: 'Strava API not configured',
        code: 'STRAVA_NOT_CONFIGURED',
      });
    }

    // Include user ID in state for callback verification
    const state = `${req.user.id}-${Date.now()}`;
    const authUrl = stravaAPI.getAuthorizationUrl(state);
    
    res.json({
      authUrl,
      state,
    });
  } catch (error) {
    console.error('Strava OAuth initiation error:', error);
    res.status(500).json({
      error: 'Failed to initiate Strava OAuth',
      code: 'STRAVA_INIT_ERROR',
    });
  }
});

/**
 * GET /auth/strava/callback
 * Handle Strava OAuth2 callback
 */
router.get('/strava/callback', AuthMiddleware.authenticateToken, async (req, res) => {
  const { code, state, error } = req.query;

  try {
    // Handle OAuth errors
    if (error) {
      return res.status(400).json({
        error: 'Strava OAuth error',
        code: 'STRAVA_OAUTH_ERROR',
        details: error,
      });
    }

    if (!code) {
      return res.status(400).json({
        error: 'Authorization code not provided',
        code: 'MISSING_AUTH_CODE',
      });
    }

    // Validate state contains user ID
    if (!state || !state.startsWith(req.user.id)) {
      return res.status(400).json({
        error: 'Invalid state parameter',
        code: 'INVALID_STATE',
      });
    }

    const stravaAPI = getStravaAPI();
    
    // Exchange code for token and athlete data
    const tokenData = await stravaAPI.exchangeCodeForToken(code);
    
    // Update user with Strava connection
    const db = getDatabase();
    
    // Store encrypted tokens (in production, use proper encryption)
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
        tokenData.athlete.id.toString(),
        tokenData.accessToken, // TODO: Encrypt in production
        tokenData.refreshToken, // TODO: Encrypt in production
        req.user.id,
      ]
    );

    // Update user object
    req.user.updateStravaConnection({
      athleteId: tokenData.athlete.id.toString(),
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
    });

    // In production, redirect to frontend with success
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const redirectUrl = `${frontendUrl}/settings/strava?connected=true`;
    
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('Strava OAuth callback error:', error);
    
    // Redirect to frontend with error
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const errorUrl = `${frontendUrl}/settings/strava?error=${encodeURIComponent(error.message)}`;
    
    res.redirect(errorUrl);
  }
});

/**
 * DELETE /auth/strava/disconnect
 * Disconnect Strava account
 */
router.delete('/strava/disconnect', AuthMiddleware.authenticateToken, async (req, res) => {
  try {
    if (!req.user.stravaConnected) {
      return res.status(400).json({
        error: 'Strava not connected',
        code: 'STRAVA_NOT_CONNECTED',
      });
    }

    const stravaAPI = getStravaAPI();
    
    // Revoke Strava access token
    if (req.user.stravaAccessToken) {
      try {
        await stravaAPI.deauthorize(req.user.stravaAccessToken);
      } catch (error) {
        console.warn('Failed to revoke Strava token:', error.message);
        // Continue with disconnection even if revocation fails
      }
    }

    // Remove Strava connection from database
    const db = getDatabase();
    await db.executeSQL(
      `UPDATE users SET 
         strava_connected = ?, 
         strava_athlete_id = NULL, 
         strava_access_token = NULL, 
         strava_refresh_token = NULL,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [false, req.user.id]
    );

    // Update user object
    req.user.disconnectStrava();

    res.json({
      message: 'Strava account disconnected successfully',
      user: req.user.toAPI(),
    });
  } catch (error) {
    console.error('Strava disconnect error:', error);
    res.status(500).json({
      error: 'Failed to disconnect Strava account',
      code: 'STRAVA_DISCONNECT_ERROR',
    });
  }
});

module.exports = router;