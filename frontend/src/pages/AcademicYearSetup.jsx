import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  Edit,
  Trash2,
  Check,
  Star,
  Layers,
  ArrowRight
} from 'lucide-react';
import api from '../services/api';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Badge from '../components/common/Badge';

const AcademicYearSetup = () => {
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(null);
  const [deadlines, setDeadlines] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Academic Year Modal
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [isEditingYear, setIsEditingYear] = useState(false);
  const [yearForm, setYearForm] = useState({
    id: null,
    yearName: '',
    startDate: '',
    endDate: '',
    description: '',
    setAsActive: false
  });

  // Deadline Modal
  const [isDeadlineModalOpen, setIsDeadlineModalOpen] = useState(false);
  const [isEditingDeadline, setIsEditingDeadline] = useState(false);
  const [deadlineForm, setDeadlineForm] = useState({
    id: null,
    title: '',
    dueDate: '',
    description: '',
    status: 'Pending'
  });

  // Confirm Dialog
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    isDanger: true
  });

  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  const fetchAcademicYears = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/academic-years');
      if (res.data.success) {
        setAcademicYears(res.data.academicYears || []);
        // Pick active year or first
        const active = (res.data.academicYears || []).find((y) => y.isActive) || res.data.academicYears[0];
        if (active) {
          selectAcademicYear(active);
        }
      }
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to load academic years.');
    } finally {
      setIsLoading(false);
    }
  };

  const selectAcademicYear = async (year) => {
    setSelectedYear(year);
    try {
      const res = await api.get(`/academic-years/${year.id}/deadlines`);
      if (res.data.success) {
        setDeadlines(res.data.deadlines || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAcademicYears();
  }, []);

  // Set Active Cycle
  const handleSetActiveCycle = async (year) => {
    if (year.isActive) return;

    try {
      const res = await api.patch(`/academic-years/${year.id}/set-active`);
      if (res.data.success) {
        showFeedback('success', res.data.message);
        fetchAcademicYears();
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to activate cycle.');
    }
  };

  // Academic Year Form Handlers
  const handleOpenAddYear = () => {
    setIsEditingYear(false);
    const curYear = new Date().getFullYear();
    setYearForm({
      id: null,
      yearName: `${curYear}–${curYear + 1}`,
      startDate: `${curYear}-06-01`,
      endDate: `${curYear + 1}-05-31`,
      description: '',
      setAsActive: false
    });
    setIsYearModalOpen(true);
  };

  const handleOpenEditYear = (year) => {
    setIsEditingYear(true);
    setYearForm({
      id: year.id,
      yearName: year.yearName,
      startDate: year.startDate,
      endDate: year.endDate,
      description: year.description || '',
      setAsActive: year.isActive
    });
    setIsYearModalOpen(true);
  };

  const handleSaveYear = async (e) => {
    e.preventDefault();
    try {
      if (isEditingYear) {
        const res = await api.put(`/academic-years/${yearForm.id}`, yearForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsYearModalOpen(false);
          fetchAcademicYears();
        }
      } else {
        const res = await api.post('/academic-years', yearForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsYearModalOpen(false);
          fetchAcademicYears();
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving academic year.');
    }
  };

  // Deadline Form Handlers
  const handleOpenAddDeadline = () => {
    setIsEditingDeadline(false);
    // default 30 days ahead
    const d = new Date();
    d.setDate(d.getDate() + 30);
    setDeadlineForm({
      id: null,
      title: '',
      dueDate: d.toISOString().split('T')[0],
      description: '',
      status: 'Pending'
    });
    setIsDeadlineModalOpen(true);
  };

  const handleOpenEditDeadline = (d) => {
    setIsEditingDeadline(true);
    setDeadlineForm({
      id: d.id,
      title: d.title,
      dueDate: d.dueDate,
      description: d.description || '',
      status: d.status
    });
    setIsDeadlineModalOpen(true);
  };

  const handleSaveDeadline = async (e) => {
    e.preventDefault();
    try {
      if (isEditingDeadline) {
        const res = await api.put(`/academic-years/deadlines/${deadlineForm.id}`, deadlineForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsDeadlineModalOpen(false);
          if (selectedYear) selectAcademicYear(selectedYear);
        }
      } else {
        const res = await api.post(`/academic-years/${selectedYear.id}/deadlines`, deadlineForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsDeadlineModalOpen(false);
          if (selectedYear) selectAcademicYear(selectedYear);
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving milestone/deadline.');
    }
  };

  const handleDeleteDeadline = (d) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Remove Milestone',
      message: `Are you sure you want to remove deadline "${d.title}"?`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/academic-years/deadlines/${d.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            if (selectedYear) selectAcademicYear(selectedYear);
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to remove deadline.');
        }
      }
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-brand-muted">Loading academic years and timelines...</p>
        </div>
      </div>
    );
  }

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

      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-700 flex items-center space-x-2">
            <span>Academic Year & Accreditation Cycles</span>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-cyan-50 text-brand-cyan rounded">
              Single Active Cycle Governed
            </span>
          </h2>
          <p className="text-xs text-brand-muted mt-1">
            Establish institutional terms, designate the operational active assessment cycle, and configure milestones.
          </p>
        </div>

        <button
          onClick={handleOpenAddYear}
          className="px-3.5 py-2 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Academic Year</span>
        </button>
      </div>

      {/* Main Grid: Left Academic Years, Right Deadlines & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Academic Years List */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-3">
              Configured Academic Cycles ({academicYears.length})
            </h3>

            <div className="space-y-3">
              {academicYears.map((y) => {
                const isSelected = selectedYear?.id === y.id;

                return (
                  <div
                    key={y.id}
                    onClick={() => selectAcademicYear(y)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-50/70 border-brand-cyan ring-1 ring-brand-cyan shadow-sm'
                        : 'bg-white border-brand-border hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                            y.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h4 className="font-bold text-sm text-slate-900">{y.yearName}</h4>
                            {y.isActive ? (
                              <Badge variant="Active">Active Cycle</Badge>
                            ) : (
                              <Badge variant="default">Historical</Badge>
                            )}
                          </div>
                          <span className="text-[11px] text-brand-muted">
                            {y.startDate} to {y.endDate}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleOpenEditYear(y)}
                          className="p-1 text-slate-400 hover:text-brand-cyan hover:bg-white rounded transition-colors"
                          title="Edit Year"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {y.description && (
                      <p className="text-[11px] text-brand-muted mt-2 line-clamp-2">
                        {y.description}
                      </p>
                    )}

                    <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">
                        {y.totalAssignments || 0} Assignments ({y.completedAssignments || 0} Completed)
                      </span>

                      {!y.isActive ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetActiveCycle(y);
                          }}
                          className="text-xs font-semibold text-brand-cyan hover:text-brand-cyanHover hover:underline flex items-center space-x-1"
                        >
                          <span>Set as Active</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700 flex items-center space-x-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Primary Active</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Deadlines and Milestones */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden">
            <div className="p-5 border-b border-brand-border flex items-center justify-between bg-slate-50/50">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-semibold text-slate-700">
                    Milestones & Deadlines:
                  </h3>
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-cyan-100 text-cyan-800">
                    {selectedYear?.yearName || 'Select a Year'}
                  </span>
                </div>
                <p className="text-xs text-brand-muted mt-0.5">
                  Track institution-wide quality deadlines, internal audit schedules, and SSR submissions.
                </p>
              </div>

              {selectedYear && (
                <button
                  onClick={handleOpenAddDeadline}
                  className="px-3.5 py-1.5 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Milestone</span>
                </button>
              )}
            </div>

            <div className="p-5 space-y-3">
              {deadlines.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <Clock className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p>No milestones or deadlines configured for {selectedYear?.yearName}.</p>
                  <button
                    onClick={handleOpenAddDeadline}
                    className="mt-2 text-xs font-semibold text-brand-cyan hover:underline"
                  >
                    Define first institutional milestone
                  </button>
                </div>
              ) : (
                deadlines.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 rounded-xl bg-white border border-brand-border hover:shadow-xs transition-shadow flex items-start justify-between space-x-4"
                  >
                    <div className="flex items-start space-x-3 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-cyan-50 text-brand-cyan flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-2">
                          <h4 className="text-xs font-semibold text-slate-700 truncate">
                            {d.title}
                          </h4>
                          <Badge
                            variant={
                              d.status === 'Completed'
                                ? 'Completed'
                                : d.status === 'In Progress'
                                ? 'In Progress'
                                : 'Pending'
                            }
                          >
                            {d.status}
                          </Badge>
                        </div>
                        {d.description && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            {d.description}
                          </p>
                        )}
                        <span className="inline-block mt-2 font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          Target Due Date: {d.dueDate}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 flex-shrink-0">
                      <button
                        onClick={() => handleOpenEditDeadline(d)}
                        className="p-1.5 text-slate-400 hover:text-brand-cyan hover:bg-slate-100 rounded transition-colors"
                        title="Edit Milestone"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteDeadline(d)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                        title="Remove Milestone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: Academic Year */}
      <Modal
        isOpen={isYearModalOpen}
        onClose={() => setIsYearModalOpen(false)}
        title={isEditingYear ? 'Edit Academic Year' : 'Create Academic Year'}
        subtitle="Specify institutional assessment timeframe."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveYear} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Year Name *
            </label>
            <input
              type="text"
              required
              value={yearForm.yearName}
              onChange={(e) => setYearForm({ ...yearForm, yearName: e.target.value })}
              placeholder="e.g. 2026–2027"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Starting Date *
              </label>
              <input
                type="date"
                required
                value={yearForm.startDate}
                onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ending Date *
              </label>
              <input
                type="date"
                required
                value={yearForm.endDate}
                onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description / Notes
            </label>
            <textarea
              rows="3"
              value={yearForm.description}
              onChange={(e) => setYearForm({ ...yearForm, description: e.target.value })}
              placeholder="Scope or special institutional directives for this cycle..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          {!isEditingYear && (
            <div className="pt-2 border-t border-brand-border">
              <label className="flex items-center space-x-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={yearForm.setAsActive}
                  onChange={(e) => setYearForm({ ...yearForm, setAsActive: e.target.checked })}
                  className="rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan"
                />
                <span>Set immediately as primary active academic year</span>
              </label>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsYearModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingYear ? 'Save Changes' : 'Create Academic Year'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Milestone / Deadline */}
      <Modal
        isOpen={isDeadlineModalOpen}
        onClose={() => setIsDeadlineModalOpen(false)}
        title={isEditingDeadline ? 'Edit Milestone / Deadline' : 'Add Milestone / Deadline'}
        subtitle={`Schedule key institutional target for ${selectedYear?.yearName}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveDeadline} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Milestone Title *
            </label>
            <input
              type="text"
              required
              value={deadlineForm.title}
              onChange={(e) => setDeadlineForm({ ...deadlineForm, title: e.target.value })}
              placeholder="e.g. Course Outcome Attainment & Feedback Synthesis"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Due Date *
              </label>
              <input
                type="date"
                required
                value={deadlineForm.dueDate}
                onChange={(e) => setDeadlineForm({ ...deadlineForm, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={deadlineForm.status}
                onChange={(e) => setDeadlineForm({ ...deadlineForm, status: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              value={deadlineForm.description}
              onChange={(e) => setDeadlineForm({ ...deadlineForm, description: e.target.value })}
              placeholder="Milestone objectives, expected proof dossiers..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsDeadlineModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingDeadline ? 'Save Changes' : 'Add Milestone'}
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

export default AcademicYearSetup;
