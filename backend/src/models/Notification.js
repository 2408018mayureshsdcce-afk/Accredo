const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  type: { type: DataTypes.STRING, allowNull: false }, // see NOTIFICATION_TYPES
  title: { type: DataTypes.STRING, allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: true },
  activityId: { type: DataTypes.INTEGER, allowNull: true },
  senderId: { type: DataTypes.INTEGER, allowNull: true },
  // For non-activity events: 'KmiSubmission' | 'MetricReport'. Used to deep-link from the bell.
  entityType: { type: DataTypes.STRING, allowNull: true },
  entityId: { type: DataTypes.INTEGER, allowNull: true },
  isRead: { type: DataTypes.BOOLEAN, defaultValue: false }
}, {
  timestamps: true,
  updatedAt: false,
  tableName: 'notifications',
  indexes: [{ fields: ['userId', 'isRead'] }]
});

module.exports = Notification;
