// RBAC Middleware

const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const roleName = req.user.role ? req.user.role.name : '';
  if (roleName.toLowerCase() === 'admin' || roleName.toLowerCase() === 'administrator') {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Access denied. Administrative privileges required.'
  });
};

const checkPermission = (moduleName, requiredAction) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const role = req.user.role;
    if (!role) {
      return res.status(403).json({ success: false, message: 'Access denied. No role assigned.' });
    }

    // Admin has superuser access to all modules and actions
    if (role.name.toLowerCase() === 'admin' || role.name.toLowerCase() === 'administrator') {
      return next();
    }

    const permissions = role.permissions || [];
    const hasPerm = permissions.some(p => {
      const isSameModule = p.module.toLowerCase() === moduleName.toLowerCase();
      const isSameAction = p.action.toLowerCase() === requiredAction.toLowerCase() || p.action.toLowerCase() === 'manage';
      return isSameModule && isSameAction;
    });

    if (hasPerm) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Access denied. Insufficient permissions for [${requiredAction}] on [${moduleName}].`
    });
  };
};

module.exports = {
  requireAdmin,
  checkPermission
};
