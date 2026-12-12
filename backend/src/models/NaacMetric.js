const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const NaacMetric = sequelize.define('NaacMetric', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  keyIndicatorId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  // Sub-metrics (e.g. 3.2.1(a)) point at their main metric (3.2.1). Main metrics have null here.
  parentMetricId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  metricNumber: {
    type: DataTypes.STRING,
    allowNull: false
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  metricType: {
    type: DataTypes.STRING,
    defaultValue: 'Qualitative (QlM)' // 'Qualitative (QlM)' or 'Quantitative (QnM)'
  },
  weightage: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    validate: {
      min: 0
    }
  },
  benchmark: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  timestamps: true,
  tableName: 'naac_metrics',
  indexes: [{ fields: ['parentMetricId'] }]
});

module.exports = NaacMetric;
