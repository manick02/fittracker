# Screenshots Directory

This directory contains screenshots of the FitTracker application for documentation and showcase purposes.

## How to Add Screenshots

### 1. Start the Application
Make sure both servers are running:
```bash
# Terminal 1: Start backend
cd backend && npm start

# Terminal 2: Start frontend  
cd frontend && npm run dev
```

### 2. Navigate to Frontend
Open your browser and go to: http://localhost:5173

### 3. Take Screenshots

#### Landing Page Screenshot
1. Open http://localhost:5173 in your browser
2. Take a full-page screenshot showing:
   - FitTracker logo and branding
   - Features overview section
   - "Sign in with Google" button
   - How it works section
3. Save as `landing-page.png` in this directory

#### User Profile Screenshot (after authentication setup)
1. Set up Google OAuth2 credentials (see tutorial.md)
2. Sign in with Google
3. Navigate to the profile page
4. Take a screenshot showing:
   - User profile information
   - Strava connection section
   - Account management options
5. Save as `user-profile.png` in this directory

#### Google Sign-In Flow
1. Take a screenshot of the Google OAuth2 consent screen
2. Save as `google-signin.png` in this directory

### 4. Optimize Images
- Use PNG format for UI screenshots
- Compress images to keep repository size reasonable
- Recommended max width: 1200px
- Use descriptive filenames

### 5. Update README
After adding screenshots, the README.md will automatically display them in the Screenshots section.

## Current Screenshots

- [x] `landing-page.png` - Main landing/login page ✅
- [ ] `user-profile.png` - User profile management
- [ ] `google-signin.png` - Authentication flow

## Tips for Good Screenshots

1. **Clean Browser**: Use incognito mode or clean browser with no extensions visible
2. **Consistent Size**: Try to keep screenshots at similar resolutions
3. **Full Features**: Show the app with realistic data when possible
4. **Mobile Views**: Consider adding mobile responsive screenshots
5. **Dark/Light Mode**: If you implement themes, show both

## Tools for Screenshots

### macOS
- **Built-in**: Cmd + Shift + 4 (select area) or Cmd + Shift + 3 (full screen)
- **Screenshot App**: Applications > Utilities > Screenshot

### Windows  
- **Built-in**: Windows + Shift + S (Snipping Tool)
- **Print Screen**: Full screen capture

### Browser Extensions
- **Full Page Screenshot**: For capturing long pages
- **Awesome Screenshot**: Advanced screenshot tools
- **Lightshot**: Quick screenshot sharing

### Online Tools
- **Browserframe**: Add browser frames to screenshots
- **Screely**: Generate mockups from screenshots