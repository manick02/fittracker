import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import GoogleSignIn from '../components/GoogleSignIn';
import './LoginPage.css';

/**
 * Login and Setup Page Component
 * Initial page for unauthenticated users with Google OAuth2 sign-in
 */
const LoginPage = () => {
  const { isLoading } = useAuth();
  const [error, setError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  /**
   * Handle successful Google sign-in
   * @param {Object} user - User data from successful authentication
   */
  const handleSignInSuccess = (user) => {
    console.log('User signed in successfully:', user);
    setError('');
    setIsSigningIn(false);
    // Navigation will be handled by App.jsx based on auth state
  };

  /**
   * Handle sign-in errors
   * @param {string} errorMessage - Error message to display
   */
  const handleSignInError = (errorMessage) => {
    console.error('Sign-in error:', errorMessage);
    setError(errorMessage);
    setIsSigningIn(false);
  };

  return (
    <div className="login-page">
      <div className="login-container">
        {/* Header */}
        <div className="login-header">
          <div className="app-logo">
            <FitTrackerIcon />
          </div>
          <h1 className="app-title">FitTracker</h1>
          <p className="app-subtitle">
            Track your fitness challenges and compete with friends
          </p>
        </div>

        {/* Features Overview */}
        <div className="features-section">
          <h2>What you can do with FitTracker:</h2>
          <div className="features-grid">
            <div className="feature-item">
              <div className="feature-icon">🏃‍♂️</div>
              <h3>Sync with Strava</h3>
              <p>Connect your Strava account to automatically import your activities</p>
            </div>
            <div className="feature-item">
              <div className="feature-icon">🏆</div>
              <h3>Create Challenges</h3>
              <p>Set up fitness challenges with custom goals and time frames</p>
            </div>
            <div className="feature-item">
              <div className="feature-icon">👥</div>
              <h3>Compete with Friends</h3>
              <p>Invite friends to join your challenges and track progress together</p>
            </div>
            <div className="feature-item">
              <div className="feature-icon">📊</div>
              <h3>Track Progress</h3>
              <p>Monitor your progress and see detailed statistics and leaderboards</p>
            </div>
          </div>
        </div>

        {/* Sign-in Section */}
        <div className="signin-section">
          <h2>Get started today</h2>
          <p className="signin-description">
            Sign in with Google to create your account and start tracking your fitness journey
          </p>

          {/* Error Message */}
          {error && (
            <div className="error-message">
              <span className="error-icon">⚠️</span>
              {error}
            </div>
          )}

          {/* Google Sign-In Button */}
          <div className="signin-button-container">
            <GoogleSignIn
              onSuccess={handleSignInSuccess}
              onError={handleSignInError}
              disabled={isLoading || isSigningIn}
              className="primary-signin-button"
            />
          </div>

          {/* Privacy Notice */}
          <div className="privacy-notice">
            <p>
              By signing in, you agree to our terms of service and privacy policy.
              We only use your Google account to create and authenticate your FitTracker account.
            </p>
          </div>
        </div>

        {/* How it Works */}
        <div className="how-it-works">
          <h2>How it works</h2>
          <div className="steps">
            <div className="step">
              <div className="step-number">1</div>
              <div className="step-content">
                <h3>Sign in with Google</h3>
                <p>Use your Google account to create your FitTracker profile</p>
              </div>
            </div>
            <div className="step">
              <div className="step-number">2</div>
              <div className="step-content">
                <h3>Connect Strava</h3>
                <p>Link your Strava account to automatically sync your activities</p>
              </div>
            </div>
            <div className="step">
              <div className="step-number">3</div>
              <div className="step-content">
                <h3>Create Challenges</h3>
                <p>Set up challenges and invite friends to join the competition</p>
              </div>
            </div>
            <div className="step">
              <div className="step-number">4</div>
              <div className="step-content">
                <h3>Track & Compete</h3>
                <p>Monitor progress and see who comes out on top</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * FitTracker App Icon Component
 */
const FitTrackerIcon = () => (
  <svg 
    width="64" 
    height="64" 
    viewBox="0 0 24 24" 
    className="app-icon"
    fill="currentColor"
  >
    <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.5L8.9 7c-.1-.2-.4-.2-.6-.1l-2.9 1.7c-.4.2-.5.7-.3 1.1.2.4.7.5 1.1.3L8.5 8.9l.7 1.2-.1.1c-.1 0-.2.1-.2.2L8 12.5c-.1.5.3 1 .8 1.1.5.1 1-.3 1.1-.8l.8-2.3c.1-.3 0-.7-.3-.9l-.6-1.1zm-3.2 8.7l2.9-1.7c.4-.2.5-.7.3-1.1s-.7-.5-1.1-.3L6.4 15c-.4.2-.5.7-.3 1.1.2.4.7.5 1.1.3L9.5 15l.7 1.2zm11.9-9.5c-.2-.4-.7-.5-1.1-.3l-2.9 1.7c-.4.2-.5.7-.3 1.1.2.4.7.5 1.1.3l2.3-1.3.7 1.2c.1.2.4.2.6.1l.9-.5c.2-.1.2-.4.1-.6l-.4-.7z"/>
    <path d="M16.5 17c-1.4 0-2.5 1.1-2.5 2.5s1.1 2.5 2.5 2.5 2.5-1.1 2.5-2.5-1.1-2.5-2.5-2.5z"/>
  </svg>
);

export default LoginPage;