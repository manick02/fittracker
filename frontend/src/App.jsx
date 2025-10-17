import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './components/LoginPage';
import UserProfile from './components/UserProfile';
import './App.css';

/**
 * Main App Component
 * Handles authentication flow and conditional rendering
 */
function App() {
  return (
    <AuthProvider>
      <div className="app">
        <AppContent />
      </div>
    </AuthProvider>
  );
}

/**
 * App Content Component
 * Renders different components based on authentication state
 */
function AppContent() {
  const { isAuthenticated, isLoading, user } = useAuth();

  // Show loading screen while checking authentication
  if (isLoading) {
    return <LoadingScreen />;
  }

  // Show login page if not authenticated
  if (!isAuthenticated || !user) {
    return <LoginPage />;
  }

  // Show main app interface for authenticated users
  return <MainApp />;
}

/**
 * Loading Screen Component
 */
function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-container">
        <div className="app-logo">
          <FitTrackerIcon />
        </div>
        <h1>FitTracker</h1>
        <div className="loading-spinner"></div>
        <p>Loading your fitness journey...</p>
      </div>
    </div>
  );
}

/**
 * Main App Interface for Authenticated Users
 */
function MainApp() {
  const { user } = useAuth();

  return (
    <div className="main-app">
      {/* Header */}
      <header className="app-header">
        <div className="header-content">
          <div className="logo-section">
            <FitTrackerIcon />
            <h1 className="app-title">FitTracker</h1>
          </div>
          <div className="user-section">
            <span className="welcome-text">Welcome, {user?.name}!</span>
            <img 
              src={user?.avatar_url} 
              alt="User avatar" 
              className="user-avatar"
              onError={(e) => {
                e.target.style.display = 'none';
                e.target.nextSibling.style.display = 'flex';
              }}
            />
            <div className="user-avatar-fallback">
              {user?.name?.charAt(0)?.toUpperCase()}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        <div className="content-container">
          {/* For now, show the UserProfile component */}
          {/* In future phases, this will include navigation and other features */}
          <UserProfile />
          
          {/* Placeholder for future features */}
          <div className="coming-soon">
            <h2>Coming Soon</h2>
            <div className="feature-cards">
              <div className="feature-card">
                <div className="feature-icon">🏆</div>
                <h3>Challenges</h3>
                <p>Create and join fitness challenges</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">📊</div>
                <h3>Dashboard</h3>
                <p>Track your progress and statistics</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">👥</div>
                <h3>Social</h3>
                <p>Connect with friends and compete</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * FitTracker App Icon Component
 */
function FitTrackerIcon() {
  return (
    <svg 
      width="32" 
      height="32" 
      viewBox="0 0 24 24" 
      className="fittracker-icon"
      fill="currentColor"
    >
      <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.5L8.9 7c-.1-.2-.4-.2-.6-.1l-2.9 1.7c-.4.2-.5.7-.3 1.1.2.4.7.5 1.1.3L8.5 8.9l.7 1.2-.1.1c-.1 0-.2.1-.2.2L8 12.5c-.1.5.3 1 .8 1.1.5.1 1-.3 1.1-.8l.8-2.3c.1-.3 0-.7-.3-.9l-.6-1.1zm-3.2 8.7l2.9-1.7c.4-.2.5-.7.3-1.1s-.7-.5-1.1-.3L6.4 15c-.4.2-.5.7-.3 1.1.2.4.7.5 1.1.3L9.5 15l.7 1.2zm11.9-9.5c-.2-.4-.7-.5-1.1-.3l-2.9 1.7c-.4.2-.5.7-.3 1.1.2.4.7.5 1.1.3l2.3-1.3.7 1.2c.1.2.4.2.6.1l.9-.5c.2-.1.2-.4.1-.6l-.4-.7z"/>
      <path d="M16.5 17c-1.4 0-2.5 1.1-2.5 2.5s1.1 2.5 2.5 2.5 2.5-1.1 2.5-2.5-1.1-2.5-2.5-2.5z"/>
    </svg>
  );
}

export default App;
