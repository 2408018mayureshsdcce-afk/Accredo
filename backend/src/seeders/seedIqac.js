const {
  User, Department, AcademicYear, NaacCriterion, NaacKeyIndicator, NaacMetric, ResponsibilityAssignment,
  KmiSubmission, KmiEvidence, SubInchargeVerification, MetricReport, MetricReportItem, IqacReviewHistory,
  RepositoryEntry, Notification, Activity
} = require('../models');
const { KMI_STATUSES, METRIC_REPORT_STATUSES, NOTIFICATION_TYPES, STAGES } = require('../config/constants');
const { saveEvidenceFile } = require('../services/fileStorage');
const repository = require('../services/repositoryService');
const { makePdf } = require('./demoFiles');
const framework = require('./naacFrameworkExtension');

/**
 * IQAC Coordinator + Sub-Incharge data.
 *  1. ensureFramework  – always (idempotent): adds NAAC Criteria 3–10 content and sub-metrics, never touching existing rows.
 *  2. ensureKmiDemo    – only when there are no KMI submissions: demo KMI → verify → compile → evaluate flow.
 *  3. backfillRepository – always (idempotent): files already-approved activities in the Central Repository.
 */

// The IQAC module numbered a few Criterion 3 indicators differently from ACCREDO's NAAC framework.
// Match them by TITLE (never by number) so metrics are filed under the right indicator, and renumber to ACCREDO's.
//   IQAC 3.2 "Innovation Ecosystem & Research Promotion" → ACCREDO 3.3 "Innovation Ecosystem & Incubation"
//   IQAC 3.3 "Research Publications and Awards"          → ACCREDO 3.4 "Research Publications and Awards …"
//   IQAC 3.4 "Extension Activities"                      → ACCREDO 3.6 "Extension Activities (NSS / NCC …)"
const KI_RENUMBER = { '3.2': '3.3', '3.3': '3.4', '3.4': '3.6' };
const renumber = (num, fromKi, toKi) => (fromKi === toKi ? num : num.replace(fromKi, toKi));

const ensureFramework = async () => {
  let added = 0;
  for (const c of framework) {
    const [crit] = await NaacCriterion.findOrCreate({
      where: { criterionNumber: c.criterionNumber },
      defaults: { criterionNumber: c.criterionNumber, title: c.title, weightage: null, description: c.description }
    });
    for (const k of c.kis) {
      const kiNumber = c.criterionNumber === 3 ? (KI_RENUMBER[k.indicatorNumber] || k.indicatorNumber) : k.indicatorNumber;
      const [ki] = await NaacKeyIndicator.findOrCreate({
        where: { indicatorNumber: kiNumber, criterionId: crit.id },
        defaults: { criterionId: crit.id, indicatorNumber: kiNumber, title: k.title, weightage: null }
      });
      for (const m of k.metrics) {
        const mNum = renumber(m.metricNumber, k.indicatorNumber, kiNumber);
        const [met, made] = await NaacMetric.findOrCreate({
          where: { metricNumber: mNum, keyIndicatorId: ki.id },
          defaults: { keyIndicatorId: ki.id, metricNumber: mNum, name: m.name, metricType: m.type, weightage: null }
        });
        if (made) added += 1;
        for (const sm of m.submetrics || []) {
          const smNum = renumber(sm.metricNumber, k.indicatorNumber, kiNumber);
          const [, madeSub] = await NaacMetric.findOrCreate({
            where: { metricNumber: smNum, keyIndicatorId: ki.id },
            defaults: { keyIndicatorId: ki.id, parentMetricId: met.id, metricNumber: smNum, name: sm.name, metricType: sm.type, weightage: null }
          });
          if (madeSub) added += 1;
        }
      }
    }
  }
  if (added) console.log(`[iqac-seed] Added ${added} NAAC metric(s) (criteria 3–10 and sub-metrics).`);
};

const ago = (n, hour = 11) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(hour, 0, 0, 0); return d; };
const dateOnly = (n) => ago(n).toISOString().split('T')[0];

const ensureKmiDemo = async () => {
  if (process.env.SEED_DEMO_DATA === 'false') return; // real deployment: no sample data
  if ((await KmiSubmission.count()) > 0) return;

  const year = await AcademicYear.findOne({ where: { isActive: true } });
  const sub = await User.findOne({ where: { email: 'iqac.sub@accredo.edu' } });
  const coord = await User.findOne({ where: { email: 'iqac.coord@accredo.edu' } });
  const people = {};
  for (const [key, email] of Object.entries({ p: 'p.sharma', a: 'a.deshmukh', k: 'k.patel', s: 's.menon' })) {
    people[key] = await User.findOne({ where: { email: `${email}@accredo.edu` } });
  }
  const m = async (n) => NaacMetric.findOne({ where: { metricNumber: n } });
  const metrics = {
    '3.3.1(a)': await m('3.3.1(a)'), '3.3.1(b)': await m('3.3.1(b)'), '3.3.2': await m('3.3.2'),
    '1.2.1': await m('1.2.1'), '1.3.2': await m('1.3.2')
  };
  if (!year || !sub || !coord || Object.values(people).some((u) => !u) || Object.values(metrics).some((x) => !x)) {
    console.log('[iqac-seed] Base demo users / metrics not found; skipping KMI demo data.');
    return;
  }

  // Admin-assigned KMI responsibilities (the faculty "KMI in-charge" role).
  const assign = async (user, metric, parentOrSelf, title, deadline, status = 'Assigned') => {
    const ki = await NaacKeyIndicator.findByPk(metric.keyIndicatorId);
    const target = parentOrSelf || metric;
    return ResponsibilityAssignment.create({
      academicYearId: year.id, departmentId: user.departmentId, facultyId: user.id,
      criterionId: ki.criterionId, keyIndicatorId: ki.id, metricId: target.id,
      responsibilityType: 'Key Metric Indicator', activityTitle: title,
      instructions: 'Submit the department\'s data for this metric with supporting evidence for IQAC verification.',
      assignedDate: dateOnly(45), submissionDeadline: dateOnly(deadline), status
    });
  };
  const parent321 = await NaacMetric.findByPk(metrics['3.3.1(a)'].parentMetricId);
  const aP = await assign(people.p, metrics['3.3.1(a)'], parent321, 'KMI data: Innovation ecosystem (Metric 3.3.1)', -20, 'In Progress');
  const aA = await assign(people.a, metrics['3.3.1(a)'], parent321, 'KMI data: Innovation ecosystem (Metric 3.3.1)', -20, 'In Progress');
  const aK = await assign(people.k, metrics['3.3.1(b)'], parent321, 'KMI data: Innovation ecosystem (Metric 3.3.1)', -20, 'In Progress');
  const aS = await assign(people.s, metrics['3.3.1(b)'], parent321, 'KMI data: Innovation ecosystem (Metric 3.3.1)', -20, 'In Progress');
  const aP2 = await assign(people.p, metrics['3.3.2'], null, 'KMI data: Research methodology workshops (Metric 3.3.2)', -10, 'In Progress');
  const aA2 = await assign(people.a, metrics['1.2.1'], null, 'KMI data: New courses introduced (Metric 1.2.1)', -30, 'Completed');
  const aP3 = await assign(people.p, metrics['1.3.2'], null, 'KMI data: Value-added courses (Metric 1.3.2)', -25, 'In Progress');

  const addEvidence = async (kmi, userId, names) => {
    for (const name of names) {
      const buf = makePdf(name.replace(/\.pdf$/i, ''), [kmi.submissionTitle, `Metric ${kmi.subMetricNumber}`, 'Demo evidence generated by the seeder.']);
      const meta = saveEvidenceFile({ kmiSubmissionId: kmi.id, fileName: name, mimeType: 'application/pdf', data: buf.toString('base64') });
      await KmiEvidence.create({ ...meta, kmiSubmissionId: kmi.id, uploadedById: userId });
    }
  };
  const hist = (type, id, userId, prev, next, action, remarks, days) =>
    IqacReviewHistory.create({ entityType: type, entityId: id, performedById: userId, previousStatus: prev, newStatus: next, action, remarks, timestamp: ago(days) });

  const mkKmi = async ({ user, metric, assignment, title, value, narrative, summary, remarks, status, days, evidence, verifier, verifyRemarks }) => {
    const k = await KmiSubmission.create({
      academicYear: year.yearName, departmentId: user.departmentId, facultyInchargeId: user.id, assignmentId: assignment.id,
      metricId: metric.id, subMetricNumber: metric.metricNumber, submissionTitle: title, quantitativeValue: value,
      qualitativeNarrative: narrative, evidenceSummary: summary, facultyRemarks: remarks, status,
      submittedAt: ago(days), verifiedById: verifier ? verifier.id : null, verifiedAt: verifier ? ago(days - 2) : null,
      verificationRemarks: verifyRemarks || null
    });
    await addEvidence(k, user.id, evidence);
    await hist('KmiSubmission', k.id, user.id, 'Draft', KMI_STATUSES.RECEIVED, 'Faculty Submitted KMI Data', remarks, days);
    if (verifier) {
      const vStatus = status === KMI_STATUSES.NEEDS_CORRECTION ? KMI_STATUSES.NEEDS_CORRECTION : KMI_STATUSES.VERIFIED;
      await SubInchargeVerification.create({
        kmiSubmissionId: k.id, subMetricNumber: k.subMetricNumber, status: vStatus, remarks: verifyRemarks || 'Verified.', verifiedById: verifier.id, verifiedAt: ago(days - 2)
      });
      await hist('KmiSubmission', k.id, verifier.id, KMI_STATUSES.RECEIVED, vStatus,
        vStatus === KMI_STATUSES.VERIFIED ? 'Sub-metric Verified' : 'Correction Requested', verifyRemarks || 'Verified.', days - 2);
    }
    if (status === KMI_STATUSES.COMPILED) {
      await hist('KmiSubmission', k.id, sub.id, KMI_STATUSES.VERIFIED, KMI_STATUSES.COMPILED, 'Compiled into Metric Report', 'Included in a compiled metric report.', days - 3);
    }
    return k;
  };

  // ── 3.3.1 family: two compiled (in the report awaiting the Coordinator), one being verified, one needing correction ──
  const kCseA = await mkKmi({
    user: people.p, metric: metrics['3.3.1(a)'], assignment: aP, status: KMI_STATUSES.COMPILED, days: 14, value: 4,
    title: 'CSE Innovation & Incubation Cell: functional metrics',
    narrative: 'The department incubation cell supported 4 student start-up teams this year, with 2 incorporated as private limited companies.',
    summary: 'Incubation cell registration certificate and 4 team progress reports.', remarks: 'All 4 team reports are attached.',
    evidence: ['incubation-cell-registration.pdf', 'startup-progress-reports.pdf'], verifier: sub, verifyRemarks: 'Counts match the attached reports.'
  });
  const kEceB = await mkKmi({
    user: people.k, metric: metrics['3.3.1(b)'], assignment: aK, status: KMI_STATUSES.COMPILED, days: 13, value: 6,
    title: 'ECE workshops and IPR awareness programmes',
    narrative: 'Six IPR awareness workshops and one patent-filing clinic were conducted for students and faculty.',
    summary: 'Workshop schedule, attendance sheets and the patent clinic report.', remarks: 'Attendance sheets are scanned from the originals.',
    evidence: ['ipr-workshop-register.pdf'], verifier: sub, verifyRemarks: 'Attendance verified against the register.'
  });
  await mkKmi({
    user: people.a, metric: metrics['3.3.1(a)'], assignment: aA, status: KMI_STATUSES.VERIFYING, days: 4, value: 3,
    title: 'IT Innovation Cell: functional metrics',
    narrative: 'Three student teams were mentored; one entered the state-level innovation challenge.',
    summary: 'Mentoring log and challenge participation certificate.', remarks: 'Mentoring log covers the full academic year.',
    evidence: ['mentoring-log.pdf', 'challenge-certificate.pdf']
  });
  await mkKmi({
    user: people.s, metric: metrics['3.3.1(b)'], assignment: aS, status: KMI_STATUSES.NEEDS_CORRECTION, days: 9, value: 2,
    title: 'ME seminars on research methodology and IPR',
    narrative: 'Two seminars were held on research methodology and IPR.',
    summary: 'Seminar notices only.', remarks: 'Attendance records to follow.',
    evidence: ['seminar-notices.pdf'], verifier: sub,
    verifyRemarks: 'Attendance sheets are missing. Please attach signed attendance for both seminars and resubmit.'
  });
  await mkKmi({
    user: people.p, metric: metrics['3.3.2'], assignment: aP2, status: KMI_STATUSES.RECEIVED, days: 1, value: 5,
    title: 'Workshops on research methodology, IPR and entrepreneurship',
    narrative: 'Five workshops were conducted across the year with a combined attendance of 212.',
    summary: 'Workshop circulars and consolidated attendance.', remarks: 'Consolidated attendance covers all 5 events.',
    evidence: ['workshop-circulars.pdf', 'consolidated-attendance.pdf']
  });

  // ── Finalized report (1.2.1) and returned report (1.3.2) ──
  const kNewCourses = await mkKmi({
    user: people.a, metric: metrics['1.2.1'], assignment: aA2, status: KMI_STATUSES.COMPILED, days: 40, value: 7,
    title: 'New courses introduced in the last five years',
    narrative: 'Seven new elective courses were introduced after the last syllabus revision, covering AI, cloud and data engineering.',
    summary: 'Board of Studies minutes and revised syllabus extracts.', remarks: 'Syllabus extracts attached.',
    evidence: ['bos-minutes.pdf', 'syllabus-extracts.pdf'], verifier: sub, verifyRemarks: 'Matches the Board of Studies minutes.'
  });
  const kValueAdded = await mkKmi({
    user: people.p, metric: metrics['1.3.2'], assignment: aP3, status: KMI_STATUSES.COMPILED, days: 32, value: 11,
    title: 'Value-added courses imparting life skills',
    narrative: 'Eleven value-added courses were offered with an average enrolment of 38 students per course.',
    summary: 'Course list and enrolment sheets.', remarks: 'Enrolment sheets attached.',
    evidence: ['value-added-courses.pdf'], verifier: sub, verifyRemarks: 'Verified against enrolment records.'
  });

  const mkReport = async ({ metric, criterionId, status, title, observations, items, suggestions, version = 1, days }) => {
    const r = await MetricReport.create({
      academicYear: year.yearName, criterionId, metricId: metric.id, subInchargeId: sub.id, coordinatorId: ['Returned', 'Finalized'].includes(status) ? coord.id : null,
      title, observations, status, version,
      summaryData: { totalSubMetrics: items.length, verifiedSubMetrics: items.length },
      completenessChecklist: { allSubMetricsVerified: true, evidenceAttached: true, narrativeComplete: true },
      submittedToCoordinatorAt: ago(days), evaluatedAt: ['Returned', 'Finalized'].includes(status) ? ago(days - 2) : null,
      finalizedAt: status === 'Finalized' ? ago(days - 2) : null, coordinatorSuggestions: suggestions || null
    });
    for (const k of items) {
      await MetricReportItem.create({ metricReportId: r.id, kmiSubmissionId: k.id, subMetricNumber: k.subMetricNumber, isVerified: true, subMetricScore: k.quantitativeValue || 0 });
    }
    await hist('MetricReport', r.id, sub.id, 'Drafting', METRIC_REPORT_STATUSES.COMPILED, 'Metric Report Compiled', observations, days + 1);
    await hist('MetricReport', r.id, sub.id, METRIC_REPORT_STATUSES.COMPILED, METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, 'Submitted to IQAC Coordinator', 'Compiled report submitted for evaluation.', days);
    return r;
  };

  const c3 = await NaacCriterion.findOne({ where: { criterionNumber: 3 } });
  const c1 = await NaacCriterion.findOne({ where: { criterionNumber: 1 } });
  const report321 = await mkReport({
    metric: parent321, criterionId: c3.id, status: METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, days: 11,
    title: 'Compiled Metric Report 3.3.1: Innovation ecosystem (CSE & ECE)',
    observations: 'CSE and ECE sub-metric data were verified against the attached registers and reports. IT and ME submissions are still in progress and will follow in a revised version.',
    items: [kCseA, kEceB]
  });
  const report121 = await mkReport({
    metric: metrics['1.2.1'], criterionId: c1.id, status: METRIC_REPORT_STATUSES.FINALIZED, days: 30,
    title: 'Compiled Metric Report 1.2.1: New courses introduced',
    observations: 'Seven new courses introduced; each is supported by Board of Studies minutes and revised syllabus extracts.', items: [kNewCourses]
  });
  await hist('MetricReport', report121.id, coord.id, METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, METRIC_REPORT_STATUSES.FINALIZED,
    'Accepted & Finalized into Repository', 'Evidence complete and consistent.', 28);
  await repository.storeMetricReport(await MetricReport.findByPk(report121.id, { include: [{ model: NaacMetric, as: 'metric' }] }), coord, { remarks: 'Evidence complete and consistent.' });

  const report132 = await mkReport({
    metric: metrics['1.3.2'], criterionId: c1.id, status: METRIC_REPORT_STATUSES.RETURNED, days: 22,
    title: 'Compiled Metric Report 1.3.2: Value-added courses',
    observations: 'Eleven value-added courses offered; enrolment sheets attached.', items: [kValueAdded],
    suggestions: 'Please add course-wise learning outcomes and the assessment method for each value-added course before resubmitting.'
  });
  await hist('MetricReport', report132.id, coord.id, METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, METRIC_REPORT_STATUSES.RETURNED,
    'Returned with Suggestions', 'Please add course-wise learning outcomes and the assessment method for each value-added course before resubmitting.', 20);

  // Notifications that match this state.
  const note = (user, type, title, message, entityType, entityId, sender) =>
    Notification.create({ userId: user.id, type, title, message, entityType, entityId, senderId: sender ? sender.id : null });
  await note(sub, NOTIFICATION_TYPES.KMI_SUBMISSION, 'New KMI data received: 3.3.2', 'Prof. Priya Sharma submitted "Workshops on research methodology, IPR and entrepreneurship" for verification.', 'KmiSubmission', (await KmiSubmission.findOne({ where: { subMetricNumber: '3.3.2' } })).id, people.p);
  await note(coord, NOTIFICATION_TYPES.METRIC_EVALUATION, 'New metric report awaiting review', `Sub-Incharge submitted "${report321.title}".`, 'MetricReport', report321.id, sub);
  await note(sub, NOTIFICATION_TYPES.METRIC_EVALUATION, 'Metric report returned with feedback', `"${report132.title}" was returned for revision.`, 'MetricReport', report132.id, coord);
  await note(people.s, NOTIFICATION_TYPES.KMI_CORRECTION, 'KMI correction requested: 3.3.1(b)', 'Attendance sheets are missing. Please attach signed attendance for both seminars and resubmit.', 'KmiSubmission', (await KmiSubmission.findOne({ where: { facultyInchargeId: people.s.id } })).id, sub);
  console.log('[iqac-seed] KMI / metric-report demo data loaded.');
};

/** File activities that were approved before this build (or imported) into the Central Repository. */
const backfillRepository = async () => {
  const coord = await User.findOne({ where: { email: 'iqac.coord@accredo.edu' } });
  if (!coord) return;
  const { Op } = require('sequelize');
  const approved = await Activity.findAll({ where: { stage: { [Op.in]: [STAGES.PRINCIPAL, STAGES.PUBLISHED] } } });
  let filed = 0;
  for (const a of approved) {
    if (!repository.isFullyMapped(a)) continue;
    const exists = await RepositoryEntry.count({ where: { entryType: 'Activity Report', sourceId: a.id } });
    if (exists) continue;
    await repository.storeActivity(a, coord, { remarks: 'Backfilled from an earlier approval.' });
    filed += 1;
  }
  if (filed) console.log(`[iqac-seed] Filed ${filed} approved activit${filed === 1 ? 'y' : 'ies'} in the Central Repository.`);
};

module.exports = { ensureFramework, ensureKmiDemo, backfillRepository };
