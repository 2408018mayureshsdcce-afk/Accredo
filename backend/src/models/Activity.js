const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * One NAAC-relevant activity conducted by a faculty member.
 * The columns are grouped by the four sections of the "Create New Activity" form:
 * Basic Details, Coordinator Details, Activity Details and Student Details.
 */
const Activity = sequelize.define('Activity', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  activityCode: { type: DataTypes.STRING, allowNull: true, unique: true }, // e.g. ACT-2026-0007

  // ── Ownership & NAAC mapping ──
  academicYearId: { type: DataTypes.INTEGER, allowNull: false },
  departmentId: { type: DataTypes.INTEGER, allowNull: false },
  facultyId: { type: DataTypes.INTEGER, allowNull: false },
  assignmentId: { type: DataTypes.INTEGER, allowNull: true }, // linked NAAC responsibility, if any
  criterionId: { type: DataTypes.INTEGER, allowNull: true },
  keyIndicatorId: { type: DataTypes.INTEGER, allowNull: true },
  metricId: { type: DataTypes.INTEGER, allowNull: true },

  // ── 1. Basic Details ──
  title: { type: DataTypes.STRING, allowNull: false },
  activityType: { type: DataTypes.STRING, allowNull: true },
  mode: { type: DataTypes.STRING, allowNull: true },
  venue: { type: DataTypes.STRING, allowNull: true },
  startDate: { type: DataTypes.DATEONLY, allowNull: true },
  endDate: { type: DataTypes.DATEONLY, allowNull: true },

  // ── 2. Coordinator Details ──
  coordinatorName: { type: DataTypes.STRING, allowNull: true },
  coordinatorDesignation: { type: DataTypes.STRING, allowNull: true },
  coordinatorEmail: { type: DataTypes.STRING, allowNull: true },
  coordinatorPhone: { type: DataTypes.STRING, allowNull: true },
  coCoordinators: { type: DataTypes.TEXT, allowNull: true },
  resourcePerson: { type: DataTypes.STRING, allowNull: true },
  resourcePersonOrg: { type: DataTypes.STRING, allowNull: true },
  collaboratingAgency: { type: DataTypes.STRING, allowNull: true },

  // ── 3. Activity Details ──
  objectives: { type: DataTypes.TEXT, allowNull: true },
  description: { type: DataTypes.TEXT, allowNull: true },
  outcomes: { type: DataTypes.TEXT, allowNull: true },
  durationHours: { type: DataTypes.FLOAT, allowNull: true },
  fundingSource: { type: DataTypes.STRING, allowNull: true },
  budgetAmount: { type: DataTypes.FLOAT, allowNull: true },

  // ── 4. Student Details ──
  programme: { type: DataTypes.STRING, allowNull: true },
  classYear: { type: DataTypes.STRING, allowNull: true },
  totalParticipants: { type: DataTypes.INTEGER, allowNull: true },
  maleParticipants: { type: DataTypes.INTEGER, allowNull: true },
  femaleParticipants: { type: DataTypes.INTEGER, allowNull: true },
  externalParticipants: { type: DataTypes.INTEGER, allowNull: true },
  studentCoordinators: { type: DataTypes.TEXT, allowNull: true },
  feedbackCollected: { type: DataTypes.BOOLEAN, defaultValue: false },

  // ── Workflow ──
  stage: { type: DataTypes.STRING, allowNull: false, defaultValue: 'faculty' }, // see STAGES
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Draft' }, // see ACTIVITY_STATUSES
  returnedFromStage: { type: DataTypes.STRING, allowNull: true }, // who sent it back last
  returnRemarks: { type: DataTypes.TEXT, allowNull: true },
  submittedAt: { type: DataTypes.DATE, allowNull: true }, // when it reached the current reviewer
  publishedAt: { type: DataTypes.DATE, allowNull: true }
}, {
  timestamps: true,
  tableName: 'activities',
  indexes: [
    { fields: ['facultyId'] },
    { fields: ['departmentId', 'stage'] },
    { fields: ['academicYearId'] }
  ]
});

module.exports = Activity;
