const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Append-only log of every verify / correction decision on a KMI submission.
const SubInchargeVerification = sequelize.define('SubInchargeVerification', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  kmiSubmissionId: { type: DataTypes.INTEGER, allowNull: false },
  subMetricNumber: { type: DataTypes.STRING, allowNull: false },
  status: { type: DataTypes.STRING, allowNull: false }, // 'Verified' | 'Needs Correction'
  remarks: { type: DataTypes.TEXT, allowNull: true },
  verifiedById: { type: DataTypes.INTEGER, allowNull: false },
  verifiedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  timestamps: true,
  tableName: 'subincharge_verifications',
  indexes: [{ fields: ['kmiSubmissionId'] }, { fields: ['status'] }]
});

module.exports = SubInchargeVerification;
