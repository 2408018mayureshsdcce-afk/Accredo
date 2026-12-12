const {
  RepositoryEntry, AcademicYear, ActivityDocument, NaacMetric
} = require('../models');

/** True when an activity carries the complete Criterion → Key Indicator → Metric mapping. */
const isFullyMapped = (a) => Boolean(a.criterionId && a.keyIndicatorId && a.metricId);

/**
 * Index an IQAC-approved activity in the Central Repository (idempotent: one row per activity).
 * Called when the IQAC Coordinator approves, i.e. when the activity leaves IQAC for the Principal.
 */
const storeActivity = async (activity, user, { transaction, remarks } = {}) => {
  if (!isFullyMapped(activity)) {
    const e = new Error('NAAC mapping (Criterion, Key Indicator and Metric) is required before an activity can be approved.');
    e.status = 400;
    throw e;
  }
  const year = await AcademicYear.findByPk(activity.academicYearId, { transaction });
  const documentCount = await ActivityDocument.count({ where: { activityId: activity.id }, transaction });
  const values = {
    academicYear: year ? year.yearName : '',
    criterionId: activity.criterionId,
    keyIndicatorId: activity.keyIndicatorId,
    metricId: activity.metricId,
    entryType: 'Activity Report',
    title: activity.title,
    sourceId: activity.id,
    departmentId: activity.departmentId,
    storedById: user.id,
    storedAt: new Date(),
    metadata: {
      activityCode: activity.activityCode,
      activityType: activity.activityType,
      participantCount: activity.totalParticipants,
      startDate: activity.startDate,
      endDate: activity.endDate,
      documentCount,
      remarks: remarks || null
    }
  };
  const existing = await RepositoryEntry.findOne({ where: { entryType: 'Activity Report', sourceId: activity.id }, transaction });
  if (existing) return existing.update(values, { transaction });
  return RepositoryEntry.create(values, { transaction });
};

const removeActivity = (activityId, transaction) =>
  RepositoryEntry.destroy({ where: { entryType: 'Activity Report', sourceId: activityId }, transaction });

/** Index a finalized metric report (idempotent). */
const storeMetricReport = async (report, user, { transaction, remarks } = {}) => {
  const metric = report.metric || (await NaacMetric.findByPk(report.metricId, { transaction }));
  const values = {
    academicYear: report.academicYear,
    criterionId: report.criterionId,
    keyIndicatorId: metric.keyIndicatorId,
    metricId: report.metricId,
    entryType: 'Metric Report',
    title: report.title,
    sourceId: report.id,
    departmentId: null, // institution-wide
    storedById: user.id,
    storedAt: new Date(),
    metadata: {
      version: report.version,
      subIncharge: report.subInchargeId,
      metricNumber: metric.metricNumber,
      metricType: metric.metricType,
      weightage: metric.weightage,
      finalizedAt: new Date().toISOString(),
      remarks: remarks || null
    }
  };
  const existing = await RepositoryEntry.findOne({ where: { entryType: 'Metric Report', sourceId: report.id }, transaction });
  if (existing) return existing.update(values, { transaction });
  return RepositoryEntry.create(values, { transaction });
};

module.exports = { isFullyMapped, storeActivity, removeActivity, storeMetricReport };
