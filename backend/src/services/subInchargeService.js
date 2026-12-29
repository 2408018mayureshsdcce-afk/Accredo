const { Op, fn, col } = require('sequelize');
const {
  sequelize, Department, User, Role, AcademicYear, NaacCriterion, NaacKeyIndicator, NaacMetric, KmiSubmission, KmiEvidence,
  MetricReport, MetricReportItem, SubInchargeVerification, IqacReviewHistory, RepositoryEntry, ResponsibilityAssignment
} = require('../models');
const { KMI_STATUSES, METRIC_REPORT_STATUSES, NOTIFICATION_TYPES, ROLE_NAMES } = require('../config/constants');
const { usersWithRole, notify } = require('./notificationService');
const { httpError, activeYearName, kmiJson, paging } = require('./common');

const evidenceInclude = { model: KmiEvidence, as: 'evidence' };

const logHistory = (entityType, entityId, userId, prev, next, action, remarks, transaction) =>
  IqacReviewHistory.create(
    { entityType, entityId, performedById: userId, previousStatus: prev, newStatus: next, action, remarks },
    { transaction }
  );

// Serialize a metric report whose items carry KMI submissions (with evidence).
const reportJson = (report) => {
  const j = report.toJSON();
  (j.items || []).forEach((it) => {
    if (it.kmiSubmission) it.kmiSubmission = kmiJson(it.kmiSubmission);
  });
  return j;
};

class SubInchargeService {
  // ───────────── dashboard (optimized: eliminates 30+ N+1 queries) ─────────────
  async getDashboard() {
    const [
      kmiStatusRows,
      reportStatusRows,
      criteria,
      metricCriterionRows,
      kmiMetricRows,
      recentReturned,
      pendingActivities
    ] = await Promise.all([
      KmiSubmission.findAll({
        attributes: ['status', [fn('COUNT', col('id')), 'n']],
        group: ['status'],
        raw: true
      }),
      MetricReport.findAll({
        attributes: ['status', [fn('COUNT', col('id')), 'n']],
        group: ['status'],
        raw: true
      }),
      NaacCriterion.findAll({ attributes: ['id', 'criterionNumber', 'title'], order: [['criterionNumber', 'ASC']], raw: true }),
      NaacMetric.findAll({
        attributes: ['id'],
        include: [{ model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['criterionId'], required: true }],
        raw: true
      }),
      KmiSubmission.findAll({
        attributes: ['metricId', 'status', [fn('COUNT', col('id')), 'n']],
        group: ['metricId', 'status'],
        raw: true
      }),
      MetricReport.findAll({
        where: { status: METRIC_REPORT_STATUSES.RETURNED }, limit: 5, order: [['updatedAt', 'DESC']],
        include: [
          { model: NaacMetric, as: 'metric', attributes: ['metricNumber', 'name'] },
          { model: User, as: 'coordinator', attributes: ['fullName', 'email'] }
        ]
      }),
      require('../models').Activity.count({ where: { stage: 'iqac_sub' } })
    ]);

    const kmiByStatus = {};
    kmiStatusRows.forEach((r) => { kmiByStatus[r.status] = Number(r.n); });

    const repByStatus = {};
    let totalReports = 0;
    reportStatusRows.forEach((r) => {
      const n = Number(r.n);
      repByStatus[r.status] = n;
      totalReports += n;
    });

    const criterionByMetricId = new Map();
    metricCriterionRows.forEach((m) => {
      criterionByMetricId.set(m.id, m['keyIndicator.criterionId']);
    });

    const tallyByCriterion = new Map();
    kmiMetricRows.forEach((r) => {
      const cid = criterionByMetricId.get(r.metricId);
      if (!cid) return;
      const entry = tallyByCriterion.get(cid) || { total: 0, done: 0 };
      const n = Number(r.n);
      entry.total += n;
      if (r.status === KMI_STATUSES.VERIFIED || r.status === KMI_STATUSES.COMPILED) {
        entry.done += n;
      }
      tallyByCriterion.set(cid, entry);
    });

    const criterionProgress = criteria.map((c) => {
      const t = tallyByCriterion.get(c.id) || { total: 0, done: 0 };
      return {
        criterionId: c.id,
        criterionNumber: c.criterionNumber,
        title: c.title,
        totalKmis: t.total,
        verifiedKmis: t.done
      };
    });

    return {
      kpis: {
        receivedKmis: kmiByStatus[KMI_STATUSES.RECEIVED] || 0,
        verifyingKmis: kmiByStatus[KMI_STATUSES.VERIFYING] || 0,
        verifiedKmis: kmiByStatus[KMI_STATUSES.VERIFIED] || 0,
        needsCorrectionKmis: kmiByStatus[KMI_STATUSES.NEEDS_CORRECTION] || 0,
        compiledKmis: kmiByStatus[KMI_STATUSES.COMPILED] || 0,
        submittedReports: (repByStatus[METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR] || 0) +
          (repByStatus[METRIC_REPORT_STATUSES.UNDER_EVALUATION] || 0),
        returnedReports: repByStatus[METRIC_REPORT_STATUSES.RETURNED] || 0,
        finalizedReports: repByStatus[METRIC_REPORT_STATUSES.FINALIZED] || 0,
        totalMetricReports: totalReports,
        pendingActivities
      },
      criterionProgress,
      recentReturned
    };
  }

  // ───────────── KMI inbox ─────────────
  async getKmiSubmissions(query = {}) {
    const { status, criterionId, metricId, departmentId, search } = query;
    const { limit, page, offset } = paging(query, 10);
    const where = {};
    if (status) where.status = status;
    if (departmentId) where.departmentId = departmentId;
    if (metricId) where.metricId = metricId;
    if (search) {
      where[Op.or] = [
        { submissionTitle: { [Op.iLike]: `%${search}%` } },
        { subMetricNumber: { [Op.iLike]: `%${search}%` } },
        { qualitativeNarrative: { [Op.iLike]: `%${search}%` } }
      ];
    }
    const kiInclude = { model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['criterionId', 'indicatorNumber'] };
    if (criterionId) kiInclude.where = { criterionId };

    const { count, rows } = await KmiSubmission.findAndCountAll({
      where,
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'facultyIncharge', attributes: ['id', 'fullName', 'email'] },
        { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name', 'metricType', 'parentMetricId'], include: [kiInclude], required: Boolean(criterionId) },
        evidenceInclude
      ],
      order: [['createdAt', 'DESC']],
      limit, offset, distinct: true
    });
    return { total: count, page, totalPages: Math.ceil(count / limit), submissions: rows.map(kmiJson) };
  }

  async getKmiSubmissionById(id) {
    const s = await KmiSubmission.findByPk(id, {
      include: [
        { model: Department, as: 'department' },
        { model: User, as: 'facultyIncharge', attributes: ['id', 'fullName', 'email', 'contactNumber'] },
        { model: NaacMetric, as: 'metric', include: [{ model: NaacKeyIndicator, as: 'keyIndicator', include: [{ model: NaacCriterion, as: 'criterion' }] }] },
        { model: SubInchargeVerification, as: 'verifications', include: [{ model: User, as: 'verifier', attributes: ['id', 'fullName'] }] },
        evidenceInclude
      ],
      order: [[{ model: SubInchargeVerification, as: 'verifications' }, 'createdAt', 'DESC']]
    });
    if (!s) return null;
    const history = await IqacReviewHistory.findAll({
      where: { entityType: 'KmiSubmission', entityId: id },
      include: [{ model: User, as: 'performedBy', attributes: ['id', 'fullName', 'email'] }],
      order: [['timestamp', 'ASC']]
    });
    return { ...kmiJson(s), verificationRemarks: s.verificationRemarks || '', history };
  }

  async markKmiVerifying(id, userId) {
    const sub = await KmiSubmission.findByPk(id);
    if (!sub) throw httpError('KMI Submission not found', 404);
    if (sub.status === KMI_STATUSES.RECEIVED) {
      sub.status = KMI_STATUSES.VERIFYING;
      await sub.save();
      await logHistory('KmiSubmission', sub.id, userId, KMI_STATUSES.RECEIVED, KMI_STATUSES.VERIFYING,
        'Verification Initiated', 'Sub-Incharge began auditing the submitted data and evidence.');
    }
    return this.getKmiSubmissionById(id);
  }

  async verifySubMetric(id, userId, { status, remarks }) {
    if (![KMI_STATUSES.VERIFIED, KMI_STATUSES.NEEDS_CORRECTION].includes(status)) {
      throw httpError("Status must be 'Verified' or 'Needs Correction'", 400);
    }
    if (status === KMI_STATUSES.NEEDS_CORRECTION && !(remarks && remarks.trim())) {
      throw httpError('Mandatory remarks are required when requesting correction.', 400);
    }
    const sub = await KmiSubmission.findByPk(id);
    if (!sub) throw httpError('KMI Submission not found', 404);
    if (sub.status === KMI_STATUSES.COMPILED) throw httpError('This submission is already part of a compiled metric report.', 409);

    const prev = sub.status;
    await sequelize.transaction(async (transaction) => {
      sub.status = status;
      sub.verificationRemarks = remarks || '';
      sub.verifiedById = userId;
      sub.verifiedAt = new Date();
      await sub.save({ transaction });
      await SubInchargeVerification.create({
        kmiSubmissionId: sub.id, subMetricNumber: sub.subMetricNumber, status, remarks: remarks || '', verifiedById: userId, verifiedAt: new Date()
      }, { transaction });
      await logHistory('KmiSubmission', sub.id, userId, prev, status,
        status === KMI_STATUSES.VERIFIED ? 'Sub-metric Verified' : 'Correction Requested',
        remarks || 'Sub-metric verified for accuracy and supporting documentation.', transaction);
    });

    if (status === KMI_STATUSES.NEEDS_CORRECTION) {
      await notify([{ id: sub.facultyInchargeId }], {
        type: NOTIFICATION_TYPES.KMI_CORRECTION,
        title: `KMI correction requested: ${sub.subMetricNumber}`,
        message: `Your submission "${sub.submissionTitle}" needs correction: ${remarks}`,
        senderId: userId, entityType: 'KmiSubmission', entityId: sub.id
      });
    }
    return this.getKmiSubmissionById(id);
  }

  // ───────────── verify & compile ─────────────
  async getSubMetricTree(metricId) {
    const include = [
      { model: NaacKeyIndicator, as: 'keyIndicator', include: [{ model: NaacCriterion, as: 'criterion' }] },
      { model: NaacMetric, as: 'subMetrics' }
    ];
    let main = await NaacMetric.findByPk(metricId, { include });
    if (!main) throw httpError('Main metric not found', 404);
    if (main.parentMetricId) main = (await NaacMetric.findByPk(main.parentMetricId, { include })) || main;

    const ids = [main.id, ...main.subMetrics.map((s) => s.id)];
    const submissions = await KmiSubmission.findAll({
      where: { metricId: { [Op.in]: ids } },
      include: [
        { model: Department, as: 'department' },
        { model: User, as: 'facultyIncharge', attributes: ['id', 'fullName', 'email'] },
        { model: SubInchargeVerification, as: 'verifications', include: [{ model: User, as: 'verifier', attributes: ['id', 'fullName'] }] },
        evidenceInclude
      ],
      order: [['subMetricNumber', 'ASC'], [{ model: SubInchargeVerification, as: 'verifications' }, 'createdAt', 'DESC']]
    });
    const done = (s) => s.status === KMI_STATUSES.VERIFIED || s.status === KMI_STATUSES.COMPILED;
    const verified = submissions.filter(done).length;
    return {
      mainMetric: main, metric: main, submissions: submissions.map(kmiJson),
      totalSubmissions: submissions.length, verifiedSubmissions: verified,
      readyToCompile: submissions.length > 0 && verified === submissions.length
    };
  }

  // ───────────── metric reports ─────────────
  async compileMetricReport(userId, data) {
    const metricId = data.metricId || data.mainMetricId;
    const { observations, summaryData, evidenceChecklist, subMetricItems } = data;
    if (!metricId) throw httpError('metricId is required to compile a metric report.', 400);
    if (!Array.isArray(subMetricItems) || subMetricItems.length === 0) {
      throw httpError('At least one verified sub-metric is required to compile a metric report.', 400);
    }
    const metric = await NaacMetric.findByPk(metricId, { include: [{ model: NaacKeyIndicator, as: 'keyIndicator' }] });
    if (!metric) throw httpError('Metric not found', 404);
    const mainId = metric.parentMetricId || metric.id;
    const family = [mainId, ...(await NaacMetric.findAll({ where: { parentMetricId: mainId }, attributes: ['id'] })).map((m) => m.id)];

    const subs = [];
    for (const item of subMetricItems) {
      const sub = await KmiSubmission.findByPk(item.kmiSubmissionId);
      if (!sub) throw httpError(`KMI Submission ${item.kmiSubmissionId} not found`, 404);
      if (!family.includes(sub.metricId)) throw httpError(`Sub-metric ${sub.subMetricNumber} does not belong to this metric.`, 400);
      if (sub.status !== KMI_STATUSES.VERIFIED) {
        throw httpError(`Sub-metric ${sub.subMetricNumber} must be Verified before it can be compiled (currently ${sub.status}).`, 400);
      }
      subs.push([item, sub]);
    }

    const year = await activeYearName();
    const mainMetric = metric.parentMetricId ? await NaacMetric.findByPk(metric.parentMetricId) : metric;
    const payload = summaryData || { totalSubMetrics: subMetricItems.length, verifiedSubMetrics: subMetricItems.length, compiledAt: new Date().toISOString() };

    const report = await sequelize.transaction(async (transaction) => {
      const created = await MetricReport.create({
        academicYear: year,
        criterionId: data.criterionId || metric.keyIndicator.criterionId,
        metricId: mainMetric.id,
        subInchargeId: userId,
        title: data.title || `Compiled Metric Report ${mainMetric.metricNumber}: ${mainMetric.name}`,
        observations: observations || '',
        summaryData: payload,
        evidenceChecklist: evidenceChecklist || [],
        completenessChecklist: { allSubMetricsVerified: true, evidenceAttached: true, narrativeComplete: Boolean(observations && observations.trim()) },
        status: METRIC_REPORT_STATUSES.COMPILED,
        version: 1
      }, { transaction });
      for (const [item, sub] of subs) {
        await MetricReportItem.create({
          metricReportId: created.id, kmiSubmissionId: sub.id, subMetricNumber: sub.subMetricNumber,
          isVerified: true, subMetricScore: item.subMetricScore || 0, notes: item.notes || ''
        }, { transaction });
        sub.status = KMI_STATUSES.COMPILED;
        await sub.save({ transaction });
        await logHistory('KmiSubmission', sub.id, userId, KMI_STATUSES.VERIFIED, KMI_STATUSES.COMPILED, 'Compiled into Metric Report', `Included in report #${created.id}.`, transaction);
      }
      await logHistory('MetricReport', created.id, userId, 'Drafting', METRIC_REPORT_STATUSES.COMPILED, 'Metric Report Compiled',
        observations || 'Metric report compiled from verified sub-metrics.', transaction);
      return created;
    });
    return this.getMetricReportById(report.id);
  }

  async updateMetricReportDraft(reportId, userId, { title, observations, evidenceChecklist }) {
    const report = await MetricReport.findByPk(reportId);
    if (!report) throw httpError('Metric report not found', 404);
    if (report.status !== METRIC_REPORT_STATUSES.COMPILED && report.status !== METRIC_REPORT_STATUSES.DRAFTING) {
      throw httpError('Only compiled draft reports can be updated.', 400);
    }
    if (title !== undefined && title.trim()) report.title = title.trim();
    if (observations !== undefined) report.observations = observations;
    if (evidenceChecklist !== undefined) report.evidenceChecklist = evidenceChecklist;
    await report.save();
    return this.getMetricReportById(report.id);
  }

  async submitMetricReportToCoordinator(reportId, userId) {
    const report = await MetricReport.findByPk(reportId, { include: [{ model: NaacMetric, as: 'metric' }] });
    if (!report) throw httpError('Metric report not found', 404);
    if (report.status !== METRIC_REPORT_STATUSES.COMPILED) throw httpError('Only a compiled report can be submitted.', 409);
    if (!(report.observations && report.observations.trim())) throw httpError('Add your observations before submitting to the Coordinator.', 400);

    const prev = report.status;
    report.status = METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR;
    report.submittedToCoordinatorAt = new Date();
    await report.save();
    await logHistory('MetricReport', report.id, userId, prev, report.status, 'Submitted to IQAC Coordinator',
      'Compiled metric report and evidence submitted for evaluation and approval.');
    await notify(await usersWithRole(ROLE_NAMES.IQAC_COORDINATOR), {
      type: NOTIFICATION_TYPES.METRIC_EVALUATION,
      title: 'New metric report awaiting review',
      message: `Sub-Incharge submitted "${report.title}" for Metric ${report.metric?.metricNumber || ''}.`,
      senderId: userId, entityType: 'MetricReport', entityId: report.id
    });
    return this.getMetricReportById(reportId);
  }

  async resubmitMetricReport(reportId, userId, { observations, summaryData, resubmissionNotes, resubmitNotes }) {
    const report = await MetricReport.findByPk(reportId, { include: [{ model: NaacMetric, as: 'metric' }] });
    if (!report) throw httpError('Metric report not found', 404);
    if (report.status !== METRIC_REPORT_STATUSES.RETURNED) throw httpError('Only returned reports can be resubmitted.', 400);

    // Every KMI in the report must be back to Verified/Compiled (i.e. faculty corrections were re-verified).
    const items = await MetricReportItem.findAll({ where: { metricReportId: report.id }, include: [{ model: KmiSubmission, as: 'kmiSubmission' }] });
    const pending = items.filter((i) => ![KMI_STATUSES.VERIFIED, KMI_STATUSES.COMPILED].includes(i.kmiSubmission?.status));
    if (pending.length) {
      throw httpError(`Sub-metric ${pending.map((i) => i.subMetricNumber).join(', ')} still awaits faculty correction or re-verification.`, 409);
    }
    await KmiSubmission.update(
      { status: KMI_STATUSES.COMPILED },
      { where: { id: { [Op.in]: items.map((i) => i.kmiSubmissionId) }, status: KMI_STATUSES.VERIFIED } }
    );

    const prev = report.status;
    report.status = METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR;
    report.version = (report.version || 1) + 1;
    report.observations = observations || report.observations;
    if (summaryData) report.summaryData = summaryData;
    report.submittedToCoordinatorAt = new Date();
    await report.save();
    await logHistory('MetricReport', report.id, userId, prev, report.status, `Resubmitted to Coordinator (v${report.version})`,
      resubmissionNotes || resubmitNotes || 'Revised observations and data based on the Coordinator\'s suggestions.');
    await notify(await usersWithRole(ROLE_NAMES.IQAC_COORDINATOR), {
      type: NOTIFICATION_TYPES.METRIC_EVALUATION,
      title: `Metric report resubmitted (v${report.version})`,
      message: `Revised report for Metric ${report.metric?.metricNumber || ''} was resubmitted with corrections.`,
      senderId: userId, entityType: 'MetricReport', entityId: report.id
    });
    return this.getMetricReportById(reportId);
  }

  async forwardReturnedReportToFaculty(reportId, userId, { kmiSubmissionIds = [], facultyId, forwardingRemarks }) {
    const report = await MetricReport.findByPk(reportId, {
      include: [{ model: NaacMetric, as: 'metric', include: [{ model: NaacMetric, as: 'subMetrics' }] }, { model: MetricReportItem, as: 'items' }]
    });
    if (!report) throw httpError('Metric report not found', 404);
    if (report.status !== METRIC_REPORT_STATUSES.RETURNED) throw httpError('Only reports returned by the IQAC Coordinator can be forwarded to faculty.', 400);
    const text = (forwardingRemarks || report.coordinatorSuggestions || '').trim();
    if (!text) throw httpError('Correction instructions are required when forwarding a returned report to faculty.', 400);

    let ids = Array.isArray(kmiSubmissionIds) && kmiSubmissionIds.length
      ? kmiSubmissionIds.map((i) => parseInt(i, 10)).filter(Boolean)
      : (report.items || []).map((i) => i.kmiSubmissionId);
    const targets = ids.length ? await KmiSubmission.findAll({ where: { id: { [Op.in]: ids } } }) : [];

    const combined = report.coordinatorSuggestions && !text.includes(report.coordinatorSuggestions)
      ? `[IQAC return feedback] ${report.coordinatorSuggestions}\n[Sub-Incharge note] ${text}`
      : `[Forwarded from IQAC return] ${text}`;

    const notified = new Set();
    await sequelize.transaction(async (transaction) => {
      for (const sub of targets) {
        const prev = sub.status;
        sub.status = KMI_STATUSES.NEEDS_CORRECTION;
        sub.verificationRemarks = combined;
        sub.verifiedById = userId;
        sub.verifiedAt = new Date();
        await sub.save({ transaction });
        await SubInchargeVerification.create({
          kmiSubmissionId: sub.id, subMetricNumber: sub.subMetricNumber, status: KMI_STATUSES.NEEDS_CORRECTION,
          remarks: combined, verifiedById: userId, verifiedAt: new Date()
        }, { transaction });
        await logHistory('KmiSubmission', sub.id, userId, prev, KMI_STATUSES.NEEDS_CORRECTION, 'IQAC Return Forwarded to Faculty', combined, transaction);
        notified.add(sub.facultyInchargeId);
      }
      await logHistory('MetricReport', report.id, userId, report.status, report.status, 'Forwarded to Faculty for Correction',
        `Forwarded to ${notified.size} faculty in-charge(s) (${targets.length} KMI submission(s) marked Needs Correction): ${text}`, transaction);
    });

    if (targets.length === 0 && facultyId) notified.add(parseInt(facultyId, 10));
    if (notified.size === 0) throw httpError('Select at least one KMI submission or faculty member to forward this returned report to.', 400);

    await notify([...notified].map((id) => ({ id })), {
      type: NOTIFICATION_TYPES.KMI_CORRECTION,
      title: `Action required: IQAC returned Metric ${report.metric?.metricNumber || ''}`,
      message: `The IQAC Coordinator returned "${report.title}". Correction needed: ${text}`,
      senderId: userId, entityType: 'KmiSubmission', entityId: targets[0]?.id
    });
    return { report: await this.getMetricReportById(reportId), forwardedCount: targets.length, notifiedFacultyCount: notified.size };
  }

  async getMetricReports(query = {}) {
    const { status, criterionId, metricId, subInchargeId, search } = query;
    const { limit, page, offset } = paging(query, 10);
    const where = {};
    if (status) where.status = status;
    if (criterionId) where.criterionId = criterionId;
    if (metricId) where.metricId = metricId;
    if (subInchargeId) where.subInchargeId = subInchargeId;
    if (search) where[Op.or] = [{ title: { [Op.iLike]: `%${search}%` } }, { observations: { [Op.iLike]: `%${search}%` } }];

    const { count, rows } = await MetricReport.findAndCountAll({
      where,
      include: [
        { model: NaacCriterion, as: 'criterion', attributes: ['id', 'criterionNumber', 'title'] },
        { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name', 'metricType', 'weightage'], include: [{ model: NaacMetric, as: 'subMetrics', attributes: ['id', 'metricNumber'] }] },
        { model: User, as: 'subIncharge', attributes: ['id', 'fullName', 'email'] },
        { model: User, as: 'coordinator', attributes: ['id', 'fullName', 'email'] },
        {
          model: MetricReportItem, as: 'items', attributes: ['id', 'subMetricNumber', 'kmiSubmissionId', 'isVerified'],
          include: [{
            model: KmiSubmission, as: 'kmiSubmission', attributes: ['id', 'subMetricNumber', 'submissionTitle', 'status', 'facultyInchargeId', 'departmentId'],
            include: [
              { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
              { model: User, as: 'facultyIncharge', attributes: ['id', 'fullName', 'email'] }
            ]
          }]
        }
      ],
      distinct: true,
      order: [['updatedAt', 'DESC']],
      limit, offset
    });

    const ids = rows.map((r) => r.id);
    const hist = ids.length
      ? await IqacReviewHistory.findAll({
          where: { entityType: 'MetricReport', entityId: { [Op.in]: ids } },
          include: [{ model: User, as: 'performedBy', attributes: ['id', 'fullName', 'email'] }],
          order: [['timestamp', 'ASC']]
        })
      : [];
    const byReport = {};
    hist.forEach((h) => (byReport[h.entityId] = [...(byReport[h.entityId] || []), h]));

    const reports = [];
    for (const r of rows) {
      const j = r.toJSON();
      let relatedSubmissions = [];
      if (j.status === METRIC_REPORT_STATUSES.RETURNED && j.metric) {
        const mIds = [j.metric.id, ...(j.metric.subMetrics || []).map((s) => s.id)];
        relatedSubmissions = await KmiSubmission.findAll({
          where: { metricId: { [Op.in]: mIds } },
          attributes: ['id', 'subMetricNumber', 'submissionTitle', 'status', 'facultyInchargeId', 'departmentId'],
          include: [
            { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
            { model: User, as: 'facultyIncharge', attributes: ['id', 'fullName', 'email'] }
          ]
        });
      }
      reports.push({ ...j, relatedSubmissions, history: byReport[r.id] || [] });
    }
    return { total: count, page, totalPages: Math.ceil(count / limit), reports };
  }

  async getMetricReportById(id) {
    const report = await MetricReport.findByPk(id, {
      include: [
        { model: NaacCriterion, as: 'criterion' },
        { model: NaacMetric, as: 'metric', include: [{ model: NaacKeyIndicator, as: 'keyIndicator' }] },
        { model: User, as: 'subIncharge', attributes: ['id', 'fullName', 'email', 'contactNumber'] },
        { model: User, as: 'coordinator', attributes: ['id', 'fullName', 'email'] },
        {
          model: MetricReportItem, as: 'items',
          include: [{ model: KmiSubmission, as: 'kmiSubmission', include: [{ model: Department, as: 'department' }, { model: User, as: 'facultyIncharge' }, evidenceInclude] }]
        }
      ]
    });
    if (!report) return null;
    const history = await IqacReviewHistory.findAll({
      where: { entityType: 'MetricReport', entityId: id },
      include: [{ model: User, as: 'performedBy', attributes: ['id', 'fullName', 'email'] }],
      order: [['timestamp', 'ASC']]
    });
    return { ...reportJson(report), history };
  }

  // ───────────── reference data ─────────────
  getNaacHierarchy() {
    return NaacCriterion.findAll({
      order: [['criterionNumber', 'ASC']],
      include: [{
        model: NaacKeyIndicator, as: 'keyIndicators',
        include: [{ model: NaacMetric, as: 'metrics', where: { parentMetricId: null }, required: false, include: [{ model: NaacMetric, as: 'subMetrics' }] }]
      }]
    });
  }

  getDepartments() { return Department.findAll({ order: [['name', 'ASC']] }); }

  getFacultyList() {
    return User.findAll({
      where: { isActive: true },
      attributes: ['id', 'fullName', 'email', 'departmentId'],
      include: [
        { model: Role, as: 'role', where: { name: { [Op.in]: [ROLE_NAMES.FACULTY, ROLE_NAMES.HOD] } }, attributes: ['id', 'name'] },
        { model: Department, as: 'department', attributes: ['id', 'name', 'code'] }
      ],
      order: [['fullName', 'ASC']]
    });
  }

  async getReportsOverview(query = {}) {
    const academicYear = query.academicYear || (await activeYearName());
    const critWhere = query.criterionId ? { id: query.criterionId } : {};
    const criteria = await NaacCriterion.findAll({
      where: critWhere,
      include: [{ model: NaacKeyIndicator, as: 'keyIndicators', include: [{ model: NaacMetric, as: 'metrics', where: { parentMetricId: null }, required: false }] }],
      order: [['criterionNumber', 'ASC'], [{ model: NaacKeyIndicator, as: 'keyIndicators' }, 'indicatorNumber', 'ASC'], [{ model: NaacKeyIndicator, as: 'keyIndicators' }, { model: NaacMetric, as: 'metrics' }, 'metricNumber', 'ASC']]
    });
    const entries = await RepositoryEntry.findAll({ where: { academicYear }, attributes: ['metricId', 'entryType'], raw: true });
    const tally = {};
    entries.forEach((e) => {
      tally[e.metricId] = tally[e.metricId] || { a: 0, m: 0 };
      if (e.entryType === 'Activity Report') tally[e.metricId].a += 1; else tally[e.metricId].m += 1;
    });
    const data = [];
    for (const c of criteria) for (const ki of c.keyIndicators || []) for (const m of ki.metrics || []) {
      const t = tally[m.id] || { a: 0, m: 0 };
      data.push({
        criterionNumber: c.criterionNumber, criterionTitle: c.title, keyIndicatorNumber: ki.indicatorNumber, keyIndicatorTitle: ki.title,
        metricNumber: m.metricNumber, metricName: m.name, metricType: m.metricType, weightage: m.weightage,
        storedActivities: t.a, storedMetricReports: t.m, totalEvidenceCount: t.a + t.m,
        complianceStatus: t.a + t.m > 0 ? 'Documented' : 'Pending Evidence'
      });
    }
    const years = await AcademicYear.findAll({ order: [['yearName', 'DESC']] });
    return {
      academicYear, totalRows: data.length, data,
      academicYears: years.map((y) => ({ yearName: y.yearName, isActive: y.isActive }))
    };
  }
}

module.exports = new SubInchargeService();
