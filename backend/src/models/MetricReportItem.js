const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// One verified KMI sub-metric included in a compiled metric report.
const MetricReportItem = sequelize.define('MetricReportItem', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  metricReportId: { type: DataTypes.INTEGER, allowNull: false },
  kmiSubmissionId: { type: DataTypes.INTEGER, allowNull: false },
  subMetricNumber: { type: DataTypes.STRING, allowNull: false },
  isVerified: { type: DataTypes.BOOLEAN, defaultValue: true },
  subMetricScore: { type: DataTypes.FLOAT, defaultValue: 0 },
  notes: { type: DataTypes.TEXT, allowNull: true }
}, {
  timestamps: true,
  tableName: 'metric_report_items',
  indexes: [{ fields: ['metricReportId'] }, { fields: ['kmiSubmissionId'] }]
});

module.exports = MetricReportItem;
