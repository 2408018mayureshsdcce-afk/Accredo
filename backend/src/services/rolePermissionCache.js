const { Role, Permission } = require('../models');

/**
 * Lightweight TTL cache for Role -> Permissions mapping.
 * Eliminates the heavy 4-table M:N JOIN (users -> roles -> role_permissions -> permissions)
 * on every login and every authenticated API request.
 * Automatically invalidated whenever role permissions are modified.
 */

const CACHE_TTL_MS = 60 * 1000;
let cachedAt = 0;
let permissionsByRoleId = new Map();
let inflight = null;

const refreshCache = async () => {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const roles = await Role.findAll({
        attributes: ['id', 'name'],
        include: [
          {
            model: Permission,
            as: 'permissions',
            attributes: ['id', 'module', 'action', 'description'],
            through: { attributes: [] }
          }
        ]
      });
      const next = new Map();
      for (const r of roles) {
        next.set(
          r.id,
          (r.permissions || []).map((p) => ({
            id: p.id,
            module: p.module,
            action: p.action,
            description: p.description
          }))
        );
      }
      permissionsByRoleId = next;
      cachedAt = Date.now();
      return permissionsByRoleId;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
};

const getPermissionsForRole = async (roleId) => {
  if (!roleId) return [];
  if (Date.now() - cachedAt > CACHE_TTL_MS || permissionsByRoleId.size === 0) {
    await refreshCache();
  }
  return permissionsByRoleId.get(roleId) || [];
};

const invalidateRolePermissionsCache = () => {
  cachedAt = 0;
  permissionsByRoleId = new Map();
};

module.exports = {
  getPermissionsForRole,
  invalidateRolePermissionsCache
};
