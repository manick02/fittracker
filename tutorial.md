# FitTracker Setup Tutorial

This tutorial will guide you through setting up and running the FitTracker application, including Google OAuth2 and Strava API integration.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Project Setup](#project-setup)
3. [Google OAuth2 Setup](#google-oauth2-setup)
4. [Strava API Setup](#strava-api-setup)
5. [Environment Configuration](#environment-configuration)
6. [Running the Application](#running-the-application)
7. [Testing the Authentication Flow](#testing-the-authentication-flow)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (version 18 or higher) - [Download here](https://nodejs.org/)
- **npm** (comes with Node.js)
- **Git** - [Download here](https://git-scm.com/)
- A **Google account** for OAuth2 setup
- A **Strava account** for API integration

## Project Setup

### 1. Clone or Navigate to the Project

```bash
cd /path/to/your/fittracker
```

### 2. Install Dependencies

Install backend dependencies:
```bash
cd backend
npm install
```

Install frontend dependencies:
```bash
cd ../frontend
npm install
```

### 3. Verify Project Structure

Your project should look like this:
```
fittracker/
├── backend/
│   ├── src/
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── package.json
│   └── .env.example
└── README.md
```

## Google OAuth2 Setup

### 1. Create a Google Cloud Project

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Click "Select a project" → "New Project"
3. Enter project name: `fittracker-app`
4. Click "Create"

### 2. Enable Google Identity Services API

1. In the Google Cloud Console, go to "APIs & Services" → "Library"
2. Search for "Google Identity Services API"
3. Click on it and press "Enable"

### 3. Configure OAuth Consent Screen

1. Go to "APIs & Services" → "OAuth consent screen"
2. Choose "External" user type (unless you have a workspace)
3. Fill in the required fields:
   - **App name**: `FitTracker`
   - **User support email**: Your email
   - **Developer contact information**: Your email
4. Click "Save and Continue"
5. Skip "Scopes" for now (click "Save and Continue")
6. Skip "Test users" for now (click "Save and Continue")

### 4. Create OAuth2 Credentials

1. Go to "APIs & Services" → "Credentials"
2. Click "Create Credentials" → "OAuth 2.0 Client IDs"
3. Choose "Web application"
4. Set the name: `FitTracker Web Client`
5. Add Authorized JavaScript origins:
   ```
   http://localhost:5173
   http://localhost:3000
   ```
6. Add Authorized redirect URIs:
   ```
   http://localhost:3000/api/auth/google/callback
   ```
7. Click "Create"
8. **Copy the Client ID** - you'll need this for the frontend configuration

## Strava API Setup

### 1. Create a Strava API Application

1. Go to [Strava API Settings](https://www.strava.com/settings/api)
2. Click "Create App"
3. Fill in the form:
   - **Application Name**: `FitTracker`
   - **Category**: `Training`
   - **Club**: Leave blank
   - **Website**: `http://localhost:5173`
   - **Application Description**: `Fitness challenge tracking application`
   - **Authorization Callback Domain**: `localhost:3000`
4. Click "Create"

### 2. Get Your Strava Credentials

After creating the app, you'll see:
- **Client ID** - Copy this for frontend configuration
- **Client Secret** - Copy this for backend configuration

## Environment Configuration

### 1. Backend Environment Setup

1. Copy the example environment file:
   ```bash
   cd backend
   cp .env.example .env
   ```

2. Edit the `.env` file:
   ```bash
   # Server Configuration
   PORT=3000
   NODE_ENV=development
   
   # Database Configuration
   DB_TYPE=sqlite
   DB_PATH=./database.sqlite
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_EXPIRES_IN=7d
   
   # Google OAuth2 (Backend)
   GOOGLE_CLIENT_ID=your-google-client-id-here
   GOOGLE_CLIENT_SECRET=your-google-client-secret-here
   
   # Strava API (Backend)
   STRAVA_CLIENT_ID=your-strava-client-id-here
   STRAVA_CLIENT_SECRET=your-strava-client-secret-here
   
   # CORS Configuration
   CORS_ORIGIN=http://localhost:5173
   ```

3. Replace the placeholder values:
   - `JWT_SECRET`: Generate a secure random string (at least 32 characters)
   - `GOOGLE_CLIENT_ID`: From Google Cloud Console
   - `GOOGLE_CLIENT_SECRET`: From Google Cloud Console (found in credentials)
   - `STRAVA_CLIENT_ID`: From Strava API settings
   - `STRAVA_CLIENT_SECRET`: From Strava API settings

### 2. Frontend Environment Setup

1. Copy the example environment file:
   ```bash
   cd ../frontend
   cp .env.example .env.local
   ```

2. Edit the `.env.local` file:
   ```bash
   # API Configuration
   VITE_API_URL=http://localhost:3000/api
   
   # Google OAuth2 (Frontend)
   VITE_GOOGLE_CLIENT_ID=your-google-client-id-here
   
   # Strava API (Frontend)
   VITE_STRAVA_CLIENT_ID=your-strava-client-id-here
   ```

3. Replace the placeholder values:
   - `VITE_GOOGLE_CLIENT_ID`: Same Client ID from Google Cloud Console
   - `VITE_STRAVA_CLIENT_ID`: Same Client ID from Strava API settings

## Running the Application

### 1. Start the Backend Server

```bash
cd backend
npm start
```

You should see:
```
Connected to sqlite database successfully
Database initialized successfully
FitTracker API server running on port 3000
Health check: http://localhost:3000/health
```

### 2. Start the Frontend Server

In a new terminal:
```bash
cd frontend
npm run dev
```

You should see:
```
VITE v7.1.10  ready in 164 ms
➜  Local:   http://localhost:5173/
```

### 3. Verify Both Servers Are Running

Test the backend:
```bash
curl http://localhost:3000/health
```

Should return:
```json
{"status":"OK","timestamp":"2025-10-17T10:00:27.889Z","uptime":"1 minutes","environment":"development","version":"1.0.0"}
```

## Testing the Authentication Flow

### 1. Access the Application

Open your browser and navigate to: http://localhost:5173/

You should see the FitTracker login page with:
- App branding and logo
- Features overview
- "Sign in with Google" button

### 2. Test Google Authentication

1. Click the "Sign in with Google" button
2. You'll be redirected to Google's OAuth consent screen
3. Sign in with your Google account
4. Grant permissions to FitTracker
5. You should be redirected back and logged in

### 3. Test Strava Integration

After logging in with Google:
1. Go to your profile section
2. Look for the "Connected Services" section
3. Click "Connect with Strava"
4. You'll be redirected to Strava's authorization page
5. Grant permissions to FitTracker
6. You should be redirected back with Strava connected

## Troubleshooting

### Common Issues and Solutions

#### 1. "Google OAuth2 not configured" Error

**Problem**: Backend returns this error when accessing `/api/auth/google`

**Solution**: 
- Verify your `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set in `backend/.env`
- Restart the backend server after changing environment variables

#### 2. "Failed to load Google Sign-In" Error

**Problem**: Frontend can't load Google's JavaScript library

**Solutions**:
- Check your `VITE_GOOGLE_CLIENT_ID` in `frontend/.env.local`
- Ensure you've added the correct JavaScript origins in Google Cloud Console
- Check browser console for specific errors

#### 3. CORS Errors

**Problem**: Browser blocks requests between frontend and backend

**Solution**:
- Verify `CORS_ORIGIN=http://localhost:5173` in `backend/.env`
- Make sure both servers are running on the correct ports

#### 4. Database Errors

**Problem**: Backend fails to start with database errors

**Solutions**:
- Delete the database file and restart: `rm backend/database.sqlite`
- Check file permissions in the backend directory

#### 5. Strava Connection Issues

**Problem**: Strava OAuth fails or returns errors

**Solutions**:
- Verify the Authorization Callback Domain in Strava API settings is `localhost:3000`
- Check that `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET` match your Strava app

### Environment Variable Checklist

Ensure all these environment variables are set correctly:

**Backend (.env):**
- ✅ `GOOGLE_CLIENT_ID`
- ✅ `GOOGLE_CLIENT_SECRET`
- ✅ `STRAVA_CLIENT_ID`
- ✅ `STRAVA_CLIENT_SECRET`
- ✅ `JWT_SECRET`

**Frontend (.env.local):**
- ✅ `VITE_GOOGLE_CLIENT_ID`
- ✅ `VITE_STRAVA_CLIENT_ID`
- ✅ `VITE_API_URL`

### Getting Help

If you encounter issues:

1. Check the browser console for error messages
2. Check the backend server logs in your terminal
3. Verify all environment variables are set correctly
4. Ensure both Google and Strava API applications are configured properly
5. Try restarting both servers after making configuration changes

### Development URLs

- **Frontend**: http://localhost:5173/
- **Backend API**: http://localhost:3000/api
- **Health Check**: http://localhost:3000/health

## Next Steps

Once your authentication is working:

1. **Production Setup**: Configure PostgreSQL and deploy to a cloud service
2. **SSL/HTTPS**: Set up SSL certificates for production
3. **Domain Configuration**: Update OAuth redirect URLs for your production domain
4. **Additional Features**: Implement challenge creation, activity tracking, and social features

## Security Notes

- Never commit your `.env` files to version control
- Use strong, unique JWT secrets in production
- Regularly rotate your API keys and secrets
- Enable additional security features in Google Cloud Console for production apps

---

**Congratulations!** 🎉 Your FitTracker application should now be running with full Google and Strava authentication!