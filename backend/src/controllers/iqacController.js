const h = require('./_wrap');
const svc = require('../services/iqacService');
const sub = require('../services/subInchargeService');
const { Activity } = require('../models');
const { httpError } = require('../services/common');

const ok = (res, body, status = 200) => res.status(status).json({ success: true, ...body });

exports.dashboard = h(async (req, res) => ok(res, await svc.getCoordinatorDashboard()));
exports.activities = h(async (req, res) => ok(res, await svc.listActivities(req.user, req.query)));
exports.hierarchy = h(async (req, res) => ok(res, { hierarchy: await svc.getHierarchy() }));
exports.mapActivity = h(async (req, res) => {
  const activity = await svc.mapActivity(req.user, req.params.id, req.body || {});
  ok(res, { message: 'Activity mapped to the NAAC framework.', activity });
});

exports.metricReports = h(async (req, res) => ok(res, await svc.getMetricReports(req.query)));
exports.metricReport = h(async (req, res) => {
  const report = await sub.getMetricReportById(req.params.id);
  if (!report) throw httpError('Metric report not found', 404);
  ok(res, { report });
});
exports.startEvaluation = h(async (req, res) => ok(res, { report: await svc.startEvaluation(req.user, req.params.id) }));
exports.evaluate = h(async (req, res) => {
  const { decision } = req.body || {};
  const report = await svc.evaluateMetricReport(req.user, req.params.id, req.body || {});
  ok(res, {
    report,
    message: decision === 'Accept'
      ? 'Metric report accepted, finalized and stored in the Central Repository.'
      : 'Metric report returned to the Sub-Incharge with suggestions.'
  });
});

exports.repository = h(async (req, res) => ok(res, await svc.getRepositoryEntries(req.query)));
exports.overview = h(async (req, res) => ok(res, await sub.getReportsOverview(req.query)));
