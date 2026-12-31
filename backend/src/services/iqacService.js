const { Op } = require('sequelize');
const {
  sequelize, Activity, ActivityReview, ActivityLog, User, Department, NaacCriterion, NaacKeyIndicator, NaacMetric,
  MetricReport, KmiSubmission, ResponsibilityAssignment, IqacReviewHistory, RepositoryEntry
} = require('../models');
const { STAGES, ROLE_NAMES, METRIC_REPORT_STATUSES, NOTIFICATION_TYPES, KMI_STATUSES } = require('../config/constants');
const { LIST_INCLUDE, withDaysWaiting } = require('../controllers/activityController');
const workflow = require('./workflowService');
const repository = require('./repositoryService');
const subIncharge = require('./subInchargeService');
const { notify } = require('./notificationService');
const { httpError, paging, activeYearName } = require('./common');

const STAGE_OF_ROLE = {
  [ROLE_NAMES.IQAC_SUB]: STAGES.IQAC_SUB,
  [ROLE_NAMES.IQAC_COORDINATOR]: STAGES.IQAC_COORD
};
const IQAC_REACHED = [STAGES.IQAC_SUB, STAGES.IQAC_COORD, STAGES.PRINCIPAL, STAGES.PUBLISHED];

// ───────────── activities (both IQAC roles review the same Activity records, at their own stage) ─────────────
const listActivities = async (user, q) => {
  const myStage = STAGE_OF_ROLE[user.role?.name];
  const where = {};
  const scope = q.scope || 'queue';
  if (scope === 'queue') where.stage = myStage;
  else if (scope === 'reviewed') {
    const rows = await ActivityReview.findAll({ where: { actorId: user.id }, attributes: ['activityId'], raw: true });
    where.id = { [Op.in]: [...new Set(rows.map((r) => r.activityId))] };
  } else where.stage = { [Op.in]: IQAC_REACHED };

  if (q.departmentId) where.departmentId = q.departmentId;
  if (q.criterionId) where.criterionId = q.criterionId;
  if (q.status) where.status = q.status;
  if (q.search) {
    const like = `%${q.search}%`;
    where[Op.and] = [{ [Op.or]: [{ title: { [Op.iLike]: like } }, { activityCode: { [Op.iLike]: like } }, { activityType: { [Op.iLike]: like } }] }];
  }
  const { limit, page, offset } = paging(q, 10);
  const { count, rows } = await Activity.findAndCountAll({
    where, include: LIST_INCLUDE, order: [[scope === 'queue' ? 'submittedAt' : 'updatedAt', scope === 'queue' ? 'ASC' : 'DESC']],
    limit, offset, distinct: true
  });
  return { totalCount: count, totalPages: Math.ceil(count / limit), currentPage: page, activities: rows.map(withDaysWaiting) };
};

/** Complete or correct an activity's NAAC mapping while it is waiting at this reviewer's stage. */
const mapActivity = async (user, id, { criterionId, keyIndicatorId, metricId, mappingNotes }) => {
  const activity = await Activity.findByPk(id);
  if (!activity) throw httpError('Activity not found.', 404);
  if (!workflow.canReview(activity, user)) throw httpError('This activity is not waiting for your review.', 403);
  if (!criterionId || !keyIndicatorId || !metricId) throw httpError('Select a Criterion, Key Indicator and Metric.');

  const [crit, ki, metric] = await Promise.all([
    NaacCriterion.findByPk(criterionId), NaacKeyIndicator.findByPk(keyIndicatorId), NaacMetric.findByPk(metricId)
  ]);
  if (!crit || !ki || !metric) throw httpError('Invalid NAAC criterion, key indicator or metric.');
  if (ki.criterionId !== crit.id) throw httpError('The key indicator does not belong to the selected criterion.');
  if (metric.keyIndicatorId !== ki.id) throw httpError('The metric does not belong to the selected key indicator.');

  await sequelize.transaction(async (transaction) => {
    await activity.update({ criterionId: crit.id, keyIndicatorId: ki.id, metricId: metric.id }, { transaction });
    await ActivityReview.create({
      activityId: activity.id, actorId: user.id, actorRole: user.role?.name, action: 'NAAC Mapped',
      fromStage: activity.stage, toStage: activity.stage,
      remarks: `Mapped to Criterion ${crit.criterionNumber} -> KI ${ki.indicatorNumber} -> Metric ${metric.metricNumber}.${mappingNotes ? ` ${mappingNotes}` : ''}`
    }, { transaction });
    await ActivityLog.create({
      userId: user.id, action: 'Activity NAAC Mapped', module: 'Activity Workflow',
      details: `${user.fullName} mapped ${activity.activityCode || `#${activity.id}`} to Metric ${metric.metricNumber}.`
    }, { transaction });
  });
  return activity;
};

const getHierarchy = () =>
  NaacCriterion.findAll({
    order: [['criterionNumber', 'ASC'], [{ model: NaacKeyIndicator, as: 'keyIndicators' }, 'indicatorNumber', 'ASC']],
    attributes: ['id', 'criterionNumber', 'title'],
    include: [{
      model: NaacKeyIndicator, as: 'keyIndicators', attributes: ['id', 'criterionId', 'indicatorNumber', 'title'],
      include: [{ model: NaacMetric, as: 'metrics', attributes: ['id', 'keyIndicatorId', 'parentMetricId', 'metricNumber', 'name', 'metricType'] }]
    }]
  });

// ───────────── coordinator: metric reports ─────────────
const getMetricReports = (q) => subIncharge.getMetricReports({
  ...q,
  // Drafts the Sub-Incharge is still compiling are not the Coordinator's business yet.
  status: q.status || undefined
}).then((res) => ({ ...res, reports: res.reports.filter((r) => r.status !== METRIC_REPORT_STATUSES.COMPILED) }));

const startEvaluation = async (user, id) => {
  const report = await MetricReport.findByPk(id);
  if (!report) throw httpError('Metric report not found', 404);
  if (report.status === METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR) {
    const prev = report.status;
    report.status = METRIC_REPORT_STATUSES.UNDER_EVALUATION;
    report.coordinatorId = user.id;
    await report.save();
    await IqacReviewHistory.create({
      entityType: 'MetricReport', entityId: report.id, performedById: user.id, previousStatus: prev,
      newStatus: report.status, action: 'Evaluation Started', remarks: 'Coordinator opened the dossier for evaluation.'
    });
  }
  return subIncharge.getMetricReportById(id);
};

const CHECKLIST_KEYS = ['subMetricsVerified', 'evidenceAuthenticityChecked', 'quantitativeTotalsReconciled', 'qualitativeNarrativeBenchmarked'];

const evaluateMetricReport = async (user, id, { decision, suggestions, completenessChecklist }) => {
  const report = await MetricReport.findByPk(id, { include: [{ model: NaacMetric, as: 'metric' }] });
  if (!report) throw httpError('Metric report not found', 404);
  if (![METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, METRIC_REPORT_STATUSES.UNDER_EVALUATION].includes(report.status)) {
    throw httpError(`This report is ${report.status} and cannot be evaluated now.`, 409);
  }
  const prev = report.status;

  if (decision === 'Accept') {
    const missing = CHECKLIST_KEYS.filter((k) => !(completenessChecklist && completenessChecklist[k]));
    if (missing.length) throw httpError('Complete every item of the evaluation checklist before accepting this report.');

    await sequelize.transaction(async (transaction) => {
      report.status = METRIC_REPORT_STATUSES.FINALIZED;
      report.coordinatorId = user.id;
      report.evaluatedAt = new Date();
      report.finalizedAt = new Date();
      report.completenessChecklist = completenessChecklist;
      await report.save({ transaction });
      await repository.storeMetricReport(report, user, { transaction, remarks: suggestions });
      await IqacReviewHistory.create({
        entityType: 'MetricReport', entityId: report.id, performedById: user.id, previousStatus: prev, newStatus: report.status,
        action: 'Accepted & Finalized into Repository', remarks: suggestions || 'Metric report verified for completeness and finalized.'
      }, { transaction });

      // Close the admin-side KMI responsibilities that this report fully covers.
      const items = await sequelize.models.MetricReportItem.findAll({ where: { metricReportId: report.id }, include: [{ model: KmiSubmission, as: 'kmiSubmission' }], transaction });
      const assignmentIds = [...new Set(items.map((i) => i.kmiSubmission?.assignmentId).filter(Boolean))];
      for (const aid of assignmentIds) {
        const open = await KmiSubmission.count({ where: { assignmentId: aid, status: { [Op.ne]: KMI_STATUSES.COMPILED } }, transaction });
        if (open === 0) {
          await ResponsibilityAssignment.update(
            { status: 'Completed', completionRemarks: `KMI data verified and finalized in metric report "${report.title}".` },
            { where: { id: aid }, transaction }
          );
        }
      }
    });
    await notify([{ id: report.subInchargeId }], {
      type: NOTIFICATION_TYPES.METRIC_EVALUATION, title: 'Metric report accepted and finalized',
      message: `"${report.title}" was accepted and stored in the Central Repository.`,
      senderId: user.id, entityType: 'MetricReport', entityId: report.id
    });
  } else if (decision === 'Return') {
    if (!(suggestions && suggestions.trim())) throw httpError('Suggestions are required when returning a metric report to the Sub-Incharge.');
    report.status = METRIC_REPORT_STATUSES.RETURNED;
    report.coordinatorId = user.id;
    report.coordinatorSuggestions = suggestions.trim();
    report.evaluatedAt = new Date();
    await report.save();
    await IqacReviewHistory.create({
      entityType: 'MetricReport', entityId: report.id, performedById: user.id, previousStatus: prev, newStatus: report.status,
      action: 'Returned with Suggestions', remarks: suggestions.trim()
    });
    await notify([{ id: report.subInchargeId }], {
      type: NOTIFICATION_TYPES.METRIC_EVALUATION, title: 'Metric report returned with feedback',
      message: `"${report.title}" was returned for revision: ${suggestions.trim()}`,
      senderId: user.id, entityType: 'MetricReport', entityId: report.id
    });
  } else {
    throw httpError('Decision must be Accept or Return.');
  }
  return subIncharge.getMetricReportById(id);
};

// ───────────── repository ─────────────
const getRepositoryEntries = async (q) => {
  const where = {};
  ['criterionId', 'keyIndicatorId', 'metricId', 'entryType', 'departmentId', 'academicYear'].forEach((k) => { if (q[k]) where[k] = q[k]; });
  if (q.search) where.title = { [Op.iLike]: `%${q.search}%` };
  const { limit, page, offset } = paging(q, 15);
  const { count, rows } = await RepositoryEntry.findAndCountAll({
    where,
    include: [
      { model: NaacCriterion, as: 'criterion', attributes: ['id', 'criterionNumber', 'title'] },
      { model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['id', 'indicatorNumber', 'title'] },
      { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name', 'metricType', 'weightage'] },
      { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
      { model: User, as: 'storedByUser', attributes: ['id', 'fullName'] }
    ],
    order: [['storedAt', 'DESC']], limit, offset, distinct: true
  });
  return { total: count, page, totalPages: Math.ceil(count / limit), entries: rows };
};

// ───────────── coordinator dashboard ─────────────
const getCoordinatorDashboard = async () => {
  const stageCount = (stage) => Activity.count({ where: { stage } });
  const [atCoordinator, atSub, atPrincipal, published, pendingReports, finalizedReports, returnedReports, repoTotal, repoActivities,
    criteria, mainMetrics, entries, queue, awaiting, pendingKmis] = await Promise.all([
    stageCount(STAGES.IQAC_COORD), stageCount(STAGES.IQAC_SUB), stageCount(STAGES.PRINCIPAL), stageCount(STAGES.PUBLISHED),
    MetricReport.count({ where: { status: { [Op.in]: [METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, METRIC_REPORT_STATUSES.UNDER_EVALUATION] } } }),
    MetricReport.count({ where: { status: METRIC_REPORT_STATUSES.FINALIZED } }),
    MetricReport.count({ where: { status: METRIC_REPORT_STATUSES.RETURNED } }),
    RepositoryEntry.count(),
    RepositoryEntry.count({ where: { entryType: 'Activity Report' } }),
    NaacCriterion.findAll({ attributes: ['id', 'criterionNumber', 'title', 'weightage'], order: [['criterionNumber', 'ASC']] }),
    NaacMetric.findAll({ where: { parentMetricId: null }, attributes: ['id'], include: [{ model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['criterionId'] }] }),
    RepositoryEntry.findAll({ attributes: ['metricId', 'criterionId'], raw: true }),
    Activity.findAll({ where: { stage: STAGES.IQAC_COORD }, include: LIST_INCLUDE, order: [['submittedAt', 'ASC']], limit: 5 }),
    MetricReport.findAll({
      where: { status: { [Op.in]: [METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, METRIC_REPORT_STATUSES.UNDER_EVALUATION] } },
      limit: 5, order: [['updatedAt', 'DESC']],
      include: [{ model: NaacMetric, as: 'metric', attributes: ['metricNumber', 'name'] }, { model: User, as: 'subIncharge', attributes: ['fullName'] }]
    }),
    KmiSubmission.count({ where: { status: { [Op.in]: [KMI_STATUSES.RECEIVED, KMI_STATUSES.VERIFYING] } } })
  ]);

  // Readiness = share of main metrics that have at least one piece of approved evidence on file.
  const parentOf = {};
  (await NaacMetric.findAll({ attributes: ['id', 'parentMetricId'], raw: true })).forEach((m) => { parentOf[m.id] = m.parentMetricId || m.id; });
  const coveredMain = new Set(entries.map((e) => parentOf[e.metricId] || e.metricId));
  const criterionProgress = criteria.map((c) => {
    const ids = mainMetrics.filter((m) => m.keyIndicator?.criterionId === c.id).map((m) => m.id);
    const covered = ids.filter((id) => coveredMain.has(id)).length;
    return {
      criterionId: c.id, criterionNumber: c.criterionNumber, title: c.title, weightage: c.weightage,
      totalMetrics: ids.length, coveredMetrics: covered, storedEntries: entries.filter((e) => e.criterionId === c.id).length,
      readinessPct: ids.length ? Math.round((covered / ids.length) * 100) : 0
    };
  });
  const totalMetrics = mainMetrics.length;
  const coveredMetrics = mainMetrics.filter((m) => coveredMain.has(m.id)).length;

  return {
    kpis: {
      awaitingMyReview: atCoordinator, atSubIncharge: atSub, atPrincipal, publishedActivities: published,
      pendingMetricReports: pendingReports, finalizedMetricReports: finalizedReports, returnedMetricReports: returnedReports,
      totalRepositoryEntries: repoTotal, repositoryActivities: repoActivities, repositoryMetricReports: repoTotal - repoActivities,
      pendingKmis, coveredMetrics, totalMetrics,
      overallReadiness: totalMetrics ? Math.round((coveredMetrics / totalMetrics) * 100) : 0
    },
    criterionProgress,
    queue: queue.map(withDaysWaiting),
    metricReportsAwaiting: awaiting
  };
};

module.exports = {
  listActivities, mapActivity, getHierarchy, getMetricReports, startEvaluation, evaluateMetricReport,
  getRepositoryEntries, getCoordinatorDashboard, activeYearName
};
