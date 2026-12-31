const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ResponsibilityAssignment = sequelize.define('ResponsibilityAssignment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  academicYearId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  facultyId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  criterionId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  keyIndicatorId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  metricId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  responsibilityType: {
    type: DataTypes.STRING,
    allowNull: false, // 'Activity Report' or 'Key Metric Indicator'
    defaultValue: 'Activity Report'
  },
  activityTitle: {
    type: DataTypes.STRING,
    allowNull: true
  },
  instructions: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  assignedDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  submissionDeadline: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Assigned' // 'Assigned', 'In Progress', 'Completed', 'Overdue'
  },
  completionRemarks: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  timestamps: true,
  tableName: 'responsibility_assignments',
  indexes: [
    { fields: ['facultyId'] },
    { fields: ['academicYearId'] },
    { fields: ['departmentId'] },
    { fields: ['criterionId'] },
    { fields: ['status'] }
  ]
});

module.exports = ResponsibilityAssignment;
