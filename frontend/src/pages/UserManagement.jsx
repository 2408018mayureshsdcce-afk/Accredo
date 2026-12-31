import React, { useState, useEffect } from 'react';
import {
  Users,
  Building2,
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  Key,
  CheckCircle,
  XCircle,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import api from '../services/api';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Badge from '../components/common/Badge';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';

const UserManagement = () => {
  const [activeTab, setActiveTab] = useState('users'); // 'users' or 'departments'

  // Users State
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // Departments State
  const [departments, setDepartments] = useState([]);
  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false);

  // Roles lookup
  const [roles, setRoles] = useState([]);

  // Modals State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [currentUserData, setCurrentUserData] = useState({
    id: null,
    fullName: '',
    email: '',
    contactNumber: '',
    departmentId: '',
    roleId: '',
    password: '',
    autoGeneratePassword: true,
    isActive: true
  });

  // Password Reset Modal
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetTargetUser, setResetTargetUser] = useState(null);
  const [customTempPassword, setCustomTempPassword] = useState('');
  const [resetSuccessData, setResetSuccessData] = useState(null);
  const [copiedPass, setCopiedPass] = useState(false);

  // Department Modal
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [isEditingDept, setIsEditingDept] = useState(false);
  const [currentDeptData, setCurrentDeptData] = useState({
    id: null,
    name: '',
    code: '',
    description: '',
    isActive: true
  });

  // Confirm Delete Dialog
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    isDanger: true
  });

  // Notification banners
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Fetch Users
  const fetchUsers = async () => {
    try {
      setIsLoadingUsers(true);
      const params = {
        page: currentPage,
        limit: 10,
        search: search.trim() || undefined,
        departmentId: departmentFilter || undefined,
        roleId: roleFilter || undefined,
        status: statusFilter !== '' ? statusFilter : undefined
      };
      const res = await api.get('/users', { params });
      if (res.data.success) {
        setUsers(res.data.users);
        setTotalUsers(res.data.totalUsers);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to fetch users.');
    } finally {
      setIsLoadingUsers(false);
    }
  };

  // Fetch Departments
  const fetchDepartments = async () => {
    try {
      setIsLoadingDepartments(true);
      const res = await api.get('/departments');
      if (res.data.success) {
        setDepartments(res.data.departments);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingDepartments(false);
    }
  };

  // Fetch Roles
  const fetchRoles = async () => {
    try {
      const res = await api.get('/roles');
      if (res.data.success) {
        setRoles(res.data.roles);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [currentPage, departmentFilter, roleFilter, statusFilter]);

  useEffect(() => {
    fetchDepartments();
    fetchRoles();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchUsers();
  };

  // User Actions
  const handleOpenCreateUser = () => {
    setIsEditingUser(false);
    setCurrentUserData({
      id: null,
      fullName: '',
      email: '',
      contactNumber: '',
      departmentId: departments[0]?.id || '',
      roleId: roles.find((r) => r.name === 'Faculty')?.id || '',
      password: '',
      autoGeneratePassword: true,
      isActive: true
    });
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (user) => {
    setIsEditingUser(true);
    setCurrentUserData({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      contactNumber: user.contactNumber || '',
      departmentId: user.department?.id || '',
      roleId: user.role?.id || '',
      isActive: user.isActive
    });
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      if (isEditingUser) {
        const res = await api.put(`/users/${currentUserData.id}`, currentUserData);
        if (res.data.success) {
          showFeedback('success', `User ${currentUserData.fullName} updated successfully.`);
          setIsUserModalOpen(false);
          fetchUsers();
        }
      } else {
        const res = await api.post('/users', currentUserData);
        if (res.data.success) {
          setIsUserModalOpen(false);
          fetchUsers();
          if (res.data.generatedPassword) {
            setResetTargetUser(res.data.user);
            setResetSuccessData({
              temporaryPassword: res.data.generatedPassword,
              message: `User created. Please securely share the initial login credentials.`
            });
            setIsResetModalOpen(true);
          } else {
            showFeedback('success', 'User account created successfully.');
          }
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving user.');
    }
  };

  const handleToggleUserStatus = async (user) => {
    try {
      const res = await api.patch(`/users/${user.id}/toggle-status`);
      if (res.data.success) {
        showFeedback('success', res.data.message);
        fetchUsers();
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Status change failed.');
    }
  };

  const handleDeleteUser = (user) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete User Account',
      message: `Are you sure you want to permanently delete user account "${user.fullName}" (${user.email})? This action cannot be undone.`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/users/${user.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            fetchUsers();
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to delete user.');
        }
      }
    });
  };

  // Password Reset Actions
  const handleOpenResetPassword = (user) => {
    setResetTargetUser(user);
    setCustomTempPassword('');
    setResetSuccessData(null);
    setCopiedPass(false);
    setIsResetModalOpen(true);
  };

  const handleExecutePasswordReset = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/users/${resetTargetUser.id}/reset-password`, {
        newPassword: customTempPassword.trim() || undefined
      });
      if (res.data.success) {
        setResetSuccessData({
          temporaryPassword: res.data.temporaryPassword,
          message: res.data.message
        });
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Password reset failed.');
    }
  };

  const handleCopyPassword = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedPass(true);
    setTimeout(() => setCopiedPass(false), 2000);
  };

  // Department Actions
  const handleOpenCreateDept = () => {
    setIsEditingDept(false);
    setCurrentDeptData({
      id: null,
      name: '',
      code: '',
      description: '',
      isActive: true
    });
    setIsDeptModalOpen(true);
  };

  const handleOpenEditDept = (dept) => {
    setIsEditingDept(true);
    setCurrentDeptData({
      id: dept.id,
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      isActive: dept.isActive
    });
    setIsDeptModalOpen(true);
  };

  const handleSaveDepartment = async (e) => {
    e.preventDefault();
    try {
      if (isEditingDept) {
        const res = await api.put(`/departments/${currentDeptData.id}`, currentDeptData);
        if (res.data.success) {
          showFeedback('success', `Department "${currentDeptData.name}" updated successfully.`);
          setIsDeptModalOpen(false);
          fetchDepartments();
        }
      } else {
        const res = await api.post('/departments', currentDeptData);
        if (res.data.success) {
          showFeedback('success', `Department "${currentDeptData.name}" created successfully.`);
          setIsDeptModalOpen(false);
          fetchDepartments();
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving department.');
    }
  };

  const handleDeleteDepartment = (dept) => {
    if (dept.activeUsersCount > 0) {
      showFeedback(
        'error',
        `Cannot delete: Department "${dept.name}" currently contains ${dept.activeUsersCount} active user(s). Reassign them first.`
      );
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Delete Department',
      message: `Are you sure you want to delete department "${dept.name}" (${dept.code})?`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/departments/${dept.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            fetchDepartments();
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to delete department.');
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Alert Feedback Banner */}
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
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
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

      {/* Tabs navigation */}
      <div className="flex items-center justify-between border-b border-brand-border bg-white px-6 pt-3 rounded-t-xl shadow-sm">
        <div className="flex space-x-6">
          <button
            onClick={() => setActiveTab('users')}
            className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
              activeTab === 'users'
                ? 'border-brand-cyan text-brand-cyan'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Institutional Users ({totalUsers})</span>
          </button>
          <button
            onClick={() => setActiveTab('departments')}
            className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
              activeTab === 'departments'
                ? 'border-brand-cyan text-brand-cyan'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Departments ({departments.length})</span>
          </button>
        </div>

        {activeTab === 'users' ? (
          <button
            onClick={handleOpenCreateUser}
            className="mb-2 px-3.5 py-1.5 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add User</span>
          </button>
        ) : (
          <button
            onClick={handleOpenCreateDept}
            className="mb-2 px-3.5 py-1.5 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Department</span>
          </button>
        )}
      </div>

      {/* TAB 1: USERS MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-b-xl border border-t-0 border-brand-border shadow-sm">
          {/* Filters Bar */}
          <div className="p-4 border-b border-brand-border flex flex-col md:flex-row gap-3 items-center justify-between bg-slate-50/50">
            <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
              <input
                type="text"
                placeholder="Search by name, email, or contact..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </form>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              {/* Department Filter */}
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>

              {/* Role Filter */}
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20"
              >
                <option value="">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20"
              >
                <option value="">All Statuses</option>
                <option value="true">Active</option>
                <option value="false">Deactivated</option>
              </select>

              {(search || departmentFilter || roleFilter || statusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDepartmentFilter('');
                    setRoleFilter('');
                    setStatusFilter('');
                    setCurrentPage(1);
                  }}
                  className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-brand-cyan"
                  title="Reset Filters"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Users Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/60 border-b border-brand-border text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Full Name & Email</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoadingUsers ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">
                      Loading users list...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan="6">
                      <EmptyState
                        title="No users found"
                        description="Try adjusting your filter or search terms."
                      />
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-700">{u.fullName}</div>
                        <div className="text-[11px] text-brand-muted">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                        {u.contactNumber || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800">
                          {u.department ? `${u.department.name} (${u.department.code})` : 'Unassigned'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-50 text-brand-cyan border border-cyan-100">
                          {u.role ? u.role.name : 'No Role'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleToggleUserStatus(u)}
                          title={`Click to ${u.isActive ? 'deactivate' : 'activate'}`}
                          className="focus:outline-none"
                        >
                          <Badge variant={u.isActive ? 'Active' : 'Inactive'}>
                            {u.isActive ? 'Active' : 'Deactivated'}
                          </Badge>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => handleOpenResetPassword(u)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Reset Temporary Password"
                          >
                            <Key className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEditUser(u)}
                            className="p-1.5 text-slate-400 hover:text-brand-cyan hover:bg-cyan-50 rounded-lg transition-colors"
                            title="Edit User Information"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalUsers}
            pageSize={10}
            onPageChange={(page) => setCurrentPage(page)}
          />
        </div>
      )}

      {/* TAB 2: DEPARTMENTS MANAGEMENT */}
      {activeTab === 'departments' && (
        <div className="bg-white rounded-b-xl border border-t-0 border-brand-border shadow-sm p-6">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-700">
              Institutional Academic & Administrative Departments
            </h2>
            <p className="text-xs text-brand-muted">
              Departments categorize faculty members, NAAC responsibility assignments, and evidentiary documents.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/60 border-b border-brand-border text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Department Name</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-center">Active Users</th>
                  <th className="py-3 px-4 text-center">Total Staff</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoadingDepartments ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">
                      Loading departments...
                    </td>
                  </tr>
                ) : departments.length === 0 ? (
                  <tr>
                    <td colSpan="6">
                      <EmptyState
                        icon={Building2}
                        title="No departments found"
                        description="Add your first institutional department above."
                      />
                    </td>
                  </tr>
                ) : (
                  departments.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/40 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {d.name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold text-[11px]">
                          {d.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate">
                        {d.description || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-emerald-700">
                        {d.activeUsersCount}
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium text-slate-600">
                        {d.totalUsersCount}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => handleOpenEditDept(d)}
                            className="p-1.5 text-slate-400 hover:text-brand-cyan hover:bg-cyan-50 rounded-lg transition-colors"
                            title="Edit Department"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteDepartment(d)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              d.activeUsersCount > 0
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                            }`}
                            title={
                              d.activeUsersCount > 0
                                ? 'Cannot delete: Contains active users'
                                : 'Delete Department'
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Create / Edit User */}
      <Modal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        title={isEditingUser ? 'Edit User Account' : 'Create New Institutional User'}
        subtitle="Configure faculty or staff member details and system privileges."
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={currentUserData.fullName}
                onChange={(e) => setCurrentUserData({ ...currentUserData, fullName: e.target.value })}
                placeholder="e.g. Dr. Ramesh Kumar"
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institutional Email *
              </label>
              <input
                type="email"
                required
                value={currentUserData.email}
                onChange={(e) => setCurrentUserData({ ...currentUserData, email: e.target.value })}
                placeholder="e.g. r.kumar@accredo.edu"
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Number
              </label>
              <input
                type="text"
                value={currentUserData.contactNumber}
                onChange={(e) => setCurrentUserData({ ...currentUserData, contactNumber: e.target.value })}
                placeholder="+91 98765 00000"
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department
              </label>
              <select
                value={currentUserData.departmentId}
                onChange={(e) => setCurrentUserData({ ...currentUserData, departmentId: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Role *
              </label>
              <select
                required
                value={currentUserData.roleId}
                onChange={(e) => setCurrentUserData({ ...currentUserData, roleId: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Select Role</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            {isEditingUser && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Status
                </label>
                <select
                  value={currentUserData.isActive}
                  onChange={(e) => setCurrentUserData({ ...currentUserData, isActive: e.target.value === 'true' })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
                >
                  <option value="true">Active</option>
                  <option value="false">Deactivated</option>
                </select>
              </div>
            )}
          </div>

          {!isEditingUser && (
            <div className="pt-2 border-t border-brand-border">
              <label className="flex items-center space-x-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={currentUserData.autoGeneratePassword}
                  onChange={(e) =>
                    setCurrentUserData({
                      ...currentUserData,
                      autoGeneratePassword: e.target.checked
                    })
                  }
                  className="rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan"
                />
                <span>Automatically generate secure temporary password</span>
              </label>

              {!currentUserData.autoGeneratePassword && (
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={currentUserData.password}
                    onChange={(e) =>
                      setCurrentUserData({ ...currentUserData, password: e.target.value })
                    }
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsUserModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Password Reset */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title="Administrative Password Reset"
        subtitle={`Initiate a secure password reset for ${resetTargetUser?.fullName}`}
        maxWidth="max-w-md"
      >
        {resetSuccessData ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
              <p className="font-semibold">{resetSuccessData.message}</p>
              <p className="mt-1 text-emerald-600">
                The user will be asked if they want to change this temporary password upon their next login.
              </p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Temporary Password
              </span>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-slate-700 select-all">
                  {resetSuccessData.temporaryPassword}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyPassword(resetSuccessData.temporaryPassword)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-xs font-semibold text-slate-700 flex items-center space-x-1"
                >
                  {copiedPass ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedPass ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleExecutePasswordReset} className="space-y-4">
            <p className="text-xs text-slate-600">
              In accordance with security standards, existing passwords are never displayed. A new temporary password will be assigned.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Temporary Password (Optional)
              </label>
              <input
                type="text"
                value={customTempPassword}
                onChange={(e) => setCustomTempPassword(e.target.value)}
                placeholder="Leave blank to auto-generate a secure password"
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                If provided, must be at least 6 characters.
              </span>
            </div>

            <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors"
              >
                Generate & Reset
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: Create / Edit Department */}
      <Modal
        isOpen={isDeptModalOpen}
        onClose={() => setIsDeptModalOpen(false)}
        title={isEditingDept ? 'Edit Department' : 'Create New Department'}
        subtitle="Maintain academic and organizational units of the institution."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveDepartment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name *
            </label>
            <input
              type="text"
              required
              value={currentDeptData.name}
              onChange={(e) => setCurrentDeptData({ ...currentDeptData, name: e.target.value })}
              placeholder="e.g. Electrical & Electronics Engineering"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Code *
            </label>
            <input
              type="text"
              required
              value={currentDeptData.code}
              onChange={(e) => setCurrentDeptData({ ...currentDeptData, code: e.target.value.toUpperCase() })}
              placeholder="e.g. EEE"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border uppercase font-mono focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              value={currentDeptData.description}
              onChange={(e) => setCurrentDeptData({ ...currentDeptData, description: e.target.value })}
              placeholder="Brief overview or scope of department..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsDeptModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingDept ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        isDanger={confirmDialog.isDanger}
      />
    </div>
  );
};

export default UserManagement;
