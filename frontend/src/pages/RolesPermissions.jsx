import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  Check,
  Save,
  Plus,
  AlertCircle,
  CheckCircle2,
  Lock,
  UserCheck
} from 'lucide-react';
import api from '../services/api';
import Modal from '../components/common/Modal';
import Badge from '../components/common/Badge';

const RolesPermissions = () => {
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [allPermissions, setAllPermissions] = useState([]);
  const [groupedPermissions, setGroupedPermissions] = useState({});
  const [availableModules, setAvailableModules] = useState([]);
  const [availableActions, setAvailableActions] = useState([]);
  const [selectedPermIds, setSelectedPermIds] = useState(new Set());

  // Quick User Role Reassignment
  const [usersList, setUsersList] = useState([]);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [reassignUserId, setReassignUserId] = useState('');
  const [reassignRoleId, setReassignRoleId] = useState('');

  // Add Custom Role Modal
  const [isCustomRoleModalOpen, setIsCustomRoleModalOpen] = useState(false);
  const [customRoleName, setCustomRoleName] = useState('');
  const [customRoleDescription, setCustomRoleDescription] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  const fetchRolesAndPermissions = async () => {
    try {
      setIsLoading(true);
      const [rolesRes, permsRes] = await Promise.all([
        api.get('/roles'),
        api.get('/roles/permissions')
      ]);

      if (rolesRes.data.success && permsRes.data.success) {
        setRoles(rolesRes.data.roles);
        setAllPermissions(permsRes.data.permissions);
        setGroupedPermissions(permsRes.data.groupedByModule || {});
        setAvailableModules(permsRes.data.availableModules || []);
        setAvailableActions(permsRes.data.availableActions || []);

        // Pick first non-admin role or admin
        const initialRole = rolesRes.data.roles.find((r) => r.name === 'IQAC Coordinator') || rolesRes.data.roles[0];
        if (initialRole) {
          selectRole(initialRole);
        }
      }
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to load roles and permission configurations.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users?limit=100');
      if (res.data.success) {
        setUsersList(res.data.users || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchRolesAndPermissions();
    fetchUsers();
  }, []);

  const selectRole = (role) => {
    setSelectedRole(role);
    const permIds = new Set((role.permissions || []).map((p) => p.id));
    setSelectedPermIds(permIds);
  };

  const togglePermission = (permId) => {
    if (!selectedRole || selectedRole.name.toLowerCase() === 'admin') return;

    setSelectedPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) {
        next.delete(permId);
      } else {
        next.add(permId);
      }
      return next;
    });
  };

  const handleSelectAllModule = (moduleName, isSelectAll) => {
    if (!selectedRole || selectedRole.name.toLowerCase() === 'admin') return;

    const modulePerms = groupedPermissions[moduleName] || [];
    setSelectedPermIds((prev) => {
      const next = new Set(prev);
      modulePerms.forEach((p) => {
        if (isSelectAll) next.add(p.id);
        else next.delete(p.id);
      });
      return next;
    });
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    try {
      setIsSaving(true);
      const res = await api.put(`/roles/${selectedRole.id}/permissions`, {
        permissionIds: Array.from(selectedPermIds)
      });
      if (res.data.success) {
        showFeedback('success', res.data.message);
        // Refresh role list
        const rolesRes = await api.get('/roles');
        if (rolesRes.data.success) {
          setRoles(rolesRes.data.roles);
          const updated = rolesRes.data.roles.find((r) => r.id === selectedRole.id);
          if (updated) setSelectedRole(updated);
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssignUserRole = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/roles/assign-user', {
        userId: reassignUserId,
        roleId: reassignRoleId
      });
      if (res.data.success) {
        showFeedback('success', res.data.message);
        setIsAssignModalOpen(false);
        fetchRolesAndPermissions();
        fetchUsers();
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to assign role.');
    }
  };

  const handleCreateCustomRole = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/roles', {
        name: customRoleName,
        description: customRoleDescription
      });
      if (res.data.success) {
        showFeedback('success', res.data.message);
        setIsCustomRoleModalOpen(false);
        setCustomRoleName('');
        setCustomRoleDescription('');
        fetchRolesAndPermissions();
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to create role.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-brand-muted">Loading access control matrix...</p>
        </div>
      </div>
    );
  }

  const isAdminRole = selectedRole?.name.toLowerCase() === 'admin';

  return (
    <div className="space-y-6">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between shadow-sm border ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback({ type: '', message: '' })}
            className="text-slate-400 hover:text-slate-600 text-sm ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Grid: Left Roles Selector, Right Permissions Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Roles List */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-brand-border mb-3">
              <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                System Roles ({roles.length})
              </h2>
              <button
                onClick={() => setIsCustomRoleModalOpen(true)}
                className="text-[11px] font-semibold text-brand-cyan hover:text-brand-cyanHover flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Custom Role</span>
              </button>
            </div>

            <div className="space-y-2">
              {roles.map((r) => {
                const isSelected = selectedRole?.id === r.id;
                return (
                  <div
                    key={r.id}
                    onClick={() => selectRole(r)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-50/70 border-brand-cyan ring-1 ring-brand-cyan shadow-sm'
                        : 'bg-white border-brand-border hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-slate-900">{r.name}</span>
                        {r.isSystem && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 bg-slate-100 text-slate-600 rounded">
                            System
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-brand-muted">
                        {r.usersCount} users
                      </span>
                    </div>
                    <p className="text-[11px] text-brand-muted mt-1 leading-snug line-clamp-2">
                      {r.description || 'Custom institutional role.'}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-brand-border">
              <button
                onClick={() => {
                  setReassignUserId(usersList[0]?.id || '');
                  setReassignRoleId(selectedRole?.id || roles[0]?.id || '');
                  setIsAssignModalOpen(true);
                }}
                className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5"
              >
                <UserCheck className="w-4 h-4 text-slate-600" />
                <span>Assign User to Role</span>
              </button>
            </div>
          </div>

          {/* Users assigned to selected role */}
          {selectedRole && (
            <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Users Assigned as "{selectedRole.name}"
              </h3>
              <p className="text-[11px] text-brand-muted mb-3">
                List of faculty and personnel operating under this permission profile.
              </p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {(selectedRole.users || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No users currently assigned to this role.</p>
                ) : (
                  selectedRole.users.map((u) => (
                    <div
                      key={u.id}
                      className="p-2 rounded-lg bg-slate-50 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-700">{u.fullName}</p>
                        <p className="text-[10px] text-brand-muted">{u.email}</p>
                      </div>
                      <Badge variant={u.isActive ? 'Active' : 'Inactive'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Permission Matrix */}
        <div className="lg:col-span-8">
          <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden">
            {/* Matrix Header */}
            <div className="p-5 border-b border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-sm font-semibold text-slate-700">
                    Role-Permission Matrix:
                  </h2>
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-cyan-100 text-cyan-800">
                    {selectedRole?.name}
                  </span>
                </div>
                <p className="text-xs text-brand-muted mt-0.5">
                  {isAdminRole
                    ? 'The Administrator role has permanent universal access across all modules.'
                    : 'Check or uncheck permissions to grant or revoke institutional access rights.'}
                </p>
              </div>

              {!isAdminRole && (
                <button
                  onClick={handleSavePermissions}
                  disabled={isSaving}
                  className="px-4 py-2 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Saving...' : 'Save Permissions'}</span>
                </button>
              )}
            </div>

            {/* Matrix Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/60 border-b border-brand-border text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Module Name</th>
                    {availableActions.map((action) => (
                      <th key={action} className="py-3 px-3 text-center">
                        {action}
                      </th>
                    ))}
                    {!isAdminRole && <th className="py-3 px-4 text-right">Quick Select</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {availableModules.map((moduleName) => {
                    const modulePerms = groupedPermissions[moduleName] || [];
                    const allSelectedForModule =
                      modulePerms.length > 0 &&
                      modulePerms.every((p) => selectedPermIds.has(p.id));

                    return (
                      <tr key={moduleName} className="hover:bg-slate-50/40 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-slate-700">
                          {moduleName}
                        </td>

                        {availableActions.map((action) => {
                          const perm = modulePerms.find(
                            (p) => p.action.toLowerCase() === action.toLowerCase()
                          );
                          const isChecked = perm ? selectedPermIds.has(perm.id) : false;

                          return (
                            <td key={action} className="py-3.5 px-3 text-center">
                              {perm ? (
                                <label className="inline-flex items-center justify-center cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={isChecked || isAdminRole}
                                    disabled={isAdminRole}
                                    onChange={() => togglePermission(perm.id)}
                                    className="w-4 h-4 rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                                  />
                                </label>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}

                        {!isAdminRole && (
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectAllModule(moduleName, !allSelectedForModule)
                              }
                              className="text-[11px] font-semibold text-brand-cyan hover:underline"
                            >
                              {allSelectedForModule ? 'Deselect All' : 'Select All'}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Matrix Footer Notes */}
            <div className="p-4 bg-slate-50 border-t border-brand-border text-[11px] text-slate-500 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-brand-cyan" />
                <span>
                  Configured permissions are verified by backend RBAC middleware on every API endpoint.
                </span>
              </div>
              <span className="font-semibold text-slate-700">
                {selectedPermIds.size} Permissions Granted
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: Assign User to Role */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title="Assign Role to User"
        subtitle="Update the assigned security role and operational privileges for an institutional user."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignUserRole} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select User *
            </label>
            <select
              required
              value={reassignUserId}
              onChange={(e) => setReassignUserId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              {usersList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email}) - Current: {u.role?.name || 'None'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Assigned Role *
            </label>
            <select
              required
              value={reassignRoleId}
              onChange={(e) => setReassignRoleId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsAssignModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              Apply Role
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Create Custom Role */}
      <Modal
        isOpen={isCustomRoleModalOpen}
        onClose={() => setIsCustomRoleModalOpen(false)}
        title="Create Custom Institutional Role"
        subtitle="Define a new role tailored to your institution's governance hierarchy."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateCustomRole} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Role Name *
            </label>
            <input
              type="text"
              required
              value={customRoleName}
              onChange={(e) => setCustomRoleName(e.target.value)}
              placeholder="e.g. Dean of Academic Affairs"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              value={customRoleDescription}
              onChange={(e) => setCustomRoleDescription(e.target.value)}
              placeholder="Scope of responsibilities and authorization levels..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsCustomRoleModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              Create Role
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default RolesPermissions;
