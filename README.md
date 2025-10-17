# 🏃‍♂️ FitTracker

A modern fitness challenge tracking application that helps you compete with friends, sync activities from Strava, and achieve your fitness goals together.

## 📸 Screenshots

> **🚧 Screenshots Coming Soon!** 
> 
> To see the FitTracker application in action:
> 1. Follow the [setup guide](./tutorial.md) to run the application
> 2. Open http://localhost:5173 to view the beautiful landing page
> 3. See [screenshot instructions](./docs/screenshots/README.md) to add images to this repository

### What You'll See:

🎨 **Landing Page** - Beautiful onboarding experience with:
- Modern gradient design and FitTracker branding
- Features overview (Strava sync, challenges, progress tracking)
- Google OAuth2 sign-in integration
- Responsive mobile-friendly layout

👤 **User Profile** - Complete profile management with:
- User information editing capabilities
- Strava account connection status
- Account settings and logout options
- Real-time status updates

🔐 **Authentication Flow** - Seamless sign-in experience:
- Google OAuth2 integration
- Secure JWT token management
- Automatic profile creation
- Smooth redirect handling

## ✨ Features

- 🔐 **Google OAuth2 Authentication** - Secure sign-in with Google accounts
- 🚴‍♂️ **Strava Integration** - Automatic activity sync from Strava
- 👤 **User Profile Management** - Edit profile information and manage connections
- 📱 **Responsive Design** - Works seamlessly on desktop and mobile
- 🎯 **Challenge System** - Create and join fitness challenges *(Coming Soon)*
- 📊 **Progress Tracking** - Monitor your fitness journey *(Coming Soon)*
- 👥 **Social Features** - Compete with friends *(Coming Soon)*

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- npm
- Google account (for OAuth2 setup)
- Strava account (for activity sync)

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd fittracker
   ```

2. **Install dependencies**
   ```bash
   # Install backend dependencies
   cd backend && npm install
   
   # Install frontend dependencies  
   cd ../frontend && npm install
   ```

3. **Configure environment variables**
   ```bash
   # Copy example files
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```
   
   Edit the files with your Google and Strava API credentials.

4. **Start the application**
   ```bash
   # Start backend (in one terminal)
   cd backend && npm start
   
   # Start frontend (in another terminal)
   cd frontend && npm run dev
   ```

5. **Open your browser**
   
   Navigate to http://localhost:5173

## 📖 Detailed Setup Guide

For complete setup instructions including Google OAuth2 and Strava API configuration, see our [comprehensive tutorial](./tutorial.md).

## 🏗️ Architecture

### Backend (Node.js/Express)
- **Authentication**: Google OAuth2 + JWT tokens
- **Database**: SQLite (development) / PostgreSQL (production)
- **API**: RESTful endpoints for users, auth, and activities
- **Integration**: Strava API for activity synchronization

### Frontend (React/Vite)
- **Framework**: React 18+ with modern hooks
- **Styling**: CSS3 with responsive design
- **State Management**: React Context for authentication
- **Build Tool**: Vite for fast development

### Key Components
```
├── backend/
│   ├── src/
│   │   ├── routes/          # API endpoints
│   │   ├── services/        # Business logic
│   │   ├── models/          # Database models
│   │   ├── middleware/      # Auth & security
│   │   └── config/          # OAuth configurations
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── context/         # State management
│   │   └── assets/          # Static files
│   └── package.json
└── tutorial.md             # Setup guide
```

## 🔧 Development

### Backend Development
```bash
cd backend
npm run dev     # Start with nodemon for auto-reload
npm test        # Run backend tests
npm run lint    # Check code style
```

### Frontend Development
```bash
cd frontend
npm run dev     # Start Vite dev server
npm run build   # Build for production
npm run preview # Preview production build
```

## 🌟 Current Status

### ✅ Phase 1-3 Complete
- [x] Project setup and architecture
- [x] Database schema and models
- [x] Google OAuth2 authentication
- [x] Strava API integration
- [x] User profile management
- [x] Responsive frontend UI

### 🚧 Coming Next (Phase 4+)
- [ ] Challenge creation and management
- [ ] Activity dashboard and analytics
- [ ] Social features and leaderboards
- [ ] Push notifications
- [ ] Mobile app (React Native)

## 🛠️ API Endpoints

### Authentication
- `GET /api/auth/google` - Initiate Google OAuth
- `POST /api/auth/google/verify` - Verify Google token
- `GET /api/auth/strava` - Connect Strava account
- `DELETE /api/auth/strava/disconnect` - Disconnect Strava
- `POST /api/auth/logout` - Sign out user

### User Management
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `DELETE /api/users/account` - Delete user account
- `GET /api/users/stats` - Get user statistics

## 🔒 Security

- JWT token-based authentication
- CORS protection
- Rate limiting
- Input validation and sanitization
- Secure OAuth2 implementation
- Environment-based configuration

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Google Identity Services](https://developers.google.com/identity) for authentication
- [Strava API](https://developers.strava.com/) for activity data
- [React](https://react.dev/) and [Vite](https://vitejs.dev/) for the frontend
- [Express.js](https://expressjs.com/) for the backend

## 📞 Support

If you encounter any issues or have questions:

1. Check the [tutorial guide](./tutorial.md) for setup help
2. Review the troubleshooting section
3. Open an issue in this repository

---

**Happy tracking! 🏃‍♂️🚴‍♀️🏊‍♂️**