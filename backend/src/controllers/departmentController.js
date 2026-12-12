const { Department, User, ActivityLog } = require('../models');

const getDepartments = async (req, res, next) => {
  try {
    const departments = await Department.findAll({
      include: [
        {
          model: User,
          as: 'users',
          attributes: ['id', 'fullName', 'email', 'isActive', 'roleId']
        }
      ],
      order: [['name', 'ASC']]
    });

    const formatted = departments.map(dept => {
      const users = dept.users || [];
      const activeUsersCount = users.filter(u => u.isActive).length;
      return {
        id: dept.id,
        name: dept.name,
        code: dept.code,
        description: dept.description,
        isActive: dept.isActive,
        createdAt: dept.createdAt,
        totalUsersCount: users.length,
        activeUsersCount
      };
    });

    return res.json({
      success: true,
      departments: formatted
    });
  } catch (error) {
    next(error);
  }
};

const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Department name and unique code are required.'
      });
    }

    const existingName = await Department.findOne({ where: { name: name.trim() } });
    if (existingName) {
      return res.status(409).json({ success: false, message: 'Department with this name already exists.' });
    }

    const existingCode = await Department.findOne({ where: { code: code.trim().toUpperCase() } });
    if (existingCode) {
      return res.status(409).json({ success: false, message: 'Department code already in use.' });
    }

    const department = await Department.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description ? description.trim() : null
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create Department',
      module: 'Department Management',
      details: `Created department: ${department.name} (${department.code}).`
    });

    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department
    });
  } catch (error) {
    next(error);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, description, isActive } = req.body;

    const department = await Department.findByPk(id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    if (name && name.trim() !== department.name) {
      const clash = await Department.findOne({ where: { name: name.trim() } });
      if (clash) {
        return res.status(409).json({ success: false, message: 'Department name already exists.' });
      }
      department.name = name.trim();
    }

    if (code && code.trim().toUpperCase() !== department.code) {
      const clash = await Department.findOne({ where: { code: code.trim().toUpperCase() } });
      if (clash) {
        return res.status(409).json({ success: false, message: 'Department code already exists.' });
      }
      department.code = code.trim().toUpperCase();
    }

    if (description !== undefined) department.description = description ? description.trim() : null;
    if (isActive !== undefined) department.isActive = Boolean(isActive);

    await department.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Department',
      module: 'Department Management',
      details: `Updated department: ${department.name} (${department.code}).`
    });

    return res.json({
      success: true,
      message: 'Department updated successfully.',
      department
    });
  } catch (error) {
    next(error);
  }
};

const deleteDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const department = await Department.findByPk(id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    // Safeguard: Check if department has active users
    const activeUsersCount = await User.count({
      where: {
        departmentId: id,
        isActive: true
      }
    });

    if (activeUsersCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Deletion rejected: Department "${department.name}" contains ${activeUsersCount} active user(s). Please reassign these users to another department or deactivate them before deleting.`
      });
    }

    // Also check total users (even inactive) to avoid dangling foreign keys
    const totalUsersCount = await User.count({
      where: { departmentId: id }
    });

    if (totalUsersCount > 0) {
      // Unlink inactive users
      await User.update({ departmentId: null }, { where: { departmentId: id } });
    }

    const deptName = department.name;
    await department.destroy();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Delete Department',
      module: 'Department Management',
      details: `Deleted department: ${deptName}.`
    });

    return res.json({
      success: true,
      message: `Department "${deptName}" was deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment
};
