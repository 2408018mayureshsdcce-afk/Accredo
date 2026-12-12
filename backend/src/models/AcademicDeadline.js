const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AcademicDeadline = sequelize.define('AcademicDeadline', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  academicYearId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  dueDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'Pending' // 'Pending', 'In Progress', 'Completed'
  }
}, {
  timestamps: true,
  tableName: 'academic_deadlines'
});

module.exports = AcademicDeadline;
