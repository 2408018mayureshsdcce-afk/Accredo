const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const NaacKeyIndicator = sequelize.define('NaacKeyIndicator', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  criterionId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  indicatorNumber: {
    type: DataTypes.STRING,
    allowNull: false
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  weightage: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    validate: {
      min: 0
    }
  }
}, {
  timestamps: true,
  tableName: 'naac_key_indicators'
});

module.exports = NaacKeyIndicator;
