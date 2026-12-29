const jwt = require('jsonwebtoken');
const { User, Role, Department } = require('../models');
const { getPermissionsForRole } = require('../services/rolePermissionCache');
const { getJwtSecret, formatUserPayload } = require('../controllers/authController');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. No token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());

    // Fast PK lookup without the heavy 4-table M:N permissions JOIN; permissions come from TTL cache.
    const user = await User.findByPk(decoded.id, {
      attributes: [
        'id', 'fullName', 'email', 'contactNumber',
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
        message: 'Invalid session. User not found.'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated. Contact system administrator.'
      });
    }

    const permissions = await getPermissionsForRole(user.roleId);
    if (user.role) {
      user.role.setDataValue('permissions', permissions);
    }

    req.user = user;
    req.userProfile = formatUserPayload(user, permissions);
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

module.exports = authMiddleware;
