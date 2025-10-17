import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import StravaConnect from './StravaConnect';
import './UserProfile.css';

/**
 * User Profile Component
 * Displays and manages user profile information, settings, and Strava connection
 */
const UserProfile = () => {
  const { 
    user, 
    stravaConnected, 
    updateProfile, 
    logout,
    isLoading 
  } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || ''
  });
  const [saveStatus, setSaveStatus] = useState({ type: '', message: '' });
  const [isSaving, setIsSaving] = useState(false);

  /**
   * Handle form input changes
   */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  /**
   * Save profile changes
   */
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      setSaveStatus({ type: 'error', message: 'Name is required' });
      return;
    }

    setIsSaving(true);
    setSaveStatus({ type: '', message: '' });

    try {
      const result = await updateProfile({
        name: formData.name.trim()
      });

      if (result.success) {
        setSaveStatus({ type: 'success', message: 'Profile updated successfully!' });
        setIsEditing(false);
        // Clear success message after 3 seconds
        setTimeout(() => setSaveStatus({ type: '', message: '' }), 3000);
      } else {
        setSaveStatus({ type: 'error', message: result.error || 'Failed to update profile' });
      }
    } catch (error) {
      setSaveStatus({ type: 'error', message: 'Network error occurred' });
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Cancel editing and reset form
   */
  const handleCancelEdit = () => {
    setFormData({
      name: user?.name || '',
      email: user?.email || ''
    });
    setIsEditing(false);
    setSaveStatus({ type: '', message: '' });
  };

  /**
   * Handle logout
   */
  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to sign out?')) {
      await logout();
    }
  };

  if (isLoading) {
    return (
      <div className="profile-loading">
        <div className="loading-spinner"></div>
        <p>Loading profile...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="profile-error">
        <p>Unable to load user profile.</p>
      </div>
    );
  }

  return (
    <div className="user-profile">
      <div className="profile-container">
        {/* Profile Header */}
        <div className="profile-header">
          <div className="profile-avatar">
            {user.avatar_url ? (
              <img 
                src={user.avatar_url} 
                alt={`${user.name}'s avatar`}
                className="avatar-image"
              />
            ) : (
              <div className="avatar-placeholder">
                {user.name?.charAt(0)?.toUpperCase()}
              </div>
            )}
          </div>
          <div className="profile-title">
            <h1>Profile Settings</h1>
            <p>Manage your account information and connected services</p>
          </div>
        </div>

        {/* Status Messages */}
        {saveStatus.message && (
          <div className={`status-message ${saveStatus.type}`}>
            <span className="status-icon">
              {saveStatus.type === 'success' ? '✅' : '⚠️'}
            </span>
            {saveStatus.message}
          </div>
        )}

        {/* Profile Information */}
        <div className="profile-section">
          <div className="section-header">
            <h2>Personal Information</h2>
            {!isEditing && (
              <button 
                type="button" 
                onClick={() => setIsEditing(true)}
                className="edit-button"
              >
                <EditIcon />
                Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSaveProfile} className="profile-form">
            <div className="form-group">
              <label htmlFor="name">Full Name</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                disabled={!isEditing}
                className={isEditing ? 'editable' : 'readonly'}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                disabled={true}
                className="readonly"
                title="Email cannot be changed"
              />
              <small className="field-note">
                Email is linked to your Google account and cannot be changed
              </small>
            </div>

            {isEditing && (
              <div className="form-actions">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="save-button"
                >
                  {isSaving ? (
                    <>
                      <div className="loading-spinner small"></div>
                      Saving...
                    </>
                  ) : (
                    <>
                      <SaveIcon />
                      Save Changes
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                  className="cancel-button"
                >
                  Cancel
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Strava Connection */}
        <div className="profile-section">
          <div className="section-header">
            <h2>Connected Services</h2>
          </div>
          
          <div className="connected-services">
            <StravaConnect />
          </div>
        </div>

        {/* Account Management */}
        <div className="profile-section">
          <div className="section-header">
            <h2>Account Management</h2>
          </div>
          
          <div className="account-actions">
            <button 
              onClick={handleLogout}
              className="logout-button"
            >
              <LogoutIcon />
              Sign Out
            </button>
          </div>
        </div>

        {/* Account Info */}
        <div className="profile-section">
          <div className="section-header">
            <h2>Account Information</h2>
          </div>
          
          <div className="account-info">
            <div className="info-item">
              <span className="info-label">Member since:</span>
              <span className="info-value">
                {new Date(user.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">Google ID:</span>
              <span className="info-value">{user.google_id}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Strava Connected:</span>
              <span className={`info-value ${stravaConnected ? 'connected' : 'not-connected'}`}>
                {stravaConnected ? 'Yes' : 'No'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Icon Components
 */
const EditIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
  </svg>
);

const SaveIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/>
  </svg>
);

const LogoutIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/>
  </svg>
);

export default UserProfile;