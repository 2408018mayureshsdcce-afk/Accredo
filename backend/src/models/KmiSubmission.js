const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { KMI_STATUSES } = require('../config/constants');

/**
 * One piece of KMI data (a main metric or a sub-metric such as 3.2.1(a)) submitted by the
 * faculty KMI in-charge to the IQAC Sub-Incharge. Evidence files live in `kmi_evidence`.
 */
const KmiSubmission = sequelize.define('KmiSubmission', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  academicYear: { type: DataTypes.STRING, allowNull: false },
  departmentId: { type: DataTypes.INTEGER, allowNull: false },
  facultyInchargeId: { type: DataTypes.INTEGER, allowNull: false },
  assignmentId: { type: DataTypes.INTEGER, allowNull: true }, // the admin-assigned KMI responsibility
  metricId: { type: DataTypes.INTEGER, allowNull: false },
  subMetricNumber: { type: DataTypes.STRING, allowNull: false },
  submissionTitle: { type: DataTypes.STRING, allowNull: false },
  quantitativeValue: { type: DataTypes.FLOAT, allowNull: true },
  qualitativeNarrative: { type: DataTypes.TEXT, allowNull: true },
  evidenceSummary: { type: DataTypes.TEXT, allowNull: true },
  facultyRemarks: { type: DataTypes.TEXT, allowNull: true },
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: KMI_STATUSES.RECEIVED },
  verificationRemarks: { type: DataTypes.TEXT, allowNull: true },
  verifiedById: { type: DataTypes.INTEGER, allowNull: true },
  verifiedAt: { type: DataTypes.DATE, allowNull: true },
  submittedAt: { type: DataTypes.DATE, allowNull: true }
}, {
  timestamps: true,
  tableName: 'kmi_submissions',
  indexes: [
    { fields: ['status'] },
    { fields: ['metricId'] },
    { fields: ['departmentId'] },
    { fields: ['facultyInchargeId'] }
  ]
});

module.exports = KmiSubmission;
