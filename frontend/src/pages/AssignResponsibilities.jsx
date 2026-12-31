import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  Plus,
  Search,
  Filter,
  Calendar,
  Clock,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Layers,
  Building2,
  RefreshCw,
  CheckSquare,
  AlertTriangle
} from 'lucide-react';
import api from '../services/api';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Badge from '../components/common/Badge';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';

const AssignResponsibilities = () => {
  const [assignments, setAssignments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);

  // Filters
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [academicYearFilter, setAcademicYearFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [criterionFilter, setCriterionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Dropdown reference data
  const [academicYears, setAcademicYears] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [facultyUsers, setFacultyUsers] = useState([]);
  const [criteria, setCriteria] = useState([]);

  // Assignment Modal
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [assignForm, setAssignForm] = useState({
    id: null,
    academicYearId: '',
    departmentId: '',
    facultyIds: [], // array for multi-select
    facultyId: '',
    criterionId: '',
    keyIndicatorId: '',
    metricId: '',
    responsibilityType: 'Activity Report', // or 'Key Metric Indicator'
    activityTitle: '',
    instructions: '',
    submissionDeadline: ''
  });

  // Filtered dropdowns for modal
  const [modalKIs, setModalKIs] = useState([]);
  const [modalMetrics, setModalMetrics] = useState([]);

  // Status Update Modal
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [statusTargetAssignment, setStatusTargetAssignment] = useState(null);
  const [newStatus, setNewStatus] = useState('In Progress');
  const [completionRemarks, setCompletionRemarks] = useState('');

  // Confirm Delete
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    isDanger: true
  });

  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Fetch Lookups
  const fetchReferenceData = async () => {
    try {
      const [yearsRes, deptsRes, usersRes, criteriaRes] = await Promise.all([
        api.get('/academic-years'),
        api.get('/departments'),
        api.get('/users?limit=100'),
        api.get('/naac/hierarchy')
      ]);

      if (yearsRes.data.success) {
        setAcademicYears(yearsRes.data.academicYears || []);
        const active = (yearsRes.data.academicYears || []).find((y) => y.isActive);
        if (active) setAcademicYearFilter(active.id);
      }
      if (deptsRes.data.success) {
        setDepartments(deptsRes.data.departments || []);
      }
      if (usersRes.data.success) {
        setFacultyUsers(usersRes.data.users || []);
      }
      if (criteriaRes.data.success) {
        setCriteria(criteriaRes.data.criteria || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch Assignments
  const fetchAssignments = async () => {
    try {
      setIsLoading(true);
      const params = {
        page: currentPage,
        limit: 10,
        search: appliedSearch.trim() || undefined,
        academicYearId: academicYearFilter || undefined,
        departmentId: departmentFilter || undefined,
        criterionId: criterionFilter || undefined,
        status: statusFilter || undefined,
        responsibilityType: typeFilter || undefined
      };
      const res = await api.get('/responsibilities', { params });
      if (res.data.success) {
        setAssignments(res.data.assignments || []);
        setTotalCount(res.data.totalCount || 0);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to fetch responsibility tracking records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReferenceData();
  }, []);

  useEffect(() => {
    fetchAssignments();
  }, [currentPage, appliedSearch, academicYearFilter, departmentFilter, criterionFilter, statusFilter, typeFilter]);

  // Dynamic KIs and Metrics cascading in modal
  useEffect(() => {
    if (!assignForm.criterionId) {
      setModalKIs([]);
      setModalMetrics([]);
      return;
    }
    const foundCrit = criteria.find((c) => c.id === parseInt(assignForm.criterionId, 10));
    const kis = foundCrit?.keyIndicators || [];
    setModalKIs(kis);

    if (assignForm.keyIndicatorId) {
      const foundKI = kis.find((k) => k.id === parseInt(assignForm.keyIndicatorId, 10));
      setModalMetrics(foundKI?.metrics || []);
    } else {
      setModalMetrics([]);
    }
  }, [assignForm.criterionId, assignForm.keyIndicatorId, criteria]);

  // Open Create Modal
  const handleOpenAssignModal = (type = 'Activity Report') => {
    setIsEditing(false);
    const activeYear = academicYears.find((y) => y.isActive) || academicYears[0];
    const defaultDept = departments[0]?.id || '';
    const defaultCrit = criteria[0]?.id || '';

    // Tomorrow's date default
    const d = new Date();
    d.setDate(d.getDate() + 30);
    const defaultDeadline = d.toISOString().split('T')[0];

    setAssignForm({
      id: null,
      academicYearId: activeYear?.id || '',
      departmentId: defaultDept,
      facultyIds: [],
      facultyId: '',
      criterionId: defaultCrit,
      keyIndicatorId: '',
      metricId: '',
      responsibilityType: type,
      activityTitle: '',
      instructions: '',
      submissionDeadline: defaultDeadline
    });
    setIsAssignModalOpen(true);
  };

  const handleOpenEditAssignment = (assignment) => {
    setIsEditing(true);
    setAssignForm({
      id: assignment.id,
      academicYearId: assignment.academicYearId,
      departmentId: assignment.departmentId,
      facultyIds: [assignment.facultyId],
      facultyId: assignment.facultyId,
      criterionId: assignment.criterionId,
      keyIndicatorId: assignment.keyIndicatorId || '',
      metricId: assignment.metricId || '',
      responsibilityType: assignment.responsibilityType,
      activityTitle: assignment.activityTitle || '',
      instructions: assignment.instructions || '',
      submissionDeadline: assignment.submissionDeadline
    });
    setIsAssignModalOpen(true);
  };

  const handleFacultyCheckboxChange = (userId) => {
    setAssignForm((prev) => {
      const exists = prev.facultyIds.includes(userId);
      const newIds = exists ? prev.facultyIds.filter((id) => id !== userId) : [...prev.facultyIds, userId];
      return { ...prev, facultyIds: newIds, facultyId: newIds[0] || '' };
    });
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    try {
      if (isEditing) {
        const res = await api.put(`/responsibilities/${assignForm.id}`, {
          academicYearId: assignForm.academicYearId,
          departmentId: assignForm.departmentId,
          facultyId: assignForm.facultyIds[0] || assignForm.facultyId,
          criterionId: assignForm.criterionId,
          keyIndicatorId: assignForm.keyIndicatorId || null,
          metricId: assignForm.metricId || null,
          responsibilityType: assignForm.responsibilityType,
          activityTitle: assignForm.activityTitle,
          instructions: assignForm.instructions,
          submissionDeadline: assignForm.submissionDeadline
        });
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsAssignModalOpen(false);
          fetchAssignments();
        }
      } else {
        const res = await api.post('/responsibilities', assignForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsAssignModalOpen(false);
          fetchAssignments();
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving responsibility assignment.');
    }
  };

  // Status Update Handlers
  const handleOpenStatusModal = (assignment) => {
    setStatusTargetAssignment(assignment);
    setNewStatus(assignment.status);
    setCompletionRemarks(assignment.completionRemarks || '');
    setIsStatusModalOpen(true);
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch(`/responsibilities/${statusTargetAssignment.id}/status`, {
        status: newStatus,
        completionRemarks: completionRemarks.trim() || undefined
      });
      if (res.data.success) {
        showFeedback('success', res.data.message);
        setIsStatusModalOpen(false);
        fetchAssignments();
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update status.');
    }
  };

  // Delete Handler
  const handleDeleteAssignment = (assignment) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Remove Responsibility Assignment',
      message: `Are you sure you want to remove the responsibility "${assignment.activityTitle || assignment.responsibilityType}" assigned to ${assignment.faculty?.fullName}?`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/responsibilities/${assignment.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            fetchAssignments();
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to delete assignment.');
        }
      }
    });
  };

  // Filter faculty by selected department in modal
  const departmentFaculty = assignForm.departmentId
    ? facultyUsers.filter((u) => u.departmentId === parseInt(assignForm.departmentId, 10))
    : facultyUsers;

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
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

      {/* Header Bar */}
      <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-700 flex items-center space-x-2">
            <span>Faculty Responsibility Delegation & Tracking</span>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-cyan-50 text-brand-cyan rounded">
              Total {totalCount} Assignments
            </span>
          </h2>
          <p className="text-xs text-brand-muted mt-1">
            Delegate Activity Reports and Key Metric parameters to faculty members with deadlines and progress audit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleOpenAssignModal('Activity Report')}
            className="px-3.5 py-2 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Assign Activity Report</span>
          </button>
          <button
            onClick={() => handleOpenAssignModal('Key Metric Indicator')}
            className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Assign Key Metric</span>
          </button>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm">
        {/* Filters Strip */}
        <div className="p-4 border-b border-brand-border flex flex-col xl:flex-row gap-3 items-center justify-between bg-slate-50/50">
          <div className="relative w-full xl:w-72">
            <input
              type="text"
              placeholder="Search activity, instructions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setCurrentPage(1);
                  setAppliedSearch(search);
                }
              }}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            {/* Academic Year */}
            <select
              value={academicYearFilter}
              onChange={(e) => {
                setAcademicYearFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none"
            >
              <option value="">All Academic Years</option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.yearName} {y.isActive ? '(Active)' : ''}
                </option>
              ))}
            </select>

            {/* Department */}
            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>

            {/* Criterion */}
            <select
              value={criterionFilter}
              onChange={(e) => {
                setCriterionFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none"
            >
              <option value="">All Criteria</option>
              {criteria.map((c) => (
                <option key={c.id} value={c.id}>
                  Criterion {c.criterionNumber}
                </option>
              ))}
            </select>

            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="Assigned">Assigned</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </select>

            {/* Responsibility Type */}
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white text-slate-700 focus:outline-none"
            >
              <option value="">All Types</option>
              <option value="Activity Report">Activity Report</option>
              <option value="Key Metric Indicator">Key Metric</option>
            </select>

            {(search || appliedSearch || departmentFilter || criterionFilter || statusFilter || typeFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setAppliedSearch('');
                  setDepartmentFilter('');
                  setCriterionFilter('');
                  setStatusFilter('');
                  setTypeFilter('');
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

        {/* Tracking Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/60 border-b border-brand-border text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="py-3 px-4">Faculty Member</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Assigned Criterion & Indicator</th>
                <th className="py-3 px-4">Metric / Parameter</th>
                <th className="py-3 px-4">Type & Details</th>
                <th className="py-3 px-4">Deadline</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-400">
                    Loading tracking records...
                  </td>
                </tr>
              ) : assignments.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <EmptyState
                      icon={UserCheck}
                      title="No responsibility assignments found"
                      description="Use the buttons above to assign NAAC tasks to faculty."
                    />
                  </td>
                </tr>
              ) : (
                assignments.map((a) => {
                  const effectiveStatus = a.calculatedStatus || a.status;

                  return (
                    <tr key={a.id} className="hover:bg-slate-50/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-700">
                          {a.faculty ? a.faculty.fullName : 'Unassigned'}
                        </div>
                        <div className="text-[10px] text-brand-muted">{a.faculty?.email}</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {a.department?.name || '—'}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <span className="font-medium text-slate-700 block truncate">
                          Criterion {a.criterion?.criterionNumber}: {a.criterion?.title}
                        </span>
                        {a.keyIndicator && (
                          <span className="text-[11px] text-slate-500 block truncate font-mono">
                            KI {a.keyIndicator.indicatorNumber} - {a.keyIndicator.title}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs truncate">
                        {a.metric ? (
                          <span title={a.metric.name}>
                            <strong className="font-mono text-brand-cyan">{a.metric.metricNumber}:</strong>{' '}
                            {a.metric.name}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Whole Indicator Level</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold mb-1 ${
                            a.responsibilityType === 'Key Metric Indicator'
                              ? 'bg-sky-50 text-sky-700 border border-sky-100'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                          }`}
                        >
                          {a.responsibilityType}
                        </span>
                        {a.activityTitle && (
                          <p className="font-medium text-slate-600 text-[11px] truncate">
                            {a.activityTitle}
                          </p>
                        )}
                        {a.instructions && (
                          <p className="text-[10px] text-slate-500 truncate" title={a.instructions}>
                            {a.instructions}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-600 block text-xs">
                          {a.submissionDeadline}
                        </span>
                        <span className="text-[10px] text-brand-muted block">
                          Assigned: {a.assignedDate}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          onClick={() => handleOpenStatusModal(a)}
                          className="focus:outline-none group"
                          title="Click to update status"
                        >
                          <Badge variant={effectiveStatus}>
                            {effectiveStatus}
                          </Badge>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleOpenStatusModal(a)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Update Status & Remarks"
                          >
                            <CheckSquare className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEditAssignment(a)}
                            className="p-1.5 text-slate-400 hover:text-brand-cyan hover:bg-cyan-50 rounded-lg transition-colors"
                            title="Edit Assignment"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteAssignment(a)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Assignment"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalCount}
          pageSize={10}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>

      {/* MODAL: Assign Responsibility */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title={isEditing ? 'Edit Responsibility Assignment' : `Assign ${assignForm.responsibilityType}`}
        subtitle="Distribute accreditation deliverables to faculty members."
      >
        <form onSubmit={handleSaveAssignment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Academic Year *
              </label>
              <select
                required
                value={assignForm.academicYearId}
                onChange={(e) => setAssignForm({ ...assignForm, academicYearId: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Select Academic Year</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.yearName} {y.isActive ? '(Active Cycle)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department *
              </label>
              <select
                required
                value={assignForm.departmentId}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    departmentId: e.target.value,
                    facultyIds: []
                  })
                }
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

          {/* Faculty Selector (Multiple or Single) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isEditing
                ? 'Assigned Faculty Member *'
                : 'Select Faculty Members (Multi-Select Allowed) *'}
            </label>
            {isEditing ? (
              <select
                required
                value={assignForm.facultyIds[0] || assignForm.facultyId}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    facultyIds: [e.target.value],
                    facultyId: e.target.value
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Choose Faculty</option>
                {departmentFaculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.email})
                  </option>
                ))}
              </select>
            ) : (
              <div className="max-h-36 overflow-y-auto border border-brand-border rounded-lg p-2.5 bg-slate-50 space-y-1.5">
                {departmentFaculty.length === 0 ? (
                  <p className="text-xs text-slate-400 py-1">No faculty found in selected department.</p>
                ) : (
                  departmentFaculty.map((f) => {
                    const isChecked = assignForm.facultyIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className={`flex items-center space-x-2.5 p-1.5 rounded cursor-pointer transition-colors ${
                          isChecked ? 'bg-cyan-100/60 font-semibold text-cyan-900' : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleFacultyCheckboxChange(f.id)}
                          className="rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan"
                        />
                        <span className="text-xs truncate">
                          {f.fullName} <span className="text-[10px] text-slate-500 font-normal">({f.email})</span>
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            )}
            <span className="text-[11px] text-brand-muted mt-1 block">
              Selected: {assignForm.facultyIds.length} faculty member(s)
            </span>
          </div>

          {/* Criterion & Key Indicator & Metric */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Criterion *
              </label>
              <select
                required
                value={assignForm.criterionId}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    criterionId: e.target.value,
                    keyIndicatorId: '',
                    metricId: ''
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Select Criterion</option>
                {criteria.map((c) => (
                  <option key={c.id} value={c.id}>
                    Criterion {c.criterionNumber}: {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Key Indicator (KI)
              </label>
              <select
                value={assignForm.keyIndicatorId}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    keyIndicatorId: e.target.value,
                    metricId: ''
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Select Key Indicator</option>
                {modalKIs.map((k) => (
                  <option key={k.id} value={k.id}>
                    KI {k.indicatorNumber}: {k.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Specific Metric / Parameter
              </label>
              <select
                value={assignForm.metricId}
                onChange={(e) => setAssignForm({ ...assignForm, metricId: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="">Select Metric (Optional)</option>
                {modalMetrics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.metricNumber}: {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Activity Title & Instructions */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Activity / Report Title
            </label>
            <input
              type="text"
              value={assignForm.activityTitle}
              onChange={(e) => setAssignForm({ ...assignForm, activityTitle: e.target.value })}
              placeholder="e.g. Student Outcome Attainment Dossier & Course Files"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Submission Deadline *
              </label>
              <input
                type="date"
                required
                value={assignForm.submissionDeadline}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, submissionDeadline: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
              </input>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Responsibility Type
              </label>
              <select
                value={assignForm.responsibilityType}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, responsibilityType: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="Activity Report">Activity Report</option>
                <option value="Key Metric Indicator">Key Metric Indicator</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Instructions or Remarks
            </label>
            <textarea
              rows="3"
              value={assignForm.instructions}
              onChange={(e) => setAssignForm({ ...assignForm, instructions: e.target.value })}
              placeholder="Specific evidentiary deliverables, formats, or guidelines required..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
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
              {isEditing ? 'Save Changes' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Update Status */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title="Update Responsibility Status"
        subtitle={`Audit progress for ${statusTargetAssignment?.faculty?.fullName}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveStatus} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Status *
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              <option value="Assigned">Assigned</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Verification & Completion Remarks
            </label>
            <textarea
              rows="3"
              value={completionRemarks}
              onChange={(e) => setCompletionRemarks(e.target.value)}
              placeholder="e.g. Scanned proofs verified by IQAC coordinator."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsStatusModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              Update Status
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

export default AssignResponsibilities;
