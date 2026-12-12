const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Append-only approval history. One row per workflow action
 * (Submitted / Resubmitted / Forwarded / Returned / Approved).
 */
const ActivityReview = sequelize.define('ActivityReview', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  activityId: { type: DataTypes.INTEGER, allowNull: false },
  actorId: { type: DataTypes.INTEGER, allowNull: true },
  actorRole: { type: DataTypes.STRING, allowNull: true },
  action: { type: DataTypes.STRING, allowNull: false },
  fromStage: { type: DataTypes.STRING, allowNull: true },
  toStage: { type: DataTypes.STRING, allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: true }
}, {
  timestamps: true,
  updatedAt: false,
  tableName: 'activity_reviews',
  indexes: [{ fields: ['activityId'] }, { fields: ['actorId'] }]
});

module.exports = ActivityReview;
