const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Central Institutional Repository: the NAAC evidence index used for SSR / AQAR.
 *  - 'Activity Report' rows are written when the IQAC Coordinator approves an activity.
 *  - 'Metric Report' rows are written when the Coordinator finalizes a metric report.
 * `sourceId` is the Activity id or MetricReport id.
 */
const RepositoryEntry = sequelize.define('RepositoryEntry', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  academicYear: { type: DataTypes.STRING, allowNull: false },
  criterionId: { type: DataTypes.INTEGER, allowNull: false },
  keyIndicatorId: { type: DataTypes.INTEGER, allowNull: false },
  metricId: { type: DataTypes.INTEGER, allowNull: false },
  entryType: { type: DataTypes.STRING, allowNull: false }, // 'Activity Report' | 'Metric Report'
  title: { type: DataTypes.STRING, allowNull: false },
  sourceId: { type: DataTypes.INTEGER, allowNull: false },
  departmentId: { type: DataTypes.INTEGER, allowNull: true },
  storedById: { type: DataTypes.INTEGER, allowNull: false },
  storedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  metadata: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const raw = this.getDataValue('metadata');
      if (!raw) return {};
      try { return JSON.parse(raw); } catch (_) { return {}; }
    },
    set(val) {
      this.setDataValue('metadata', typeof val === 'string' ? val : JSON.stringify(val ?? {}));
    }
  },
  archived: { type: DataTypes.BOOLEAN, defaultValue: false }
}, {
  timestamps: true,
  tableName: 'repository_entries',
  indexes: [
    { fields: ['criterionId'] },
    { fields: ['keyIndicatorId'] },
    { fields: ['metricId'] },
    { fields: ['entryType', 'sourceId'] },
    { fields: ['academicYear'] }
  ]
});

module.exports = RepositoryEntry;
