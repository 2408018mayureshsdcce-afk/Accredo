const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Audit trail for KMI submissions and metric reports. (Activities keep their own
// ActivityReview trail, which the Faculty and HOD screens already display.)
const IqacReviewHistory = sequelize.define('IqacReviewHistory', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  entityType: { type: DataTypes.STRING, allowNull: false }, // 'KmiSubmission' | 'MetricReport'
  entityId: { type: DataTypes.INTEGER, allowNull: false },
  performedById: { type: DataTypes.INTEGER, allowNull: false },
  previousStatus: { type: DataTypes.STRING, allowNull: true },
  newStatus: { type: DataTypes.STRING, allowNull: false },
  action: { type: DataTypes.STRING, allowNull: false },
  remarks: { type: DataTypes.TEXT, allowNull: true },
  timestamp: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  timestamps: true,
  tableName: 'iqac_review_history',
  indexes: [{ fields: ['entityType', 'entityId'] }]
});

module.exports = IqacReviewHistory;
