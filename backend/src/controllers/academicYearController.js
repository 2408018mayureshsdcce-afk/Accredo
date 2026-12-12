const { AcademicYear, AcademicDeadline, ResponsibilityAssignment, ActivityLog } = require('../models');

const getAcademicYears = async (req, res, next) => {
  try {
    const years = await AcademicYear.findAll({
      include: [
        {
          model: AcademicDeadline,
          as: 'deadlines'
        },
        {
          model: ResponsibilityAssignment,
          as: 'assignments',
          attributes: ['id', 'status']
        }
      ],
      order: [['startDate', 'DESC']]
    });

    const formatted = years.map(y => {
      const assignments = y.assignments || [];
      const totalAssignments = assignments.length;
      const completedAssignments = assignments.filter(a => a.status === 'Completed').length;
      return {
        id: y.id,
        yearName: y.yearName,
        startDate: y.startDate,
        endDate: y.endDate,
        isActive: y.isActive,
        description: y.description,
        deadlines: y.deadlines || [],
        deadlinesCount: y.deadlines ? y.deadlines.length : 0,
        totalAssignments,
        completedAssignments,
        createdAt: y.createdAt
      };
    });

    return res.json({
      success: true,
      academicYears: formatted
    });
  } catch (error) {
    next(error);
  }
};

const getActiveAcademicYear = async (req, res, next) => {
  try {
    const activeYear = await AcademicYear.findOne({
      where: { isActive: true },
      include: [{ model: AcademicDeadline, as: 'deadlines' }]
    });

    return res.json({
      success: true,
      activeYear
    });
  } catch (error) {
    next(error);
  }
};

const createAcademicYear = async (req, res, next) => {
  try {
    const { yearName, startDate, endDate, description, setAsActive } = req.body;

    if (!yearName || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Academic year name (e.g., 2026–2027), start date, and end date are required.'
      });
    }

    if (new Date(startDate) >= new Date(endDate)) {
      return res.status(400).json({
        success: false,
        message: 'Start date must be before the end date.'
      });
    }

    const existing = await AcademicYear.findOne({ where: { yearName: yearName.trim() } });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Academic Year "${yearName}" already exists.`
      });
    }

    // If setting as active, deactivate all others
    if (setAsActive) {
      await AcademicYear.update({ isActive: false }, { where: {} });
    }

    const academicYear = await AcademicYear.create({
      yearName: yearName.trim(),
      startDate,
      endDate,
      description: description ? description.trim() : null,
      isActive: Boolean(setAsActive)
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create Academic Year',
      module: 'Academic Year Setup',
      details: `Created Academic Year ${academicYear.yearName} (${startDate} to ${endDate}).`
    });

    return res.status(201).json({
      success: true,
      message: `Academic Year "${academicYear.yearName}" created successfully.`,
      academicYear
    });
  } catch (error) {
    next(error);
  }
};

const setActiveAcademicYear = async (req, res, next) => {
  try {
    const { id } = req.params;

    const academicYear = await AcademicYear.findByPk(id);
    if (!academicYear) {
      return res.status(404).json({ success: false, message: 'Academic Year not found.' });
    }

    // Single active cycle rule: Deactivate all first
    await AcademicYear.update({ isActive: false }, { where: {} });

    // Activate the targeted one
    academicYear.isActive = true;
    await academicYear.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Set Active Cycle',
      module: 'Academic Year Setup',
      details: `Activated cycle "${academicYear.yearName}" as the primary institutional academic year.`
    });

    return res.json({
      success: true,
      message: `Academic Year "${academicYear.yearName}" is now set as the active institutional cycle.`,
      academicYear
    });
  } catch (error) {
    next(error);
  }
};

const updateAcademicYear = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { yearName, startDate, endDate, description } = req.body;

    const academicYear = await AcademicYear.findByPk(id);
    if (!academicYear) {
      return res.status(404).json({ success: false, message: 'Academic Year not found.' });
    }

    if (yearName && yearName.trim() !== academicYear.yearName) {
      const clash = await AcademicYear.findOne({ where: { yearName: yearName.trim() } });
      if (clash) {
        return res.status(409).json({ success: false, message: 'Academic Year name already exists.' });
      }
      academicYear.yearName = yearName.trim();
    }

    if (startDate) academicYear.startDate = startDate;
    if (endDate) academicYear.endDate = endDate;
    if (description !== undefined) academicYear.description = description;

    if (new Date(academicYear.startDate) >= new Date(academicYear.endDate)) {
      return res.status(400).json({
        success: false,
        message: 'Start date must be before end date.'
      });
    }

    await academicYear.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Academic Year',
      module: 'Academic Year Setup',
      details: `Updated Academic Year "${academicYear.yearName}".`
    });

    return res.json({
      success: true,
      message: 'Academic Year updated successfully.',
      academicYear
    });
  } catch (error) {
    next(error);
  }
};

// Deadlines & Milestones CRUD
const getDeadlines = async (req, res, next) => {
  try {
    const { academicYearId } = req.params;
    const deadlines = await AcademicDeadline.findAll({
      where: { academicYearId },
      order: [['dueDate', 'ASC']]
    });

    return res.json({
      success: true,
      deadlines
    });
  } catch (error) {
    next(error);
  }
};

const createDeadline = async (req, res, next) => {
  try {
    const { academicYearId } = req.params;
    const { title, dueDate, description, status } = req.body;

    if (!title || !dueDate) {
      return res.status(400).json({
        success: false,
        message: 'Milestone/Deadline title and due date are required.'
      });
    }

    const year = await AcademicYear.findByPk(academicYearId);
    if (!year) {
      return res.status(404).json({ success: false, message: 'Academic year not found.' });
    }

    const deadline = await AcademicDeadline.create({
      academicYearId,
      title: title.trim(),
      dueDate,
      description: description ? description.trim() : null,
      status: status || 'Pending'
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create Milestone/Deadline',
      module: 'Academic Year Setup',
      details: `Added deadline "${deadline.title}" (Due: ${deadline.dueDate}) to ${year.yearName}.`
    });

    return res.status(201).json({
      success: true,
      message: 'Milestone/Deadline defined successfully.',
      deadline
    });
  } catch (error) {
    next(error);
  }
};

const updateDeadline = async (req, res, next) => {
  try {
    const { deadlineId } = req.params;
    const { title, dueDate, description, status } = req.body;

    const deadline = await AcademicDeadline.findByPk(deadlineId);
    if (!deadline) {
      return res.status(404).json({ success: false, message: 'Deadline not found.' });
    }

    if (title) deadline.title = title.trim();
    if (dueDate) deadline.dueDate = dueDate;
    if (description !== undefined) deadline.description = description ? description.trim() : null;
    if (status) deadline.status = status;

    await deadline.save();

    return res.json({
      success: true,
      message: 'Deadline updated successfully.',
      deadline
    });
  } catch (error) {
    next(error);
  }
};

const deleteDeadline = async (req, res, next) => {
  try {
    const { deadlineId } = req.params;
    const deadline = await AcademicDeadline.findByPk(deadlineId);
    if (!deadline) {
      return res.status(404).json({ success: false, message: 'Deadline not found.' });
    }

    await deadline.destroy();

    return res.json({
      success: true,
      message: 'Deadline removed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAcademicYears,
  getActiveAcademicYear,
  createAcademicYear,
  setActiveAcademicYear,
  updateAcademicYear,
  getDeadlines,
  createDeadline,
  updateDeadline,
  deleteDeadline
};
