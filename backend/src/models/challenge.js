'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * Challenge entity model
 * Represents group fitness goals with specific targets and timeframes
 */
class Challenge {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.creatorId = data.creator_id || data.creatorId;
    this.title = data.title;
    this.description = data.description;
    this.goalType = data.goal_type || data.goalType;
    this.goalValue = data.goal_value || data.goalValue;
    this.goalUnit = data.goal_unit || data.goalUnit;
    this.activityTypes = data.activity_types || data.activityTypes;
    this.startDate = data.start_date || data.startDate;
    this.endDate = data.end_date || data.endDate;
    this.status = data.status || 'draft';
    this.winnerAnnounced = data.winner_announced || data.winnerAnnounced || false;
    this.createdAt = data.created_at || data.createdAt;
    this.updatedAt = data.updated_at || data.updatedAt;
  }

  /**
   * Valid challenge goal types
   */
  static get VALID_GOAL_TYPES() {
    return ['distance', 'activity_count', 'time'];
  }

  /**
   * Valid challenge statuses and their transitions
   */
  static get VALID_STATUSES() {
    return ['draft', 'active', 'completed', 'cancelled'];
  }

  /**
   * Valid status transitions
   */
  static get STATUS_TRANSITIONS() {
    return {
      draft: ['active', 'cancelled'],
      active: ['completed', 'cancelled'],
      completed: [], // Terminal state
      cancelled: [], // Terminal state
    };
  }

  /**
   * Valid goal units for each goal type
   */
  static get VALID_UNITS() {
    return {
      distance: ['miles', 'kilometers'],
      time: ['minutes', 'hours'],
      activity_count: ['activities'],
    };
  }

  /**
   * Validate challenge data before saving
   * @returns {Object} { isValid: boolean, errors: string[] }
   */
  validate() {
    const errors = [];

    if (!this.creatorId) {
      errors.push('Creator ID is required');
    }

    if (!this.title || this.title.trim().length === 0) {
      errors.push('Title is required and cannot be empty');
    }

    if (!this.goalType) {
      errors.push('Goal type is required');
    } else if (!Challenge.VALID_GOAL_TYPES.includes(this.goalType)) {
      errors.push(`Goal type must be one of: ${Challenge.VALID_GOAL_TYPES.join(', ')}`);
    }

    if (!this.goalValue || this.goalValue <= 0) {
      errors.push('Goal value must be positive');
    }

    if (!this.goalUnit) {
      errors.push('Goal unit is required');
    } else if (this.goalType && Challenge.VALID_UNITS[this.goalType] && 
               !Challenge.VALID_UNITS[this.goalType].includes(this.goalUnit)) {
      errors.push(`Goal unit for ${this.goalType} must be one of: ${Challenge.VALID_UNITS[this.goalType].join(', ')}`);
    }

    if (!this.activityTypes) {
      errors.push('Activity types are required');
    } else {
      try {
        const types = Array.isArray(this.activityTypes) 
          ? this.activityTypes 
          : JSON.parse(this.activityTypes);
        
        if (!Array.isArray(types) || types.length === 0) {
          errors.push('At least one activity type must be specified');
        }
      } catch (e) {
        errors.push('Activity types must be a valid JSON array');
      }
    }

    if (!this.startDate) {
      errors.push('Start date is required');
    }

    if (!this.endDate) {
      errors.push('End date is required');
    }

    if (this.startDate && this.endDate) {
      const start = new Date(this.startDate);
      const end = new Date(this.endDate);
      
      if (end <= start) {
        errors.push('End date must be after start date');
      }

      const durationDays = (end - start) / (1000 * 60 * 60 * 24);
      if (durationDays > 365) {
        errors.push('Challenge duration cannot exceed 1 year');
      }
    }

    if (!Challenge.VALID_STATUSES.includes(this.status)) {
      errors.push(`Status must be one of: ${Challenge.VALID_STATUSES.join(', ')}`);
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
    const allowedTransitions = Challenge.STATUS_TRANSITIONS[this.status] || [];
    return allowedTransitions.includes(newStatus);
  }

  /**
   * Get activity types as array
   * @returns {string[]}
   */
  getActivityTypesArray() {
    if (Array.isArray(this.activityTypes)) {
      return this.activityTypes;
    }
    try {
      return JSON.parse(this.activityTypes);
    } catch (e) {
      return [];
    }
  }

  /**
   * Check if challenge is currently active
   * @returns {boolean}
   */
  isActive() {
    const now = new Date();
    const start = new Date(this.startDate);
    const end = new Date(this.endDate);
    
    return this.status === 'active' && now >= start && now <= end;
  }

  /**
   * Check if challenge has started
   * @returns {boolean}
   */
  hasStarted() {
    const now = new Date();
    const start = new Date(this.startDate);
    return now >= start;
  }

  /**
   * Check if challenge has ended
   * @returns {boolean}
   */
  hasEnded() {
    const now = new Date();
    const end = new Date(this.endDate);
    return now > end;
  }

  /**
   * Get challenge duration in days
   * @returns {number}
   */
  getDurationInDays() {
    const start = new Date(this.startDate);
    const end = new Date(this.endDate);
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }

  /**
   * Get days remaining in challenge
   * @returns {number} Days remaining (negative if ended)
   */
  getDaysRemaining() {
    const now = new Date();
    const end = new Date(this.endDate);
    return Math.ceil((end - now) / (1000 * 60 * 60 * 24));
  }

  /**
   * Get percentage of time elapsed
   * @returns {number} Percentage (0-100)
   */
  getTimeElapsedPercentage() {
    const now = new Date();
    const start = new Date(this.startDate);
    const end = new Date(this.endDate);
    
    if (now <= start) return 0;
    if (now >= end) return 100;
    
    const total = end - start;
    const elapsed = now - start;
    return Math.round((elapsed / total) * 100);
  }

  /**
   * Auto-update status based on current time
   */
  updateStatusBasedOnTime() {
    if (this.status === 'draft' && this.hasStarted()) {
      this.status = 'active';
    } else if (this.status === 'active' && this.hasEnded()) {
      this.status = 'completed';
    }
  }

  /**
   * Convert to database format
   * @returns {Object} Database-ready object
   */
  toDatabase() {
    const activityTypesString = Array.isArray(this.activityTypes) 
      ? JSON.stringify(this.activityTypes)
      : this.activityTypes;

    return {
      id: this.id,
      creator_id: this.creatorId,
      title: this.title,
      description: this.description,
      goal_type: this.goalType,
      goal_value: this.goalValue,
      goal_unit: this.goalUnit,
      activity_types: activityTypesString,
      start_date: this.startDate,
      end_date: this.endDate,
      status: this.status,
      winner_announced: this.winnerAnnounced,
    };
  }

  /**
   * Convert to API response format
   * @returns {Object} API-ready object
   */
  toAPI() {
    return {
      id: this.id,
      creatorId: this.creatorId,
      title: this.title,
      description: this.description,
      goalType: this.goalType,
      goalValue: this.goalValue,
      goalUnit: this.goalUnit,
      activityTypes: this.getActivityTypesArray(),
      startDate: this.startDate,
      endDate: this.endDate,
      status: this.status,
      winnerAnnounced: this.winnerAnnounced,
      isActive: this.isActive(),
      hasStarted: this.hasStarted(),
      hasEnded: this.hasEnded(),
      durationInDays: this.getDurationInDays(),
      daysRemaining: this.getDaysRemaining(),
      timeElapsedPercentage: this.getTimeElapsedPercentage(),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  /**
   * Create from database row
   * @param {Object} row Database row object
   * @returns {Challenge}
   */
  static fromDatabase(row) {
    return new Challenge({
      id: row.id,
      creator_id: row.creator_id,
      title: row.title,
      description: row.description,
      goal_type: row.goal_type,
      goal_value: row.goal_value,
      goal_unit: row.goal_unit,
      activity_types: row.activity_types,
      start_date: row.start_date,
      end_date: row.end_date,
      status: row.status,
      winner_announced: Boolean(row.winner_announced),
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  }

  /**
   * Create a sample challenge for testing
   * @param {string} creatorId
   * @returns {Challenge}
   */
  static createSample(creatorId) {
    const now = new Date();
    const startDate = new Date(now.getTime() + 24 * 60 * 60 * 1000); // Tomorrow
    const endDate = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    return new Challenge({
      creatorId,
      title: 'November Running Challenge',
      description: 'Run 100 miles in November. Let\'s encourage each other to stay active!',
      goalType: 'distance',
      goalValue: 100,
      goalUnit: 'miles',
      activityTypes: ['run'],
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
  }
}

module.exports = Challenge;