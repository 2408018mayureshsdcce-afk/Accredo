const jwt = require('jsonwebtoken');
const { User, Role, Department, ActivityLog } = require('../models');
const { hashPassword, verifyPassword } = require('../services/passwordService');
const { getPermissionsForRole } = require('../services/rolePermissionCache');

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return secret || 'accredo_dev_only_jwt_secret_change_in_production';
};

const formatUserPayload = (user, permissions = []) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  contactNumber: user.contactNumber,
  isActive: user.isActive,
  mustChangePassword: user.mustChangePassword,
  departmentId: user.departmentId,
  roleId: user.roleId,
  role: user.role
    ? {
        id: user.role.id,
        name: user.role.name,
        description: user.role.description,
        isSystem: user.role.isSystem,
        permissions
      }
    : null,
  department: user.department
    ? {
        id: user.department.id,
        name: user.department.name,
        code: user.department.code
      }
    : null
});

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Fast indexed lookup (avoids the heavy 4-table M:N permissions JOIN on login)
    const user = await User.findOne({
      where: { email: normalizedEmail },
      attributes: [
        'id', 'fullName', 'email', 'contactNumber', 'password',
        'isActive', 'mustChangePassword', 'departmentId', 'roleId'
      ],
      include: [
        { model: Role, as: 'role', attributes: ['id', 'name', 'description', 'isSystem'] },
        { model: Department, as: 'department', attributes: ['id', 'name', 'code'] }
      ]
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact an administrator.'
      });
    }

    const { valid, needsRehash } = await verifyPassword(password, user.password);
    if (!valid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const [token, permissions] = await Promise.all([
      Promise.resolve(
        jwt.sign(
          { id: user.id, email: user.email, role: user.role?.name },
          getJwtSecret(),
          { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        )
      ),
      getPermissionsForRole(user.roleId)
    ]);

    const ipAddress = req.ip || req.connection?.remoteAddress || null;

    // Non-blocking audit log & transparent legacy bcrypt -> scrypt upgrade (does not delay login response)
    setImmediate(() => {
      ActivityLog.create({
        userId: user.id,
        action: 'User Login',
        module: 'Authentication',
        details: `${user.fullName} (${user.email}) logged in successfully.`,
        ipAddress
      }).catch((err) => console.error('[audit] Login log failed:', err.message));

      if (needsRehash) {
        hashPassword(password)
          .then((newHash) => User.update({ password: newHash }, { where: { id: user.id } }))
          .catch((err) => console.error('[auth] Background password upgrade failed:', err.message));
      }
    });

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: formatUserPayload(user, permissions)
    });
  } catch (error) {
    next(error);
  }
};

// Reuses the authenticated user already loaded by authMiddleware (eliminates duplicate DB round-trip).
const getMe = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      user: req.userProfile || req.user
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    const user = await User.findByPk(req.user.id);
    const { valid } = await verifyPassword(currentPassword, user.password);
    if (!valid) {
      return res.status(400).json({
        success: false,
        message: 'Incorrect current password.'
      });
    }

    user.password = await hashPassword(newPassword);
    user.mustChangePassword = false;
    await user.save();

    ActivityLog.create({
      userId: user.id,
      action: 'Password Changed',
      module: 'Authentication',
      details: 'User changed account password.'
    }).catch((err) => console.error('[audit] Password change log failed:', err.message));

    return res.json({
      success: true,
      message: 'Password updated successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const dismissPasswordPrompt = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (user.mustChangePassword) {
      user.mustChangePassword = false;
      await user.save();
    }
    return res.json({
      success: true,
      message: 'Keeping current password.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getMe,
  changePassword,
  dismissPasswordPrompt,
  getJwtSecret,
  formatUserPayload
};
