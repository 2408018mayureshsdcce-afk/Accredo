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
    // 1. Summary Information
    const totalUsers = await User.count();
    const totalDepartments = await Department.count();
    const totalRoles = await Role.count();
    const naacCriteriaConfigured = await NaacCriterion.count();

    // Distinct faculty assigned
    const assignedFacultyDistinct = await ResponsibilityAssignment.findAll({
      attributes: [[fn('DISTINCT', col('facultyId')), 'facultyId']]
    });
    const assignedFaculty = assignedFacultyDistinct.length;

    // Current Academic Year
    const currentAcademicYear = await AcademicYear.findOne({
      where: { isActive: true },
      include: [{ model: AcademicDeadline, as: 'deadlines' }]
    });

    // 2. Recently Added Users (last 5)
    const recentlyAddedUsers = await User.findAll({
      attributes: { exclude: ['password'] },
      include: [
        { model: Department, as: 'department', attributes: ['name', 'code'] },
        { model: Role, as: 'role', attributes: ['name'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 5
    });

    // 3. Recent Administrative Activities (last 8)
    const recentActivities = await ActivityLog.findAll({
      include: [
        { model: User, as: 'user', attributes: ['fullName', 'email'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 8
    });

    // 4. Upcoming Deadlines
    const todayStr = new Date().toISOString().split('T')[0];
    const upcomingDeadlines = await AcademicDeadline.findAll({
      where: {
        dueDate: { [Op.gte]: todayStr }
      },
      include: [
        { model: AcademicYear, as: 'academicYear', attributes: ['yearName', 'isActive'] }
      ],
      order: [['dueDate', 'ASC']],
      limit: 6
    });

    // Also get upcoming responsibility assignments with deadlines coming soon
    const upcomingAssignments = await ResponsibilityAssignment.findAll({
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
    });

    // 5. NAAC Framework Configuration Progress
    const totalKeyIndicators = await NaacKeyIndicator.count();
    const totalMetrics = await NaacMetric.count({ where: { parentMetricId: null } });
    const criteriaWithWeights = await NaacCriterion.findAll({
      attributes: ['criterionNumber', 'title', 'weightage']
    });

    const totalWeightageConfigured = criteriaWithWeights.reduce(
      (sum, c) => sum + (Number(c.weightage) || 0),
      0
    );

    // Active Year Responsibilities breakdown
    let activeYearStats = {
      totalAssignments: 0,
      completed: 0,
      inProgress: 0,
      assigned: 0,
      overdue: 0,
      completionRate: 0
    };

    if (currentAcademicYear) {
      const yearAssignments = await ResponsibilityAssignment.findAll({
        where: { academicYearId: currentAcademicYear.id }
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
        currentAcademicYear: currentAcademicYear ? {
          id: currentAcademicYear.id,
          yearName: currentAcademicYear.yearName,
          startDate: currentAcademicYear.startDate,
          endDate: currentAcademicYear.endDate,
          isActive: currentAcademicYear.isActive
        } : null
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
