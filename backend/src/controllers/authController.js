const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Role, Department, Permission, ActivityLog } = require('../models');

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.'
      });
    }

    const user = await User.findOne({
      where: { email: email.trim().toLowerCase() },
      include: [
        {
          model: Role,
          as: 'role',
          include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }]
        },
        {
          model: Department,
          as: 'department'
        }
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

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role?.name },
      process.env.JWT_SECRET || 'accredo_super_secret_jwt_key_2026_institutional_quality',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Record login activity
    await ActivityLog.create({
      userId: user.id,
      action: 'User Login',
      module: 'Authentication',
      details: `${user.fullName} (${user.email}) logged in successfully.`,
      ipAddress: req.ip || req.connection.remoteAddress
    });

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        contactNumber: user.contactNumber,
        mustChangePassword: user.mustChangePassword,
        role: user.role,
        department: user.department
      }
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Role,
          as: 'role',
          include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }]
        },
        {
          model: Department,
          as: 'department'
        }
      ]
    });

    return res.json({
      success: true,
      user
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
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Incorrect current password.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.mustChangePassword = false;
    await user.save();

    await ActivityLog.create({
      userId: user.id,
      action: 'Password Changed',
      module: 'Authentication',
      details: `User changed account password.`
    });

    return res.json({
      success: true,
      message: 'Password updated successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getMe,
  changePassword
};
