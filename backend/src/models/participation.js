'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * Participation entity model
 * Links users to challenges and tracks individual progress
 */
class Participation {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.userId = data.user_id || data.userId;
    this.challengeId = data.challenge_id || data.challengeId;
    this.joinedAt = data.joined_at || data.joinedAt;
    this.status = data.status || 'joined';
    this.currentProgress = data.current_progress || data.currentProgress || 0;
    this.lastActivityDate = data.last_activity_date || data.lastActivityDate;
    this.goalAchieved = data.goal_achieved || data.goalAchieved || false;
    this.finalProgress = data.final_progress || data.finalProgress;
  }

  /**
   * Valid participation statuses
   */
  static get VALID_STATUSES() {
    return ['invited', 'joined', 'completed', 'withdrawn'];
  }

  /**
   * Valid status transitions
   */
  static get STATUS_TRANSITIONS() {
    return {
      invited: ['joined', 'withdrawn'],
      joined: ['completed', 'withdrawn'],
      completed: [], // Terminal state
      withdrawn: ['joined'], // Can rejoin if challenge still active
    };
  }

  /**
   * Validate participation data before saving
   * @returns {Object} { isValid: boolean, errors: string[] }
   */
  validate() {
    const errors = [];

    if (!this.userId) {
      errors.push('User ID is required');
    }

    if (!this.challengeId) {
      errors.push('Challenge ID is required');
    }

    if (!Participation.VALID_STATUSES.includes(this.status)) {
      errors.push(`Status must be one of: ${Participation.VALID_STATUSES.join(', ')}`);
    }

    if (typeof this.currentProgress !== 'number' || this.currentProgress < 0) {
      errors.push('Current progress must be a non-negative number');
    }

    if (this.finalProgress !== null && this.finalProgress !== undefined) {
      if (typeof this.finalProgress !== 'number' || this.finalProgress < 0) {
        errors.push('Final progress must be a non-negative number');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Check if status transition is valid
   * @param {string} newStatus New status to transition to
   * @returns {boolean}
   */
  canTransitionTo(newStatus) {
    const allowedTransitions = Participation.STATUS_TRANSITIONS[this.status] || [];
    return allowedTransitions.includes(newStatus);
  }

  /**
   * Update progress and check for goal achievement
   * @param {number} newProgress New progress value
   * @param {Object} challenge Challenge object with goal_value
   * @param {Date} activityDate Date of the contributing activity
   */
  updateProgress(newProgress, challenge, activityDate = null) {
    this.currentProgress = newProgress;
    
    if (activityDate) {
      const activityDateTime = new Date(activityDate);
      if (!this.lastActivityDate || activityDateTime > new Date(this.lastActivityDate)) {
        this.lastActivityDate = activityDate;
      }
    }

    // Check if goal is achieved
    if (challenge && newProgress >= challenge.goal_value) {
      this.goalAchieved = true;
      
      // Auto-complete if challenge has ended
      if (challenge.hasEnded && challenge.hasEnded()) {
        this.status = 'completed';
        this.finalProgress = this.currentProgress;
      }
    }
  }

  /**
   * Calculate progress percentage toward goal
   * @param {Object} challenge Challenge object with goal_value
   * @returns {number} Progress percentage (0-100+)
   */
  getProgressPercentage(challenge) {
    if (!challenge || !challenge.goal_value) {
      return 0;
    }
    return Math.round((this.currentProgress / challenge.goal_value) * 100);
  }

  /**
   * Get remaining progress needed to achieve goal
   * @param {Object} challenge Challenge object with goal_value
   * @returns {number} Remaining progress (0 if goal achieved)
   */
  getRemainingProgress(challenge) {
    if (!challenge || !challenge.goal_value) {
      return 0;
    }
    const remaining = challenge.goal_value - this.currentProgress;
    return remaining > 0 ? remaining : 0;
  }

  /**
   * Check if user is actively participating
   * @returns {boolean}
   */
  isActiveParticipant() {
    return this.status === 'joined';
  }

  /**
   * Check if user has completed the challenge
   * @returns {boolean}
   */
  isCompleted() {
    return this.status === 'completed';
  }

  /**
   * Check if user has withdrawn from the challenge
   * @returns {boolean}
   */
  isWithdrawn() {
    return this.status === 'withdrawn';
  }

  /**
   * Finalize participation when challenge ends
   * @param {Object} challenge Challenge object
   */
  finalizeForChallenge(challenge) {
    if (this.status === 'joined') {
      this.status = 'completed';
      this.finalProgress = this.currentProgress;
      
      // Determine if goal was achieved
      if (challenge && this.currentProgress >= challenge.goal_value) {
        this.goalAchieved = true;
      }
    }
  }

  /**
   * Calculate daily average progress
   * @param {Object} challenge Challenge object with start_date
   * @returns {number} Average progress per day
   */
  getDailyAverageProgress(challenge) {
    if (!challenge || !challenge.start_date || this.currentProgress === 0) {
      return 0;
    }

    const now = new Date();
    const startDate = new Date(challenge.start_date);
    const daysElapsed = Math.max(1, Math.ceil((now - startDate) / (1000 * 60 * 60 * 24)));
    
    return this.currentProgress / daysElapsed;
  }

  /**
   * Estimate completion date based on current progress rate
   * @param {Object} challenge Challenge object
   * @returns {Date|null} Estimated completion date or null if goal won't be met
   */
  getEstimatedCompletionDate(challenge) {
    if (!challenge || this.goalAchieved) {
      return null;
    }

    const dailyAverage = this.getDailyAverageProgress(challenge);
    if (dailyAverage === 0) {
      return null;
    }

    const remainingProgress = this.getRemainingProgress(challenge);
    const daysToComplete = Math.ceil(remainingProgress / dailyAverage);
    
    const completionDate = new Date();
    completionDate.setDate(completionDate.getDate() + daysToComplete);
    
    const challengeEndDate = new Date(challenge.end_date);
    return completionDate <= challengeEndDate ? completionDate : null;
  }

  /**
   * Convert to database format
   * @returns {Object} Database-ready object
   */
  toDatabase() {
    return {
      id: this.id,
      user_id: this.userId,
      challenge_id: this.challengeId,
      joined_at: this.joinedAt,
      status: this.status,
      current_progress: this.currentProgress,
      last_activity_date: this.lastActivityDate,
      goal_achieved: this.goalAchieved,
      final_progress: this.finalProgress,
    };
  }

  /**
   * Convert to API response format
   * @param {Object} challenge Optional challenge object for additional calculations
   * @returns {Object} API-ready object
   */
  toAPI(challenge = null) {
    const baseResponse = {
      id: this.id,
      userId: this.userId,
      challengeId: this.challengeId,
      joinedAt: this.joinedAt,
      status: this.status,
      currentProgress: this.currentProgress,
      lastActivityDate: this.lastActivityDate,
      goalAchieved: this.goalAchieved,
      finalProgress: this.finalProgress,
      isActiveParticipant: this.isActiveParticipant(),
      isCompleted: this.isCompleted(),
      isWithdrawn: this.isWithdrawn(),
    };

    if (challenge) {
      return {
        ...baseResponse,
        progressPercentage: this.getProgressPercentage(challenge),
        remainingProgress: this.getRemainingProgress(challenge),
        dailyAverageProgress: this.getDailyAverageProgress(challenge),
        estimatedCompletionDate: this.getEstimatedCompletionDate(challenge),
      };
    }

    return baseResponse;
  }

  /**
   * Create from database row
   * @param {Object} row Database row object
   * @returns {Participation}
   */
  static fromDatabase(row) {
    return new Participation({
      id: row.id,
      user_id: row.user_id,
      challenge_id: row.challenge_id,
      joined_at: row.joined_at,
      status: row.status,
      current_progress: row.current_progress,
      last_activity_date: row.last_activity_date,
      goal_achieved: Boolean(row.goal_achieved),
      final_progress: row.final_progress,
    });
  }

  /**
   * Create new participation for a user joining a challenge
   * @param {string} userId User ID
   * @param {string} challengeId Challenge ID
   * @returns {Participation}
   */
  static createForJoin(userId, challengeId) {
    return new Participation({
      userId,
      challengeId,
      joinedAt: new Date().toISOString(),
      status: 'joined',
      currentProgress: 0,
      goalAchieved: false,
    });
  }
}

module.exports = Participation;