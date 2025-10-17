# Quickstart Guide: Fitness Challenge Tracker

**Purpose**: Development setup and implementation guidance for fitness challenge tracker
**Generated**: 2025-10-17

## Prerequisites

- Node.js 18+ (for native test runner compatibility)
- Git for version control
- Google Developer Account (for OAuth2 setup)
- Strava Developer Account (for API access)

## Project Setup

### 1. Initialize Project Structure

```bash
# Create project directories per constitution minimal dependency approach
mkdir -p fittracker/{frontend,backend,shared}
cd fittracker

# Initialize package.json with minimal dependencies
npm init -y
```

### 2. Environment Configuration

Create `.env` files for development:

```bash
# Backend .env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
STRAVA_CLIENT_ID=your_strava_client_id  
STRAVA_CLIENT_SECRET=your_strava_client_secret
JWT_SECRET=your_jwt_secret
DATABASE_URL=sqlite:./dev.db
NODE_ENV=development
PORT=3000

# Frontend .env
VITE_API_URL=http://localhost:3000/api/v1
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

### 3. React/Vite Frontend Setup

**Initialize React Application**:
```bash
# Create React app with Vite
cd fittracker
npm create vite@latest frontend -- --template react
cd frontend
npm install
```

**Essential Dependencies**:
```bash
# Core React dependencies (already included with Vite template)
# react, react-dom, vite

# Authentication and API
npm install @google-cloud/local-auth google-auth-library

# Development and testing
npm install --save-dev @testing-library/react @testing-library/jest-dom @testing-library/user-event
npm install --save-dev vitest jsdom
npm install --save-dev playwright
```

**Backend** (Node.js with minimal HTTP server):
```bash
cd backend
npm install express cors helmet compression dotenv
npm install jsonwebtoken bcrypt sqlite3 pg
npm install --save-dev vitest playwright
```

## Development Workflow

### 1. Database Setup

**Development (SQLite)**:
```bash
# Auto-creates SQLite file on first run
# Tables created via SQL migration scripts (no ORM per constitution)
cd backend
mkdir migrations
```

**SQL Schema** (based on data-model.md):
```sql
-- See implementation tasks for complete schema
-- Focus on User, Activity, Challenge, Participation, Notification tables
-- Indexes for performance per data model specification
```

### 2. Backend Development

**Directory Structure**:
```
backend/
├── src/
│   ├── routes/           # API endpoint handlers  
│   ├── middleware/       # Auth, validation, error handling
│   ├── services/         # Business logic (auth, strava, challenges)
│   ├── db/              # Database queries (direct SQL)
│   └── utils/           # Helpers, constants
├── migrations/          # SQL schema files
├── tests/              # API tests using Node.js native runner
└── package.json
```

**Key Implementation Points**:
- Direct SQL queries (no ORM per constitution)
- JWT for session management
- Middleware for authentication
- Strava webhook handling for real-time sync
- Challenge progress calculation service

### 3. React Frontend Development

**Directory Structure**:
```
frontend/
├── src/
│   ├── components/      # Reusable React components
│   ├── pages/          # Page-level React components
│   ├── hooks/          # Custom React hooks
│   ├── services/       # API client, auth handling
│   ├── contexts/       # React contexts (auth, theme)
│   ├── utils/          # Helpers, constants
│   └── styles/         # CSS modules or styled-components
├── public/             # Static assets
├── tests/              # Component and E2E tests
├── vite.config.js      # Vite configuration
└── package.json
```

**Vite Configuration** (vite.config.js):
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          auth: ['google-auth-library']
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js']
  }
})
```

**Progressive Enhancement with React**:
1. Build React components with proper semantic HTML structure
2. Implement server-side rendering (SSR) or static generation for SEO
3. Layer progressive enhancement through React's hydration process
4. Ensure graceful degradation for JavaScript-disabled scenarios

### 4. Testing Strategy

**Frontend Tests** (Vitest + React Testing Library):
```bash
# Component and unit tests
cd frontend
npm run test

# Watch mode for TDD
npm run test:watch

# Coverage reporting
npm run test:coverage
```

**Backend Tests** (Vitest):
```bash
# Backend API tests
cd backend
npm test

# Test structure follows TDD per constitution
# Red-Green-Refactor cycle for all features
```

**Integration Tests** (Playwright):
```bash
# End-to-end user journey tests
cd frontend  
npx playwright test

# Cover all user stories from specification
# Test React application functionality across browsers
```

**Test Configuration** (package.json scripts):
```json
{
  "scripts": {
    "test": "vitest",
    "test:watch": "vitest --watch",
    "test:coverage": "vitest --coverage",
    "test:e2e": "playwright test"
  }
}
```

## API Integration Guide

### Google OAuth2 Setup

1. Create Google Cloud Console project
2. Enable Google+ API
3. Configure OAuth2 consent screen
4. Create OAuth2 credentials
5. Add authorized domains

**React Implementation Pattern**:
```javascript
// Frontend: Google Sign-In React component with useAuth hook
// Context provider for authentication state management
// Backend: Verify token and create/login user
// Store minimal user data per data model

// Example React Auth Hook
const useAuth = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const signIn = useCallback(async (credential) => {
    // Google OAuth2 integration
  }, []);
  
  return { user, loading, signIn };
};
```

### Strava API Setup

1. Create Strava API application
2. Configure webhook endpoints for real-time sync
3. Implement OAuth2 flow for athlete authorization
4. Handle activity data import and sync

**Implementation Pattern**:
```javascript
// OAuth2 flow: redirect → authorize → exchange code → store tokens
// Webhook: receive activity updates → sync to local database
// Rate limiting: respect Strava API limits (200 requests/15min)
```

## Performance Optimization

### Bundle Size Management
- Monitor with Vite's built-in bundle analysis
- Leverage Vite's tree shaking and code splitting
- Lazy load React components with React.lazy()
- Optimize React bundle with proper chunk splitting
- Target: <100KB initial bundle per constitution

```javascript
// Example React lazy loading
const ChallengeDetails = React.lazy(() => import('./pages/ChallengeDetails'));

// Wrap with Suspense
<Suspense fallback={<Loading />}>
  <ChallengeDetails />
</Suspense>
```

### API Response Times  
- Database indexing per data model
- Response caching for leaderboards
- Batch operations for activity sync
- Target: <100ms response time per constitution

### Progressive Enhancement
- Core functionality works without JavaScript
- JavaScript enhances UX (real-time updates, animations)
- Fallback for all critical user paths

## Deployment Considerations

### Production Environment
- PostgreSQL database (migration from SQLite)
- HTTPS required for OAuth2
- Environment variable management
- Performance monitoring setup

### Performance Monitoring
- Lighthouse CI for frontend metrics
- API response time monitoring  
- Real user monitoring for constitution compliance

## Next Steps

1. **Implementation**: Use `/speckit.tasks` to generate detailed task breakdown
2. **Development**: Follow TDD approach per constitution
3. **Testing**: Implement comprehensive test coverage for all user stories
4. **Deployment**: Set up staging environment with production database

This quickstart guide provides the foundation for building the fitness challenge tracker while maintaining strict adherence to the FitTracker Constitution's minimal dependency and performance-first principles.