// Role guard for the workflow modules (Faculty, HOD, IQAC, Principal).
// Roles are matched by name, case-insensitively, the same way rbacMiddleware does for Admin.
const requireRole = (...allowedRoles) => {
  const allowed = allowedRoles.map((r) => r.toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    const roleName = (req.user.role?.name || '').toLowerCase();
    if (allowed.includes(roleName)) return next();
    return res.status(403).json({
      success: false,
      message: `Access denied. This area is restricted to: ${allowedRoles.join(', ')}.`
    });
  };
};

module.exports = { requireRole };
