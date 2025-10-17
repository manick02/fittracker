import React, { createContext, useContext, useReducer, useEffect } from 'react';

/**
 * Authentication Context for FitTracker
 * Manages user authentication state, Google OAuth2, and Strava connections
 */

// Authentication state actions
const AUTH_ACTIONS = {
  SET_LOADING: 'SET_LOADING',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_ERROR: 'LOGIN_ERROR',
  LOGOUT: 'LOGOUT',
  UPDATE_USER: 'UPDATE_USER',
  SET_STRAVA_CONNECTION: 'SET_STRAVA_CONNECTION'
};

// Initial authentication state
const initialState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  stravaConnected: false
};

// Authentication reducer
function authReducer(state, action) {
  switch (action.type) {
    case AUTH_ACTIONS.SET_LOADING:
      return {
        ...state,
        isLoading: action.payload,
        error: null
      };
    
    case AUTH_ACTIONS.LOGIN_SUCCESS:
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        stravaConnected: action.payload.strava_connected || false
      };
    
    case AUTH_ACTIONS.LOGIN_ERROR:
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: action.payload
      };
    
    case AUTH_ACTIONS.LOGOUT:
      return {
        ...initialState,
        isLoading: false
      };
    
    case AUTH_ACTIONS.UPDATE_USER:
      return {
        ...state,
        user: { ...state.user, ...action.payload }
      };
    
    case AUTH_ACTIONS.SET_STRAVA_CONNECTION:
      return {
        ...state,
        stravaConnected: action.payload,
        user: state.user ? { ...state.user, strava_connected: action.payload } : null
      };
    
    default:
      return state;
  }
}

// Create the authentication context
const AuthContext = createContext();

// Custom hook to use the auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Authentication provider component
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // API base URL
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

  /**
   * Check if user is already authenticated on app load
   */
  useEffect(() => {
    checkAuthStatus();
  }, []);

  /**
   * Check current authentication status
   */
  const checkAuthStatus = async () => {
    try {
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true });
      
      const token = localStorage.getItem('auth_token');
      if (!token) {
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        return;
      }

      const response = await fetch(`${API_BASE_URL}/users/profile`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const userData = await response.json();
        dispatch({ type: AUTH_ACTIONS.LOGIN_SUCCESS, payload: userData });
      } else {
        // Invalid token, remove it
        localStorage.removeItem('auth_token');
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
      }
    } catch (error) {
      console.error('Auth status check failed:', error);
      localStorage.removeItem('auth_token');
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
    }
  };

  /**
   * Initiate Google OAuth2 login
   */
  const loginWithGoogle = () => {
    const loginUrl = `${API_BASE_URL}/auth/google`;
    window.location.href = loginUrl;
  };

  /**
   * Handle Google OAuth2 callback with ID token
   * @param {string} idToken - Google ID token from OAuth2 flow
   */
  const handleGoogleCallback = async (idToken) => {
    try {
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true });

      const response = await fetch(`${API_BASE_URL}/auth/google/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ idToken })
      });

      const data = await response.json();

      if (response.ok) {
        // Store auth token
        localStorage.setItem('auth_token', data.token);
        dispatch({ type: AUTH_ACTIONS.LOGIN_SUCCESS, payload: data.user });
        return { success: true, user: data.user };
      } else {
        dispatch({ type: AUTH_ACTIONS.LOGIN_ERROR, payload: data.error || 'Login failed' });
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Google callback error:', error);
      dispatch({ type: AUTH_ACTIONS.LOGIN_ERROR, payload: 'Network error during login' });
      return { success: false, error: 'Network error' };
    }
  };

  /**
   * Logout user
   */
  const logout = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      
      if (token) {
        // Call backend logout endpoint
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear local storage and state
      localStorage.removeItem('auth_token');
      dispatch({ type: AUTH_ACTIONS.LOGOUT });
    }
  };

  /**
   * Connect to Strava
   */
  const connectStrava = () => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      throw new Error('Must be authenticated to connect Strava');
    }

    const stravaUrl = `${API_BASE_URL}/auth/strava?token=${encodeURIComponent(token)}`;
    window.location.href = stravaUrl;
  };

  /**
   * Disconnect from Strava
   */
  const disconnectStrava = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      
      const response = await fetch(`${API_BASE_URL}/auth/strava/disconnect`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        dispatch({ type: AUTH_ACTIONS.SET_STRAVA_CONNECTION, payload: false });
        return { success: true };
      } else {
        const data = await response.json();
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Strava disconnect error:', error);
      return { success: false, error: 'Network error' };
    }
  };

  /**
   * Update user profile
   * @param {Object} updates - Profile updates
   */
  const updateProfile = async (updates) => {
    try {
      const token = localStorage.getItem('auth_token');
      
      const response = await fetch(`${API_BASE_URL}/users/profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updates)
      });

      if (response.ok) {
        const updatedUser = await response.json();
        dispatch({ type: AUTH_ACTIONS.UPDATE_USER, payload: updatedUser });
        return { success: true, user: updatedUser };
      } else {
        const data = await response.json();
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Profile update error:', error);
      return { success: false, error: 'Network error' };
    }
  };

  /**
   * Get authenticated request headers
   */
  const getAuthHeaders = () => {
    const token = localStorage.getItem('auth_token');
    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
  };

  // Context value
  const value = {
    // State
    ...state,
    
    // Actions
    loginWithGoogle,
    handleGoogleCallback,
    logout,
    connectStrava,
    disconnectStrava,
    updateProfile,
    checkAuthStatus,
    getAuthHeaders
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;