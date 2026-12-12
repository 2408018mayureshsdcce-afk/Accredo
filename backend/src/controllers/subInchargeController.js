const h = require('./_wrap');
const svc = require('../services/subInchargeService');
const { httpError } = require('../services/common');

const ok = (res, body, status = 200) => res.status(status).json({ success: true, ...body });

exports.dashboard = h(async (req, res) => ok(res, await svc.getDashboard()));

exports.submissions = h(async (req, res) => ok(res, await svc.getKmiSubmissions(req.query)));
exports.submission = h(async (req, res) => {
  const submission = await svc.getKmiSubmissionById(req.params.id);
  if (!submission) throw httpError('KMI submission not found', 404);
  ok(res, { submission });
});
exports.markVerifying = h(async (req, res) =>
  ok(res, { submission: await svc.markKmiVerifying(req.params.id, req.user.id), message: 'KMI verification initiated.' }));
exports.verify = h(async (req, res) => {
  const { status, remarks, comment } = req.body || {};
  const submission = await svc.verifySubMetric(req.params.id, req.user.id, { status, remarks: remarks !== undefined ? remarks : comment });
  ok(res, { submission, message: `Sub-metric marked as ${status}.` });
});
exports.tree = h(async (req, res) => ok(res, await svc.getSubMetricTree(req.params.mainMetricId)));
exports.hierarchy = h(async (req, res) => ok(res, { hierarchy: await svc.getNaacHierarchy() }));
exports.departments = h(async (req, res) => ok(res, { departments: await svc.getDepartments() }));
exports.facultyList = h(async (req, res) => ok(res, { faculty: await svc.getFacultyList() }));

exports.reports = h(async (req, res) => ok(res, await svc.getMetricReports(req.query)));
exports.overview = h(async (req, res) => ok(res, await svc.getReportsOverview(req.query)));
exports.report = h(async (req, res) => {
  const report = await svc.getMetricReportById(req.params.id);
  if (!report) throw httpError('Metric report not found', 404);
  ok(res, { report });
});
exports.compile = h(async (req, res) =>
  ok(res, { report: await svc.compileMetricReport(req.user.id, req.body || {}), message: 'Metric report compiled successfully from verified sub-metrics.' }, 201));
exports.updateDraft = h(async (req, res) =>
  ok(res, { report: await svc.updateMetricReportDraft(req.params.id, req.user.id, req.body || {}), message: 'Metric report draft updated successfully.' }));
exports.submit = h(async (req, res) =>
  ok(res, { report: await svc.submitMetricReportToCoordinator(req.params.id, req.user.id), message: 'Metric report submitted to IQAC Coordinator for final evaluation.' }));
exports.resubmit = h(async (req, res) => {
  const report = await svc.resubmitMetricReport(req.params.id, req.user.id, req.body || {});
  ok(res, { report, message: `Metric report (v${report.version}) resubmitted to Coordinator.` });
});
exports.forwardToFaculty = h(async (req, res) =>
  ok(res, { ...(await svc.forwardReturnedReportToFaculty(req.params.id, req.user.id, req.body || {})), message: 'IQAC return feedback forwarded to Faculty for correction.' }));
