import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Google Sign-In Component
 * Handles Google OAuth2 authentication using Google's JavaScript library
 */
const GoogleSignIn = ({ onSuccess, onError, className = '', disabled = false }) => {
  const { handleGoogleCallback, isLoading } = useAuth();
  const [googleLoaded, setGoogleLoaded] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Google Client ID from environment variables
  const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  /**
   * Load Google Identity Services JavaScript library
   */
  useEffect(() => {
    const loadGoogleScript = () => {
      // Check if Google script is already loaded
      if (window.google?.accounts?.id) {
        initializeGoogleSignIn();
        return;
      }

      // Load Google Identity Services script
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initializeGoogleSignIn;
      script.onerror = () => {
        console.error('Failed to load Google Identity Services');
        if (onError) onError('Failed to load Google Sign-In');
      };
      
      document.head.appendChild(script);

      // Cleanup function
      return () => {
        if (document.head.contains(script)) {
          document.head.removeChild(script);
        }
      };
    };

    const initializeGoogleSignIn = () => {
      if (!GOOGLE_CLIENT_ID) {
        console.error('Google Client ID not found in environment variables');
        if (onError) onError('Google Sign-In not configured');
        return;
      }

      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true
        });

        setGoogleLoaded(true);
      } catch (error) {
        console.error('Failed to initialize Google Sign-In:', error);
        if (onError) onError('Failed to initialize Google Sign-In');
      }
    };

    loadGoogleScript();
  }, [GOOGLE_CLIENT_ID]);

  /**
   * Handle Google credential response
   * @param {Object} response - Google credential response
   */
  const handleCredentialResponse = async (response) => {
    try {
      setIsSigningIn(true);
      
      // The response.credential contains the JWT ID token
      const result = await handleGoogleCallback(response.credential);
      
      if (result.success) {
        if (onSuccess) onSuccess(result.user);
      } else {
        if (onError) onError(result.error || 'Authentication failed');
      }
    } catch (error) {
      console.error('Google sign-in error:', error);
      if (onError) onError('Sign-in failed');
    } finally {
      setIsSigningIn(false);
    }
  };

  /**
   * Trigger Google Sign-In popup
   */
  const handleSignInClick = () => {
    if (!googleLoaded || !window.google?.accounts?.id) {
      if (onError) onError('Google Sign-In not ready');
      return;
    }

    try {
      window.google.accounts.id.prompt();
    } catch (error) {
      console.error('Failed to show Google Sign-In prompt:', error);
      if (onError) onError('Failed to show sign-in prompt');
    }
  };

  // Show loading state while Google script loads
  if (!googleLoaded) {
    return (
      <button 
        className={`google-signin-button loading ${className}`} 
        disabled={true}
      >
        <div className="loading-spinner"></div>
        Loading...
      </button>
    );
  }

  return (
    <button
      onClick={handleSignInClick}
      disabled={disabled || isLoading || isSigningIn}
      className={`google-signin-button ${className} ${isSigningIn ? 'signing-in' : ''}`}
      type="button"
    >
      {isSigningIn ? (
        <>
          <div className="loading-spinner"></div>
          Signing in...
        </>
      ) : (
        <>
          <GoogleIcon />
          Sign in with Google
        </>
      )}
    </button>
  );
};

/**
 * Google Icon Component
 */
const GoogleIcon = () => (
  <svg 
    width="20" 
    height="20" 
    viewBox="0 0 24 24" 
    className="google-icon"
  >
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export default GoogleSignIn;