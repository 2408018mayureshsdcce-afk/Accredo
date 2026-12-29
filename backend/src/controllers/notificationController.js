const { Notification, Activity, KmiSubmission, MetricReport } = require('../models');
const { STAGES, ACTIVITY_STATUSES, ROLE_NAMES, KMI_STATUSES, METRIC_REPORT_STATUSES } = require('../config/constants');

const list = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
    const where = { userId: req.user.id };
    if (req.query.unread === '1') where.isRead = false;
    const [rows, unread] = await Promise.all([
      Notification.findAll({ where, order: [['createdAt', 'DESC']], limit }),
      Notification.count({ where: { userId: req.user.id, isRead: false } })
    ]);
    return res.json({ success: true, unread, notifications: rows });
  } catch (error) {
    next(error);
  }
};

const markRead = async (req, res, next) => {
  try {
    const n = await Notification.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!n) return res.status(404).json({ success: false, message: 'Notification not found.' });
    n.isRead = true;
    await n.save();
    return res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

const markAllRead = async (req, res, next) => {
  try {
    await Notification.update({ isRead: true }, { where: { userId: req.user.id, isRead: false } });
    return res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

// Small payload polled by the sidebar to show count pills — all role counts run in parallel.
const summary = async (req, res, next) => {
  try {
    const role = (req.user.role?.name || '').toLowerCase();
    const tasks = {
      unread: Notification.count({ where: { userId: req.user.id, isRead: false } })
    };

    if (role === ROLE_NAMES.HOD.toLowerCase() && req.user.departmentId) {
      tasks.pendingReviews = Activity.count({ where: { departmentId: req.user.departmentId, stage: STAGES.HOD } });
    } else if (role === ROLE_NAMES.FACULTY.toLowerCase()) {
      tasks.returned = Activity.count({ where: { facultyId: req.user.id, status: ACTIVITY_STATUSES.RETURNED } });
      tasks.kmiCorrections = KmiSubmission.count({ where: { facultyInchargeId: req.user.id, status: KMI_STATUSES.NEEDS_CORRECTION } });
    } else if (role === ROLE_NAMES.IQAC_SUB.toLowerCase()) {
      tasks.pendingActivities = Activity.count({ where: { stage: STAGES.IQAC_SUB } });
      tasks.pendingKmis = KmiSubmission.count({ where: { status: KMI_STATUSES.RECEIVED } });
      tasks.returnedReports = MetricReport.count({ where: { status: METRIC_REPORT_STATUSES.RETURNED } });
    } else if (role === ROLE_NAMES.IQAC_COORDINATOR.toLowerCase()) {
      tasks.pendingActivities = Activity.count({ where: { stage: STAGES.IQAC_COORD } });
      tasks.pendingReports = MetricReport.count({
        where: { status: [METRIC_REPORT_STATUSES.SUBMITTED_TO_COORDINATOR, METRIC_REPORT_STATUSES.UNDER_EVALUATION] }
      });
    }

    const keys = Object.keys(tasks);
    const values = await Promise.all(keys.map((k) => tasks[k]));
    const out = {};
    keys.forEach((k, idx) => { out[k] = values[idx]; });

    return res.json({ success: true, ...out });
  } catch (error) {
    next(error);
  }
};

module.exports = { list, markRead, markAllRead, summary };
