const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { METRIC_REPORT_STATUSES } = require('../config/constants');

// JSON stored in TEXT columns, always read back as a parsed value.
const jsonColumn = (name, fallback) => ({
  type: DataTypes.TEXT,
  allowNull: true,
  get() {
    const raw = this.getDataValue(name);
    if (!raw) return fallback();
    try { return JSON.parse(raw); } catch (_) { return fallback(); }
  },
  set(val) {
    this.setDataValue(name, typeof val === 'string' ? val : JSON.stringify(val ?? fallback()));
  }
});

/**
 * Main-metric dossier compiled by the IQAC Sub-Incharge from verified KMI sub-metrics and
 * evaluated by the IQAC Coordinator. `version` goes v1 → v2 on every resubmission.
 */
const MetricReport = sequelize.define('MetricReport', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  academicYear: { type: DataTypes.STRING, allowNull: false },
  criterionId: { type: DataTypes.INTEGER, allowNull: false },
  metricId: { type: DataTypes.INTEGER, allowNull: false }, // the main metric, e.g. 3.2.1
  subInchargeId: { type: DataTypes.INTEGER, allowNull: false },
  coordinatorId: { type: DataTypes.INTEGER, allowNull: true },
  title: { type: DataTypes.STRING, allowNull: false },
  observations: { type: DataTypes.TEXT, allowNull: true },
  summaryData: jsonColumn('summaryData', () => ({})),
  evidenceChecklist: jsonColumn('evidenceChecklist', () => []),
  completenessChecklist: jsonColumn('completenessChecklist', () => ({})),
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: METRIC_REPORT_STATUSES.COMPILED },
  version: { type: DataTypes.INTEGER, defaultValue: 1 },
  submittedToCoordinatorAt: { type: DataTypes.DATE, allowNull: true },
  evaluatedAt: { type: DataTypes.DATE, allowNull: true },
  coordinatorSuggestions: { type: DataTypes.TEXT, allowNull: true },
  finalizedAt: { type: DataTypes.DATE, allowNull: true }
}, {
  timestamps: true,
  tableName: 'metric_reports',
  indexes: [{ fields: ['status'] }, { fields: ['metricId'] }, { fields: ['subInchargeId'] }]
});

module.exports = MetricReport;
