const { Op, fn, col } = require('sequelize');
const {
  Activity,
  ActivityReview,
  User,
  Role,
  NaacCriterion,
  ResponsibilityAssignment,
  Notification
} = require('../models');
const { STAGES, ACTIVITY_STATUSES, ROLE_NAMES } = require('../config/constants');
const { LIST_INCLUDE, applyListFilters, paginate, stats, withDaysWaiting } = require('./activityController');

// Every HOD screen is scoped to the HOD's own department.
const requireDepartment = (req, res) => {
  if (!req.user.departmentId) {
    res.status(400).json({
      success: false,
      message: 'Your account has no department. Please ask the administrator to assign one.'
    });
    return null;
  }
  return req.user.departmentId;
};

// Drafts are private to the faculty member, so the HOD never sees them.
const deptWhere = (departmentId) => ({
  departmentId,
  status: { [Op.ne]: ACTIVITY_STATUSES.DRAFT }
});

const departmentFaculty = (departmentId) =>
  User.findAll({
    where: { departmentId, isActive: true },
    attributes: ['id', 'fullName', 'email', 'contactNumber'],
    include: [{ model: Role, as: 'role', where: { name: ROLE_NAMES.FACULTY }, attributes: ['name'] }],
    order: [['fullName', 'ASC']]
  });

const facultyBreakdown = async (departmentId, faculty) => {
  const rows = await Activity.findAll({
    where: { departmentId },
    attributes: ['facultyId', 'stage', 'status', [fn('COUNT', col('id')), 'n'], [fn('MAX', col('updatedAt')), 'lastUpdated']],
    group: ['facultyId', 'stage', 'status'],
    raw: true
  });
  const assignments = await ResponsibilityAssignment.findAll({
    where: { departmentId },
    attributes: ['facultyId', 'status', 'submissionDeadline']
  });
  const today = new Date().toISOString().split('T')[0];

  return faculty.map((f) => {
    const mine = rows.filter((r) => r.facultyId === f.id);
    const sum = (pred) => mine.filter(pred).reduce((t, r) => t + Number(r.n), 0);
    const myAssignments = assignments.filter((a) => a.facultyId === f.id);
    const last = mine.map((r) => r.lastUpdated).sort().pop() || null;
    return {
      id: f.id,
      fullName: f.fullName,
      email: f.email,
      contactNumber: f.contactNumber,
      drafts: sum((r) => r.status === ACTIVITY_STATUSES.DRAFT),
      awaitingMe: sum((r) => r.stage === STAGES.HOD),
      returned: sum((r) => r.status === ACTIVITY_STATUSES.RETURNED),
      inIqac: sum((r) => [STAGES.IQAC_SUB, STAGES.IQAC_COORD, STAGES.PRINCIPAL].includes(r.stage)),
      approved: sum((r) => r.stage === STAGES.PUBLISHED),
      submittedTotal: sum((r) => r.status !== ACTIVITY_STATUSES.DRAFT),
      assignmentsOpen: myAssignments.filter((a) => a.status !== 'Completed').length,
      assignmentsOverdue: myAssignments.filter((a) => a.status !== 'Completed' && a.submissionDeadline < today).length,
      lastActivity: last
    };
  });
};

const getDashboard = async (req, res, next) => {
  try {
    const departmentId = requireDepartment(req, res);
    if (!departmentId) return;

    const [summary, queue, faculty, criteriaRows, criteria, decisions, unread] = await Promise.all([
      stats(deptWhere(departmentId)),
      Activity.findAll({
        where: { departmentId, stage: STAGES.HOD },
        include: LIST_INCLUDE,
        order: [['submittedAt', 'ASC']],
        limit: 5
      }),
      departmentFaculty(departmentId),
      Activity.findAll({
        where: { ...deptWhere(departmentId), criterionId: { [Op.ne]: null } },
        attributes: ['criterionId', 'stage', [fn('COUNT', col('id')), 'n']],
        group: ['criterionId', 'stage'],
        raw: true
      }),
      NaacCriterion.findAll({ attributes: ['id', 'criterionNumber', 'title'], order: [['criterionNumber', 'ASC']] }),
      ActivityReview.findAll({
        where: { actorId: req.user.id },
        include: [{ model: Activity, as: 'activity', attributes: ['id', 'title', 'activityCode', 'status'] }],
        order: [['createdAt', 'DESC']],
        limit: 6
      }),
      Notification.count({ where: { userId: req.user.id, isRead: false } })
    ]);

    const awaitingTotal = await Activity.count({ where: { departmentId, stage: STAGES.HOD } });
    const oldest = queue.length ? withDaysWaiting(queue[0]).daysWaiting : 0;

    const coverage = criteria
      .map((c) => {
        const mine = criteriaRows.filter((r) => r.criterionId === c.id);
        const total = mine.reduce((t, r) => t + Number(r.n), 0);
        const approved = mine.filter((r) => r.stage === STAGES.PUBLISHED).reduce((t, r) => t + Number(r.n), 0);
        return { id: c.id, criterionNumber: c.criterionNumber, title: c.title, total, approved };
      })
      .filter((c) => c.total > 0);

    const breakdown = await facultyBreakdown(departmentId, faculty);

    return res.json({
      success: true,
      department: req.user.department || null,
      stats: {
        awaitingReview: awaitingTotal,
        forwarded: summary.pendingIqac + summary.approved,
        returned: summary.returned,
        approved: summary.approved,
        totalSubmitted: summary.total,
        facultyCount: faculty.length,
        oldestWaitingDays: oldest
      },
      queue: queue.map(withDaysWaiting),
      facultyOverview: breakdown,
      criteriaCoverage: coverage,
      recentDecisions: decisions,
      unreadNotifications: unread
    });
  } catch (error) {
    next(error);
  }
};

// Activities waiting for this HOD (includes ones an IQAC reviewer sent back to the HOD).
const getQueue = async (req, res, next) => {
  try {
    const departmentId = requireDepartment(req, res);
    if (!departmentId) return;
    const where = applyListFilters({ departmentId, stage: STAGES.HOD }, req.query);
    const { limit, page, offset } = paginate(req.query);
    const { count, rows } = await Activity.findAndCountAll({
      where,
      include: LIST_INCLUDE,
      order: [['submittedAt', 'ASC']],
      limit,
      offset,
      distinct: true
    });
    return res.json({
      success: true,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      activities: rows.map(withDaysWaiting)
    });
  } catch (error) {
    next(error);
  }
};

// All department activities, used to "monitor pending activities".
const getDepartmentActivities = async (req, res, next) => {
  try {
    const departmentId = requireDepartment(req, res);
    if (!departmentId) return;
    const where = applyListFilters(deptWhere(departmentId), req.query);
    const { limit, page, offset } = paginate(req.query);
    const { count, rows } = await Activity.findAndCountAll({
      where,
      include: LIST_INCLUDE,
      order: [['updatedAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });
    return res.json({
      success: true,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      activities: rows.map(withDaysWaiting)
    });
  } catch (error) {
    next(error);
  }
};

const getFacultyOverview = async (req, res, next) => {
  try {
    const departmentId = requireDepartment(req, res);
    if (!departmentId) return;
    const faculty = await departmentFaculty(departmentId);
    return res.json({ success: true, faculty: await facultyBreakdown(departmentId, faculty) });
  } catch (error) {
    next(error);
  }
};

// Review decisions made by this HOD.
const getHistory = async (req, res, next) => {
  try {
    const departmentId = requireDepartment(req, res);
    if (!departmentId) return;
    const where = { actorId: req.user.id };
    if (req.query.action) where.action = req.query.action;
    const { limit, page, offset } = paginate(req.query);
    const { count, rows } = await ActivityReview.findAndCountAll({
      where,
      include: [
        {
          model: Activity,
          as: 'activity',
          attributes: ['id', 'title', 'activityCode', 'status', 'stage', 'facultyId'],
          include: [{ model: User, as: 'faculty', attributes: ['id', 'fullName'] }]
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });
    return res.json({
      success: true,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      history: rows
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboard, getQueue, getDepartmentActivities, getFacultyOverview, getHistory };
