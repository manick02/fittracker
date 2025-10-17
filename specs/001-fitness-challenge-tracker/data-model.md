# Data Model: Fitness Challenge Tracker

**Generated**: 2025-10-17  
**Purpose**: Define data structure and relationships for fitness challenge system

## Core Entities

### User
**Purpose**: Represents platform users with authentication and profile information

**Fields**:
- `id`: UUID, primary key
- `google_id`: String, unique identifier from Google OAuth2
- `email`: String, user's email from Google account
- `name`: String, display name from Google profile
- `avatar_url`: String, profile picture URL from Google
- `strava_connected`: Boolean, whether Strava is linked
- `strava_athlete_id`: String, nullable, Strava athlete ID
- `strava_access_token`: String, nullable, encrypted Strava API token
- `strava_refresh_token`: String, nullable, encrypted refresh token
- `created_at`: Timestamp
- `updated_at`: Timestamp

**Validation Rules**:
- Email must be valid format and unique
- Google ID must be unique across platform
- Strava tokens must be encrypted at rest
- Name cannot be empty

**Relationships**:
- One-to-many with Activity (activities imported from Strava)
- Many-to-many with Challenge (via Participation entity)
- One-to-many with Notification

### Activity
**Purpose**: Individual fitness activities imported from Strava

**Fields**:
- `id`: UUID, primary key
- `user_id`: UUID, foreign key to User
- `strava_activity_id`: String, unique identifier from Strava
- `name`: String, activity name/title
- `activity_type`: String, type of activity (run, ride, swim, etc.)
- `distance`: Decimal, distance in meters
- `duration`: Integer, duration in seconds
- `start_date`: Timestamp, when activity started
- `average_speed`: Decimal, nullable, average speed in m/s
- `elevation_gain`: Decimal, nullable, total elevation gain in meters
- `calories`: Integer, nullable, estimated calories burned
- `synced_at`: Timestamp, when imported from Strava
- `created_at`: Timestamp

**Validation Rules**:
- Distance must be non-negative
- Duration must be positive
- Start date cannot be in the future
- Activity type must be from predefined list
- Strava activity ID must be unique per user

**Relationships**:
- Many-to-one with User
- One-to-many with ChallengeProgress (tracking toward challenges)

**Indexes**:
- user_id, start_date (for dashboard queries)
- user_id, activity_type (for filtering)
- strava_activity_id (for duplicate prevention)

### Challenge
**Purpose**: Group fitness goals with specific targets and timeframes

**Fields**:
- `id`: UUID, primary key
- `creator_id`: UUID, foreign key to User
- `title`: String, challenge name
- `description`: Text, detailed challenge description
- `goal_type`: String, type of goal (distance, activity_count, time)
- `goal_value`: Decimal, target value (e.g., 100 for 100 miles)
- `goal_unit`: String, unit of measurement (miles, km, minutes, activities)
- `activity_types`: JSON Array, allowed activity types for challenge
- `start_date`: Timestamp, challenge start time
- `end_date`: Timestamp, challenge end time
- `status`: String, current status (draft, active, completed, cancelled)
- `winner_announced`: Boolean, whether results have been announced
- `created_at`: Timestamp
- `updated_at`: Timestamp

**Validation Rules**:
- Goal value must be positive
- End date must be after start date
- Duration cannot exceed 1 year per specification
- Activity types must be from valid list
- Status transitions follow defined state machine

**State Transitions**:
- draft → active (when start_date reached)
- active → completed (when end_date reached)
- any → cancelled (by creator)

**Relationships**:
- Many-to-one with User (creator)
- Many-to-many with User (via Participation)
- One-to-many with Participation
- One-to-many with Notification

**Indexes**:
- creator_id, status (for user's challenges)
- status, end_date (for processing completions)

### Participation  
**Purpose**: Links users to challenges and tracks individual progress

**Fields**:
- `id`: UUID, primary key
- `user_id`: UUID, foreign key to User
- `challenge_id`: UUID, foreign key to Challenge
- `joined_at`: Timestamp, when user accepted invitation
- `status`: String, participation status (invited, joined, completed, withdrawn)
- `current_progress`: Decimal, current progress toward goal
- `last_activity_date`: Timestamp, nullable, most recent contributing activity
- `goal_achieved`: Boolean, whether user met the challenge goal
- `final_progress`: Decimal, nullable, progress when challenge ended

**Validation Rules**:
- User can only participate once per challenge
- Progress cannot be negative
- Status transitions follow defined rules

**Relationships**:
- Many-to-one with User
- Many-to-one with Challenge

**Indexes**:
- user_id, status (for user's active challenges)
- challenge_id, goal_achieved (for leaderboards)
- challenge_id, current_progress (for rankings)

### Notification
**Purpose**: Messages sent to users about challenge events

**Fields**:
- `id`: UUID, primary key
- `user_id`: UUID, foreign key to User
- `type`: String, notification type (invitation, milestone, result, reminder)
- `title`: String, notification headline
- `message`: Text, detailed notification content
- `challenge_id`: UUID, nullable, related challenge
- `read`: Boolean, whether user has seen notification
- `sent_at`: Timestamp
- `read_at`: Timestamp, nullable

**Validation Rules**:
- Type must be from predefined list
- Title and message cannot be empty
- Challenge ID must exist if provided

**Relationships**:
- Many-to-one with User
- Many-to-one with Challenge (optional)

## Data Relationships Summary

```
User (1) ← → (M) Activity
User (1) ← → (M) Challenge [creator]
User (M) ← → (M) Challenge [via Participation]
User (1) ← → (M) Notification
User (1) ← → (M) Participation

Challenge (1) ← → (M) Participation
Challenge (1) ← → (M) Notification

Activity (1) ← → (M) ChallengeProgress [derived from activities]
```

## Performance Considerations

**Critical Queries**:
1. Dashboard: User's recent activities (indexed by user_id, start_date)
2. Leaderboards: Challenge progress rankings (indexed by challenge_id, current_progress)
3. Sync Detection: New activities from Strava (indexed by strava_activity_id)

**Scaling Strategy**:
- Partition activities by date for large datasets
- Cache leaderboard calculations for active challenges
- Batch process Strava syncs to avoid API rate limits

This data model supports all functional requirements while maintaining performance under the 1000+ concurrent user target.