const { Role, Permission, RolePermission, User, ActivityLog } = require('../models');
const { SYSTEM_MODULES, PERMISSIONS } = require('../config/constants');
const { invalidateRolePermissionsCache } = require('../services/rolePermissionCache');

const getRoles = async (req, res, next) => {
  try {
    const roles = await Role.findAll({
      include: [
        {
          model: Permission,
          as: 'permissions',
          through: { attributes: [] }
        },
        {
          model: User,
          as: 'users',
          attributes: ['id', 'fullName', 'email', 'isActive']
        }
      ],
      order: [['id', 'ASC']]
    });

    const formatted = roles.map(r => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      usersCount: r.users ? r.users.length : 0,
      users: r.users || [],
      permissions: r.permissions || []
    }));

    return res.json({
      success: true,
      roles: formatted
    });
  } catch (error) {
    next(error);
  }
};

const getAllPermissions = async (req, res, next) => {
  try {
    const permissions = await Permission.findAll({
      order: [['module', 'ASC'], ['id', 'ASC']]
    });

    // Group by module
    const grouped = {};
    for (const p of permissions) {
      if (!grouped[p.module]) {
        grouped[p.module] = [];
      }
      grouped[p.module].push(p);
    }

    return res.json({
      success: true,
      permissions,
      groupedByModule: grouped,
      availableModules: SYSTEM_MODULES,
      availableActions: PERMISSIONS
    });
  } catch (error) {
    next(error);
  }
};

const updateRolePermissions = async (req, res, next) => {
  try {
    const { roleId } = req.params;
    const { permissionIds } = req.body; // array of permission IDs

    const role = await Role.findByPk(roleId);
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found.' });
    }

    if (role.name.toLowerCase() === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Admin permissions are immutable as the master administrative role.'
      });
    }

    // Clear existing associations
    await RolePermission.destroy({ where: { roleId } });

    // Insert new permissions
    if (Array.isArray(permissionIds) && permissionIds.length > 0) {
      const records = permissionIds.map(pid => ({
        roleId: parseInt(roleId, 10),
        permissionId: parseInt(pid, 10)
      }));
      await RolePermission.bulkCreate(records);
    }

    invalidateRolePermissionsCache();

    const updatedRole = await Role.findByPk(roleId, {
      include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }]
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Role Permissions',
      module: 'Roles & Permissions',
      details: `Updated permission matrix for role: ${role.name} (${permissionIds ? permissionIds.length : 0} permissions).`
    });

    return res.json({
      success: true,
      message: `Permissions updated successfully for role "${role.name}".`,
      role: updatedRole
    });
  } catch (error) {
    next(error);
  }
};

const assignUserRole = async (req, res, next) => {
  try {
    const { userId, roleId } = req.body;

    if (!userId || !roleId) {
      return res.status(400).json({
        success: false,
        message: 'User ID and Role ID are required.'
      });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const role = await Role.findByPk(roleId);
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found.' });
    }

    user.roleId = roleId;
    await user.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Assign Role',
      module: 'Roles & Permissions',
      details: `Assigned role "${role.name}" to user ${user.fullName}.`
    });

    return res.json({
      success: true,
      message: `Role "${role.name}" successfully assigned to ${user.fullName}.`,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        roleId: user.roleId,
        roleName: role.name
      }
    });
  } catch (error) {
    next(error);
  }
};

const createRole = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Role name is required.' });
    }

    const existing = await Role.findOne({ where: { name: name.trim() } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A role with this name already exists.' });
    }

    const role = await Role.create({
      name: name.trim(),
      description: description ? description.trim() : null,
      isSystem: false
    });

    invalidateRolePermissionsCache();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create Custom Role',
      module: 'Roles & Permissions',
      details: `Created custom role: ${role.name}.`
    });

    return res.status(201).json({
      success: true,
      message: `Role "${role.name}" created successfully.`,
      role
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRoles,
  getAllPermissions,
  updateRolePermissions,
  assignUserRole,
  createRole
};
