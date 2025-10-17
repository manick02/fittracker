import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './StravaConnect.css';

/**
 * Strava Connection Component
 * Handles linking and unlinking Strava accounts
 */
const StravaConnect = () => {
  const { 
    user, 
    stravaConnected, 
    connectStrava, 
    disconnectStrava,
    isLoading 
  } = useAuth();

  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  /**
   * Handle Strava connection
   */
  const handleConnect = async () => {
    try {
      setIsConnecting(true);
      setError('');
      setSuccess('');

      // This will redirect to Strava OAuth
      connectStrava();
    } catch (error) {
      console.error('Strava connection error:', error);
      setError(error.message || 'Failed to connect to Strava');
      setIsConnecting(false);
    }
  };

  /**
   * Handle Strava disconnection
   */
  const handleDisconnect = async () => {
    if (!window.confirm(
      'Are you sure you want to disconnect your Strava account? ' +
      'This will stop syncing your activities and remove your Strava data from challenges.'
    )) {
      return;
    }

    try {
      setIsDisconnecting(true);
      setError('');
      setSuccess('');

      const result = await disconnectStrava();

      if (result.success) {
        setSuccess('Strava account disconnected successfully!');
        // Clear success message after 3 seconds
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result.error || 'Failed to disconnect Strava account');
      }
    } catch (error) {
      console.error('Strava disconnection error:', error);
      setError('Network error occurred while disconnecting');
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="strava-connect">
      <div className="strava-header">
        <div className="strava-logo">
          <StravaIcon />
        </div>
        <div className="strava-info">
          <h3>Strava Integration</h3>
          <p>
            Connect your Strava account to automatically sync your activities 
            and participate in fitness challenges with real-time data.
          </p>
        </div>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="status-message error">
          <span className="status-icon">⚠️</span>
          {error}
        </div>
      )}

      {success && (
        <div className="status-message success">
          <span className="status-icon">✅</span>
          {success}
        </div>
      )}

      {/* Connection Status */}
      <div className="strava-status">
        <div className="status-indicator">
          <div className={`status-dot ${stravaConnected ? 'connected' : 'disconnected'}`}></div>
          <span className="status-text">
            {stravaConnected ? 'Connected' : 'Not Connected'}
          </span>
        </div>

        {stravaConnected && user?.strava_athlete_id && (
          <div className="strava-details">
            <p>
              <strong>Athlete ID:</strong> {user.strava_athlete_id}
            </p>
            <p className="sync-note">
              Your activities will be automatically synced from Strava.
            </p>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="strava-actions">
        {!stravaConnected ? (
          <button
            onClick={handleConnect}
            disabled={isLoading || isConnecting}
            className="connect-button"
          >
            {isConnecting ? (
              <>
                <div className="loading-spinner small"></div>
                Connecting...
              </>
            ) : (
              <>
                <StravaIcon />
                Connect with Strava
              </>
            )}
          </button>
        ) : (
          <button
            onClick={handleDisconnect}
            disabled={isLoading || isDisconnecting}
            className="disconnect-button"
          >
            {isDisconnecting ? (
              <>
                <div className="loading-spinner small"></div>
                Disconnecting...
              </>
            ) : (
              <>
                <DisconnectIcon />
                Disconnect Strava
              </>
            )}
          </button>
        )}
      </div>

      {/* Benefits Section */}
      {!stravaConnected && (
        <div className="strava-benefits">
          <h4>Benefits of connecting Strava:</h4>
          <ul>
            <li>
              <CheckIcon />
              Automatic activity sync - no manual entry required
            </li>
            <li>
              <CheckIcon />
              Real-time progress tracking in challenges
            </li>
            <li>
              <CheckIcon />
              Accurate distance, time, and pace data
            </li>
            <li>
              <CheckIcon />
              Seamless integration with your existing workout routine
            </li>
          </ul>
        </div>
      )}

      {/* Sync Information */}
      {stravaConnected && (
        <div className="sync-info">
          <h4>Sync Information:</h4>
          <div className="sync-details">
            <div className="sync-item">
              <InfoIcon />
              <div>
                <strong>Activity Types:</strong> Running, Cycling, Swimming, Walking, and more
              </div>
            </div>
            <div className="sync-item">
              <InfoIcon />
              <div>
                <strong>Sync Frequency:</strong> Activities are synced automatically when you complete them
              </div>
            </div>
            <div className="sync-item">
              <InfoIcon />
              <div>
                <strong>Privacy:</strong> We only access activity data needed for challenges
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Icon Components
 */
const StravaIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" className="strava-icon">
    <path
      fill="#FC4C02"
      d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066M7.91 13.828L12.964 3.29l5.053 10.538H7.91"
    />
  </svg>
);

const DisconnectIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z"/>
  </svg>
);

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="check-icon">
    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
  </svg>
);

const InfoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="info-icon">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
  </svg>
);

export default StravaConnect;