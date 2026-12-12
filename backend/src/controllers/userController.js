const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, Department, Role, ResponsibilityAssignment, ActivityLog } = require('../models');

// Helper to generate a secure random temporary password
const generateTempPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$';
  let pass = '';
  for (let i = 0; i < 8; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pass + '!1';
};

const getUsers = async (req, res, next) => {
  try {
    const { search, departmentId, roleId, status, page = 1, limit = 10 } = req.query;

    const where = {};

    if (search) {
      where[Op.or] = [
        { fullName: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { contactNumber: { [Op.like]: `%${search}%` } }
      ];
    }

    if (departmentId) {
      where.departmentId = departmentId;
    }

    if (roleId) {
      where.roleId = roleId;
    }

    if (status !== undefined && status !== '') {
      where.isActive = status === 'true' || status === true;
    }

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const { count, rows: users } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password'] },
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
        { model: Role, as: 'role', attributes: ['id', 'name'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit, 10),
      offset
    });

    return res.json({
      success: true,
      totalUsers: count,
      totalPages: Math.ceil(count / parseInt(limit, 10)),
      currentPage: parseInt(page, 10),
      users
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id, {
      attributes: { exclude: ['password'] },
      include: [
        { model: Department, as: 'department' },
        { model: Role, as: 'role' },
        { model: ResponsibilityAssignment, as: 'assignments' }
      ]
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { fullName, email, contactNumber, departmentId, roleId, password, autoGeneratePassword } = req.body;

    if (!fullName || !email) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email are required.'
      });
    }

    // Check email uniqueness
    const existingUser = await User.findOne({ where: { email: email.trim().toLowerCase() } });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email address already exists.'
      });
    }

    let initialPassword = password;
    let mustChangePassword = false;

    if (!initialPassword || autoGeneratePassword) {
      initialPassword = generateTempPassword();
      mustChangePassword = true;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(initialPassword, salt);

    const newUser = await User.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      contactNumber: contactNumber ? contactNumber.trim() : null,
      departmentId: departmentId || null,
      roleId: roleId || null,
      password: hashedPassword,
      isActive: true,
      mustChangePassword
    });

    const userWithDetails = await User.findByPk(newUser.id, {
      attributes: { exclude: ['password'] },
      include: [
        { model: Department, as: 'department' },
        { model: Role, as: 'role' }
      ]
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create User',
      module: 'User Management',
      details: `Created new user ${newUser.fullName} (${newUser.email}) with role ID ${roleId || 'N/A'}.`
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully.',
      user: userWithDetails,
      generatedPassword: mustChangePassword ? initialPassword : null
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { fullName, email, contactNumber, departmentId, roleId, isActive } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Check email clash
    if (email && email.trim().toLowerCase() !== user.email) {
      const clash = await User.findOne({ where: { email: email.trim().toLowerCase() } });
      if (clash) {
        return res.status(409).json({ success: false, message: 'Email is already used by another user.' });
      }
      user.email = email.trim().toLowerCase();
    }

    if (fullName) user.fullName = fullName.trim();
    if (contactNumber !== undefined) user.contactNumber = contactNumber;
    if (departmentId !== undefined) user.departmentId = departmentId || null;
    if (roleId !== undefined) user.roleId = roleId || null;
    if (isActive !== undefined) user.isActive = Boolean(isActive);

    await user.save();

    const updatedUser = await User.findByPk(id, {
      attributes: { exclude: ['password'] },
      include: [
        { model: Department, as: 'department' },
        { model: Role, as: 'role' }
      ]
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update User',
      module: 'User Management',
      details: `Updated details for ${user.fullName} (${user.email}).`
    });

    return res.json({
      success: true,
      message: 'User updated successfully.',
      user: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.id === req.user?.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own administrative account.'
      });
    }

    user.isActive = !user.isActive;
    await user.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: user.isActive ? 'Activate User' : 'Deactivate User',
      module: 'User Management',
      details: `${user.isActive ? 'Activated' : 'Deactivated'} account for ${user.fullName}.`
    });

    return res.json({
      success: true,
      message: `User account has been ${user.isActive ? 'activated' : 'deactivated'}.`,
      isActive: user.isActive
    });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.id === req.user?.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own administrative account.'
      });
    }

    // Check if user has active responsibility assignments
    const assignmentsCount = await ResponsibilityAssignment.count({
      where: { facultyId: id }
    });

    if (assignmentsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete user because they have ${assignmentsCount} active or historical responsibility assignments. Reassign or remove these responsibilities first, or deactivate the account instead.`
      });
    }

    const userName = user.fullName;
    await user.destroy();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Delete User',
      module: 'User Management',
      details: `Deleted user account: ${userName}.`
    });

    return res.json({
      success: true,
      message: `User ${userName} was deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
};

const adminResetPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const tempPassword = newPassword && newPassword.trim().length >= 6
      ? newPassword.trim()
      : generateTempPassword();

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(tempPassword, salt);
    user.mustChangePassword = true;
    await user.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Reset Password',
      module: 'User Management',
      details: `Admin initiated password reset for ${user.fullName} (${user.email}).`
    });

    return res.json({
      success: true,
      message: `Password reset initiated for ${user.fullName}. User must change this temporary password upon next login.`,
      temporaryPassword: tempPassword
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
  adminResetPassword
};
