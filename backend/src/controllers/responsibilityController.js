const { Op } = require('sequelize');
const {
  ResponsibilityAssignment,
  User,
  Department,
  NaacCriterion,
  NaacKeyIndicator,
  NaacMetric,
  AcademicYear,
  ActivityLog
} = require('../models');

const getAssignments = async (req, res, next) => {
  try {
    const {
      academicYearId,
      departmentId,
      facultyId,
      criterionId,
      status,
      responsibilityType,
      search,
      page = 1,
      limit = 15
    } = req.query;

    const where = {};

    if (academicYearId) where.academicYearId = academicYearId;
    if (departmentId) where.departmentId = departmentId;
    if (facultyId) where.facultyId = facultyId;
    if (criterionId) where.criterionId = criterionId;
    if (responsibilityType) where.responsibilityType = responsibilityType;

    if (status) {
      if (status === 'Overdue') {
        where[Op.and] = [
          { status: { [Op.ne]: 'Completed' } },
          { submissionDeadline: { [Op.lt]: new Date().toISOString().split('T')[0] } }
        ];
      } else {
        where.status = status;
      }
    }

    if (search) {
      where[Op.or] = [
        { activityTitle: { [Op.iLike]: `%${search}%` } },
        { instructions: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const { count, rows: assignments } = await ResponsibilityAssignment.findAndCountAll({
      where,
      include: [
        { model: AcademicYear, as: 'academicYear', attributes: ['id', 'yearName', 'isActive'] },
        { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'faculty', attributes: ['id', 'fullName', 'email', 'contactNumber'] },
        { model: NaacCriterion, as: 'criterion', attributes: ['id', 'criterionNumber', 'title'] },
        { model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['id', 'indicatorNumber', 'title'] },
        { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name', 'metricType'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit, 10),
      offset
    });

    const todayStr = new Date().toISOString().split('T')[0];

    // Compute dynamic status (Overdue if deadline past and not completed)
    const formatted = assignments.map(a => {
      const data = a.toJSON();
      if (data.status !== 'Completed' && data.submissionDeadline < todayStr) {
        data.calculatedStatus = 'Overdue';
      } else {
        data.calculatedStatus = data.status;
      }
      return data;
    });

    return res.json({
      success: true,
      totalCount: count,
      totalPages: Math.ceil(count / parseInt(limit, 10)),
      currentPage: parseInt(page, 10),
      assignments: formatted
    });
  } catch (error) {
    next(error);
  }
};

const getAssignmentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const assignment = await ResponsibilityAssignment.findByPk(id, {
      include: [
        { model: AcademicYear, as: 'academicYear' },
        { model: Department, as: 'department' },
        { model: User, as: 'faculty' },
        { model: NaacCriterion, as: 'criterion' },
        { model: NaacKeyIndicator, as: 'keyIndicator' },
        { model: NaacMetric, as: 'metric' }
      ]
    });

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    return res.json({ success: true, assignment });
  } catch (error) {
    next(error);
  }
};

const createAssignment = async (req, res, next) => {
  try {
    const {
      academicYearId,
      departmentId,
      facultyIds, // array or single ID
      facultyId,
      criterionId,
      keyIndicatorId,
      metricId,
      responsibilityType, // 'Activity Report' or 'Key Metric Indicator'
      activityTitle,
      instructions,
      submissionDeadline
    } = req.body;

    if (!academicYearId || !departmentId || !criterionId || !submissionDeadline) {
      return res.status(400).json({
        success: false,
        message: 'Academic Year, Department, Criterion, and Submission Deadline are required.'
      });
    }

    // Support single faculty or multiple faculty members
    const targetFacultyIds = [];
    if (Array.isArray(facultyIds) && facultyIds.length > 0) {
      targetFacultyIds.push(...facultyIds);
    } else if (facultyId) {
      targetFacultyIds.push(facultyId);
    }

    if (targetFacultyIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one faculty member must be selected.'
      });
    }

    const createdAssignments = [];
    const today = new Date().toISOString().split('T')[0];

    for (const fId of targetFacultyIds) {
      const assignment = await ResponsibilityAssignment.create({
        academicYearId,
        departmentId,
        facultyId: fId,
        criterionId,
        keyIndicatorId: keyIndicatorId || null,
        metricId: metricId || null,
        responsibilityType: responsibilityType || 'Activity Report',
        activityTitle: activityTitle ? activityTitle.trim() : null,
        instructions: instructions ? instructions.trim() : null,
        assignedDate: today,
        submissionDeadline,
        status: 'Assigned'
      });
      createdAssignments.push(assignment);
    }

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Assign Responsibility',
      module: 'Assign Responsibilities',
      details: `Assigned ${createdAssignments.length} faculty member(s) to ${responsibilityType || 'activity'} for Criterion ID ${criterionId}.`
    });

    return res.status(201).json({
      success: true,
      message: `Successfully created ${createdAssignments.length} responsibility assignment(s).`,
      count: createdAssignments.length,
      assignments: createdAssignments
    });
  } catch (error) {
    next(error);
  }
};

const updateAssignment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      academicYearId,
      departmentId,
      facultyId,
      criterionId,
      keyIndicatorId,
      metricId,
      responsibilityType,
      activityTitle,
      instructions,
      submissionDeadline,
      status,
      completionRemarks
    } = req.body;

    const assignment = await ResponsibilityAssignment.findByPk(id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    if (academicYearId) assignment.academicYearId = academicYearId;
    if (departmentId) assignment.departmentId = departmentId;
    if (facultyId) assignment.facultyId = facultyId;
    if (criterionId) assignment.criterionId = criterionId;
    if (keyIndicatorId !== undefined) assignment.keyIndicatorId = keyIndicatorId || null;
    if (metricId !== undefined) assignment.metricId = metricId || null;
    if (responsibilityType) assignment.responsibilityType = responsibilityType;
    if (activityTitle !== undefined) assignment.activityTitle = activityTitle;
    if (instructions !== undefined) assignment.instructions = instructions;
    if (submissionDeadline) assignment.submissionDeadline = submissionDeadline;
    if (status) assignment.status = status;
    if (completionRemarks !== undefined) assignment.completionRemarks = completionRemarks;

    await assignment.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Responsibility',
      module: 'Assign Responsibilities',
      details: `Updated assignment #${id} (Status: ${assignment.status}).`
    });

    return res.json({
      success: true,
      message: 'Responsibility assignment updated successfully.',
      assignment
    });
  } catch (error) {
    next(error);
  }
};

const updateAssignmentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, completionRemarks } = req.body;

    if (!['Assigned', 'In Progress', 'Completed', 'Overdue'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be Assigned, In Progress, Completed, or Overdue.'
      });
    }

    const assignment = await ResponsibilityAssignment.findByPk(id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    assignment.status = status;
    if (completionRemarks !== undefined) {
      assignment.completionRemarks = completionRemarks;
    }
    await assignment.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Assignment Status',
      module: 'Assign Responsibilities',
      details: `Changed assignment #${id} status to ${status}.`
    });

    return res.json({
      success: true,
      message: `Assignment status updated to "${status}".`,
      assignment
    });
  } catch (error) {
    next(error);
  }
};

const deleteAssignment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const assignment = await ResponsibilityAssignment.findByPk(id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    await assignment.destroy();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Delete Responsibility',
      module: 'Assign Responsibilities',
      details: `Removed assignment record #${id}.`
    });

    return res.json({
      success: true,
      message: 'Responsibility assignment removed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAssignments,
  getAssignmentById,
  createAssignment,
  updateAssignment,
  updateAssignmentStatus,
  deleteAssignment
};
