const { Op, fn, col } = require('sequelize');
const {
  User,
  Department,
  Role,
  NaacCriterion,
  NaacKeyIndicator,
  NaacMetric,
  AcademicYear,
  AcademicDeadline,
  ResponsibilityAssignment,
  ActivityLog
} = require('../models');

const getDashboardData = async (req, res, next) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];

    // Batch 1: Run all independent dashboard queries concurrently instead of 14 sequential round-trips.
    const [
      totalUsers,
      totalDepartments,
      totalRoles,
      naacCriteriaConfigured,
      assignedFacultyDistinct,
      currentAcademicYear,
      recentlyAddedUsers,
      recentActivities,
      upcomingDeadlines,
      upcomingAssignments,
      totalKeyIndicators,
      totalMetrics,
      criteriaWithWeights
    ] = await Promise.all([
      User.count(),
      Department.count(),
      Role.count(),
      NaacCriterion.count(),
      ResponsibilityAssignment.findAll({
        attributes: [[fn('DISTINCT', col('facultyId')), 'facultyId']],
        raw: true
      }),
      AcademicYear.findOne({
        where: { isActive: true },
        include: [{ model: AcademicDeadline, as: 'deadlines' }]
      }),
      User.findAll({
        attributes: { exclude: ['password'] },
        include: [
          { model: Department, as: 'department', attributes: ['name', 'code'] },
          { model: Role, as: 'role', attributes: ['name'] }
        ],
        order: [['createdAt', 'DESC']],
        limit: 5
      }),
      ActivityLog.findAll({
        include: [{ model: User, as: 'user', attributes: ['fullName', 'email'] }],
        order: [['createdAt', 'DESC']],
        limit: 8
      }),
      AcademicDeadline.findAll({
        where: { dueDate: { [Op.gte]: todayStr } },
        include: [{ model: AcademicYear, as: 'academicYear', attributes: ['yearName', 'isActive'] }],
        order: [['dueDate', 'ASC']],
        limit: 6
      }),
      ResponsibilityAssignment.findAll({
        where: {
          submissionDeadline: { [Op.gte]: todayStr },
          status: { [Op.ne]: 'Completed' }
        },
        include: [
          { model: User, as: 'faculty', attributes: ['fullName'] },
          { model: NaacCriterion, as: 'criterion', attributes: ['criterionNumber', 'title'] }
        ],
        order: [['submissionDeadline', 'ASC']],
        limit: 5
      }),
      NaacKeyIndicator.count(),
      NaacMetric.count({ where: { parentMetricId: null } }),
      NaacCriterion.findAll({
        attributes: ['criterionNumber', 'title', 'weightage'],
        order: [['criterionNumber', 'ASC']],
        raw: true
      })
    ]);

    const assignedFaculty = assignedFacultyDistinct.length;
    const totalWeightageConfigured = criteriaWithWeights.reduce(
      (sum, c) => sum + (Number(c.weightage) || 0),
      0
    );

    const activeYearStats = {
      totalAssignments: 0,
      completed: 0,
      inProgress: 0,
      assigned: 0,
      overdue: 0,
      completionRate: 0
    };

    if (currentAcademicYear) {
      const yearAssignments = await ResponsibilityAssignment.findAll({
        where: { academicYearId: currentAcademicYear.id },
        attributes: ['status', 'submissionDeadline'],
        raw: true
      });

      activeYearStats.totalAssignments = yearAssignments.length;
      for (const a of yearAssignments) {
        if (a.status === 'Completed') {
          activeYearStats.completed += 1;
        } else if (a.submissionDeadline < todayStr) {
          activeYearStats.overdue += 1;
        } else if (a.status === 'In Progress') {
          activeYearStats.inProgress += 1;
        } else {
          activeYearStats.assigned += 1;
        }
      }

      if (activeYearStats.totalAssignments > 0) {
        activeYearStats.completionRate = Math.round(
          (activeYearStats.completed / activeYearStats.totalAssignments) * 100
        );
      }
    }

    return res.json({
      success: true,
      summary: {
        totalUsers,
        totalDepartments,
        totalRoles,
        naacCriteriaConfigured,
        assignedFaculty,
        currentAcademicYear: currentAcademicYear
          ? {
              id: currentAcademicYear.id,
              yearName: currentAcademicYear.yearName,
              startDate: currentAcademicYear.startDate,
              endDate: currentAcademicYear.endDate,
              isActive: currentAcademicYear.isActive
            }
          : null
      },
      recentlyAddedUsers,
      recentActivities,
      currentAcademicYearStatus: {
        year: currentAcademicYear,
        stats: activeYearStats
      },
      upcomingDeadlines,
      upcomingAssignments,
      naacFrameworkProgress: {
        criteriaCount: naacCriteriaConfigured,
        maxCriteria: 10,
        percentageConfigured: Math.round((naacCriteriaConfigured / 10) * 100),
        totalKeyIndicators,
        totalMetrics,
        totalWeightageConfigured,
        criteriaList: criteriaWithWeights
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardData
};
