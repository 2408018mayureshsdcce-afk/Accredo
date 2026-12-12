import React, { useState, useEffect } from 'react';
import {
  Layers,
  ChevronDown,
  ChevronRight,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Sliders,
  Sparkles,
  BarChart2,
  FolderPlus
} from 'lucide-react';
import api from '../services/api';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Badge from '../components/common/Badge';

const NaacFramework = () => {
  const [frameworkData, setFrameworkData] = useState({
    criteria: [],
    summary: { totalCriteria: 0, totalKeyIndicators: 0, totalMetrics: 0, totalWeightage: 0 }
  });
  const [expandedCriteria, setExpandedCriteria] = useState(new Set());
  const [expandedKIs, setExpandedKIs] = useState(new Set());
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  // 1. Criterion Modal
  const [isCriterionModalOpen, setIsCriterionModalOpen] = useState(false);
  const [isEditingCriterion, setIsEditingCriterion] = useState(false);
  const [criterionForm, setCriterionForm] = useState({
    id: null,
    criterionNumber: '',
    title: '',
    description: '',
    weightage: ''
  });

  // 2. Key Indicator Modal
  const [isKIModalOpen, setIsKIModalOpen] = useState(false);
  const [isEditingKI, setIsEditingKI] = useState(false);
  const [kiForm, setKiForm] = useState({
    id: null,
    criterionId: '',
    indicatorNumber: '',
    title: '',
    description: '',
    weightage: ''
  });

  // 3. Metric Modal
  const [isMetricModalOpen, setIsMetricModalOpen] = useState(false);
  const [isEditingMetric, setIsEditingMetric] = useState(false);
  const [metricForm, setMetricForm] = useState({
    id: null,
    keyIndicatorId: '',
    parentMetricId: '',
    metricNumber: '',
    name: '',
    description: '',
    metricType: 'Qualitative (QlM)',
    weightage: '',
    benchmark: ''
  });

  // Confirm Delete Dialog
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

  const fetchHierarchy = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/naac/hierarchy');
      if (res.data.success) {
        setFrameworkData({
          criteria: res.data.criteria || [],
          summary: res.data.summary || {}
        });

        // Expand first 2 criteria by default
        if (res.data.criteria && res.data.criteria.length > 0) {
          const firstIds = new Set(res.data.criteria.slice(0, 2).map((c) => c.id));
          setExpandedCriteria(firstIds);
        }
      }
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to load NAAC accreditation framework.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHierarchy();
  }, []);

  // Expand / Collapse toggles
  const toggleCriterion = (criterionId) => {
    setExpandedCriteria((prev) => {
      const next = new Set(prev);
      if (next.has(criterionId)) next.delete(criterionId);
      else next.add(criterionId);
      return next;
    });
  };

  const toggleKI = (kiId) => {
    setExpandedKIs((prev) => {
      const next = new Set(prev);
      if (next.has(kiId)) next.delete(kiId);
      else next.add(kiId);
      return next;
    });
  };

  const expandAll = () => {
    const allCrit = new Set(frameworkData.criteria.map((c) => c.id));
    const allKI = new Set();
    frameworkData.criteria.forEach((c) => {
      (c.keyIndicators || []).forEach((ki) => allKI.add(ki.id));
    });
    setExpandedCriteria(allCrit);
    setExpandedKIs(allKI);
  };

  const collapseAll = () => {
    setExpandedCriteria(new Set());
    setExpandedKIs(new Set());
  };

  // Criterion Handlers
  const handleOpenAddCriterion = () => {
    setIsEditingCriterion(false);
    const nextNumber =
      frameworkData.criteria.length > 0
        ? Math.min(10, Math.max(...frameworkData.criteria.map((c) => c.criterionNumber)) + 1)
        : 1;
    setCriterionForm({
      id: null,
      criterionNumber: nextNumber,
      title: '',
      description: '',
      weightage: 100
    });
    setIsCriterionModalOpen(true);
  };

  const handleOpenEditCriterion = (crit) => {
    setIsEditingCriterion(true);
    setCriterionForm({
      id: crit.id,
      criterionNumber: crit.criterionNumber,
      title: crit.title,
      description: crit.description || '',
      weightage: crit.weightage || 0
    });
    setIsCriterionModalOpen(true);
  };

  const handleSaveCriterion = async (e) => {
    e.preventDefault();
    try {
      if (isEditingCriterion) {
        const res = await api.put(`/naac/criteria/${criterionForm.id}`, criterionForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsCriterionModalOpen(false);
          fetchHierarchy();
        }
      } else {
        const res = await api.post('/naac/criteria', criterionForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsCriterionModalOpen(false);
          fetchHierarchy();
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving criterion.');
    }
  };

  const handleDeleteCriterion = (crit) => {
    setConfirmDialog({
      isOpen: true,
      title: `Delete Criterion ${crit.criterionNumber}`,
      message: `Are you sure you want to delete Criterion ${crit.criterionNumber}: "${crit.title}" and all associated Key Indicators and Metrics?`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/naac/criteria/${crit.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            fetchHierarchy();
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to delete criterion.');
        }
      }
    });
  };

  // Key Indicator Handlers
  const handleOpenAddKI = (criterion) => {
    setIsEditingKI(false);
    const existingKIs = criterion.keyIndicators || [];
    const nextSub = existingKIs.length + 1;
    setKiForm({
      id: null,
      criterionId: criterion.id,
      indicatorNumber: `${criterion.criterionNumber}.${nextSub}`,
      title: '',
      description: '',
      weightage: 20
    });
    setIsKIModalOpen(true);
  };

  const handleOpenEditKI = (ki) => {
    setIsEditingKI(true);
    setKiForm({
      id: ki.id,
      criterionId: ki.criterionId,
      indicatorNumber: ki.indicatorNumber,
      title: ki.title,
      description: ki.description || '',
      weightage: ki.weightage || 0
    });
    setIsKIModalOpen(true);
  };

  const handleSaveKI = async (e) => {
    e.preventDefault();
    try {
      if (isEditingKI) {
        const res = await api.put(`/naac/key-indicators/${kiForm.id}`, kiForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsKIModalOpen(false);
          fetchHierarchy();
        }
      } else {
        const res = await api.post('/naac/key-indicators', kiForm);
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsKIModalOpen(false);
          setExpandedCriteria((prev) => new Set(prev).add(kiForm.criterionId));
          fetchHierarchy();
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving Key Indicator.');
    }
  };

  const handleDeleteKI = (ki) => {
    setConfirmDialog({
      isOpen: true,
      title: `Delete Key Indicator ${ki.indicatorNumber}`,
      message: `Are you sure you want to delete Key Indicator ${ki.indicatorNumber}: "${ki.title}" and its nested metrics?`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/naac/key-indicators/${ki.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            fetchHierarchy();
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to delete Key Indicator.');
        }
      }
    });
  };

  // Metric Handlers
  const handleOpenAddMetric = (ki) => {
    setIsEditingMetric(false);
    const existingMetrics = (ki.metrics || []).filter((x) => !x.parentMetricId);
    const nextSub = existingMetrics.length + 1;
    setMetricForm({
      id: null,
      keyIndicatorId: ki.id,
      parentMetricId: '',
      metricNumber: `${ki.indicatorNumber}.${nextSub}`,
      name: '',
      description: '',
      metricType: 'Qualitative (QlM)',
      weightage: 10,
      benchmark: ''
    });
    setIsMetricModalOpen(true);
  };

  const handleOpenEditMetric = (m) => {
    setIsEditingMetric(true);
    setMetricForm({
      id: m.id,
      keyIndicatorId: m.keyIndicatorId,
      parentMetricId: m.parentMetricId || '',
      metricNumber: m.metricNumber,
      name: m.name,
      description: m.description || '',
      metricType: m.metricType || 'Qualitative (QlM)',
      weightage: m.weightage || 0,
      benchmark: m.benchmark || ''
    });
    setIsMetricModalOpen(true);
  };

  const handleSaveMetric = async (e) => {
    e.preventDefault();
    try {
      if (isEditingMetric) {
        const res = await api.put(`/naac/metrics/${metricForm.id}`, { ...metricForm, parentMetricId: metricForm.parentMetricId || null });
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsMetricModalOpen(false);
          fetchHierarchy();
        }
      } else {
        const res = await api.post('/naac/metrics', { ...metricForm, parentMetricId: metricForm.parentMetricId || null });
        if (res.data.success) {
          showFeedback('success', res.data.message);
          setIsMetricModalOpen(false);
          setExpandedKIs((prev) => new Set(prev).add(metricForm.keyIndicatorId));
          fetchHierarchy();
        }
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Error saving Metric.');
    }
  };

  const handleDeleteMetric = (m) => {
    setConfirmDialog({
      isOpen: true,
      title: `Delete Metric ${m.metricNumber}`,
      message: `Are you sure you want to delete Metric ${m.metricNumber}: "${m.name}"?`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await api.delete(`/naac/metrics/${m.id}`);
          if (res.data.success) {
            showFeedback('success', res.data.message);
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            fetchHierarchy();
          }
        } catch (err) {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          showFeedback('error', err.response?.data?.message || 'Failed to delete Metric.');
        }
      }
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-brand-muted">Loading NAAC Criteria hierarchy...</p>
        </div>
      </div>
    );
  }

  const { criteria, summary } = frameworkData;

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

      {/* Top Header & Overview Bar */}
      <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-700 flex items-center space-x-2">
            <span>Accreditation Framework Hierarchy</span>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-cyan-50 text-brand-cyan rounded">
              Configurable 1–10 Criteria
            </span>
          </h2>
          <p className="text-xs text-brand-muted mt-1">
            Hierarchy: NAAC Framework → Criteria (1–10) → Key Indicators (KIs) → Metrics / Parameters → Weightage
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={expandAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Expand All
          </button>
          <button
            onClick={collapseAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Collapse All
          </button>
          <button
            onClick={handleOpenAddCriterion}
            className="px-3.5 py-1.5 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1"
          >
            <Plus className="w-4 h-4" />
            <span>Add Criterion</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-brand-border shadow-sm text-center">
          <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block">
            Criteria Configured
          </span>
          <span className="text-xl font-semibold text-slate-700 mt-1 block">
            {summary.totalCriteria} / 10
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-brand-border shadow-sm text-center">
          <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block">
            Key Indicators
          </span>
          <span className="text-xl font-semibold text-slate-700 mt-1 block">
            {summary.totalKeyIndicators}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-brand-border shadow-sm text-center">
          <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block">
            Total Metrics
          </span>
          <span className="text-xl font-semibold text-slate-700 mt-1 block">
            {summary.totalMetrics}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-brand-border shadow-sm text-center">
          <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block">
            Institutional Weightage
          </span>
          <span className="text-xl font-bold text-brand-cyan mt-1 block">
            {summary.totalWeightage} Pts
          </span>
        </div>
      </div>

      {/* Hierarchical Tree Container */}
      <div className="space-y-4">
        {criteria.length === 0 ? (
          <div className="bg-white p-12 rounded-xl border border-brand-border shadow-sm text-center">
            <Layers className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h3 className="text-sm font-medium text-slate-700">No criteria configured</h3>
            <p className="text-xs text-brand-muted mt-1">
              Click "Add Criterion" to start structuring your institution's NAAC framework.
            </p>
          </div>
        ) : (
          criteria.map((crit) => {
            const isCritExpanded = expandedCriteria.has(crit.id);
            const keyIndicators = crit.keyIndicators || [];

            return (
              <div
                key={crit.id}
                className="bg-white rounded-xl border border-brand-border shadow-sm transition-all overflow-hidden"
              >
                {/* Criterion Header Level 1 */}
                <div
                  className={`p-4 flex items-center justify-between cursor-pointer transition-colors ${
                    isCritExpanded ? 'bg-cyan-50/50 border-b border-brand-border' : 'hover:bg-slate-50'
                  }`}
                  onClick={() => toggleCriterion(crit.id)}
                >
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    <button
                      type="button"
                      className="p-1 rounded text-slate-400 hover:text-slate-600 focus:outline-none"
                    >
                      {isCritExpanded ? (
                        <ChevronDown className="w-5 h-5 text-brand-cyan" />
                      ) : (
                        <ChevronRight className="w-5 h-5" />
                      )}
                    </button>

                    <div className="w-8 h-8 rounded-lg bg-cyan-100 text-brand-cyan flex items-center justify-center font-bold text-xs flex-shrink-0">
                      C{crit.criterionNumber}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="text-xs sm:text-sm font-semibold text-slate-700 truncate">
                          Criterion {crit.criterionNumber}: {crit.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 whitespace-nowrap">
                          {keyIndicators.length} Key Indicators
                        </span>
                      </div>
                      {crit.description && (
                        <p className="text-[11px] text-brand-muted truncate mt-0.5">
                          {crit.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center space-x-3 ml-4" onClick={(e) => e.stopPropagation()}>
                    <div className="text-right hidden sm:block">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                        Weightage
                      </span>
                      <span className="font-bold text-xs text-brand-cyan">
                        {crit.weightage}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1 pl-2 border-l border-slate-200">
                      <button
                        onClick={() => handleOpenAddKI(crit)}
                        className="px-2 py-1 text-[11px] font-semibold bg-white hover:bg-cyan-50 text-brand-cyan border border-brand-cyan/30 rounded flex items-center space-x-1 transition-colors"
                        title="Add Key Indicator under this criterion"
                      >
                        <Plus className="w-3 h-3" />
                        <span className="hidden sm:inline">Add KI</span>
                      </button>
                      <button
                        onClick={() => handleOpenEditCriterion(crit)}
                        className="p-1.5 text-slate-400 hover:text-brand-cyan hover:bg-slate-100 rounded transition-colors"
                        title="Edit Criterion"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCriterion(crit)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                        title="Delete Criterion"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Level 2: Key Indicators */}
                {isCritExpanded && (
                  <div className="p-4 bg-slate-50/40 space-y-3">
                    {keyIndicators.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white">
                        No Key Indicators configured under Criterion {crit.criterionNumber}.
                        <button
                          onClick={() => handleOpenAddKI(crit)}
                          className="ml-2 font-semibold text-brand-cyan hover:underline"
                        >
                          Add first KI
                        </button>
                      </div>
                    ) : (
                      keyIndicators.map((ki) => {
                        const isKiExpanded = expandedKIs.has(ki.id);
                        const allMetrics = ki.metrics || [];
                        // Each main metric is followed by its sub-metrics, e.g. 3.3.1, 3.3.1(a), 3.3.1(b)
                        const metrics = allMetrics
                          .filter((x) => !x.parentMetricId)
                          .flatMap((main) => [main, ...allMetrics.filter((x) => x.parentMetricId === main.id)])
                          .concat(allMetrics.filter((x) => x.parentMetricId && !allMetrics.some((p) => p.id === x.parentMetricId)));

                        return (
                          <div
                            key={ki.id}
                            className="bg-white rounded-lg border border-brand-border shadow-xs overflow-hidden ml-4 sm:ml-8"
                          >
                            {/* KI Header */}
                            <div
                              className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                                isKiExpanded ? 'bg-slate-50 border-b border-brand-border' : 'hover:bg-slate-50/40'
                              }`}
                              onClick={() => toggleKI(ki.id)}
                            >
                              <div className="flex items-center space-x-2.5 flex-1 min-w-0">
                                <button
                                  type="button"
                                  className="p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                                >
                                  {isKiExpanded ? (
                                    <ChevronDown className="w-4 h-4 text-brand-cyan" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>

                                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-100">
                                  KI {ki.indicatorNumber}
                                </span>

                                <div className="min-w-0 flex-1">
                                  <h4 className="text-xs font-bold text-slate-800 truncate">
                                    {ki.title}
                                  </h4>
                                </div>
                              </div>

                              {/* KI Actions & Weightage */}
                              <div
                                className="flex items-center space-x-3 ml-3"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                                  Weightage: <strong className="text-brand-cyan">{ki.weightage}</strong>
                                </span>

                                <div className="flex items-center space-x-1 pl-2 border-l border-slate-200">
                                  <button
                                    onClick={() => handleOpenAddMetric(ki)}
                                    className="px-2 py-0.5 text-[10px] font-semibold bg-white hover:bg-cyan-50 text-brand-cyan border border-brand-cyan/30 rounded flex items-center space-x-1"
                                    title="Add Metric / Parameter"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Metric</span>
                                  </button>
                                  <button
                                    onClick={() => handleOpenEditKI(ki)}
                                    className="p-1 text-slate-400 hover:text-brand-cyan hover:bg-slate-100 rounded"
                                    title="Edit Key Indicator"
                                  >
                                    <Edit className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteKI(ki)}
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                                    title="Delete Key Indicator"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Level 3: Metrics / Parameters Table */}
                            {isKiExpanded && (
                              <div className="p-3 bg-slate-50/50">
                                {metrics.length === 0 ? (
                                  <div className="py-4 text-center text-xs text-slate-400">
                                    No metrics configured under KI {ki.indicatorNumber}.
                                    <button
                                      onClick={() => handleOpenAddMetric(ki)}
                                      className="ml-2 font-semibold text-brand-cyan hover:underline"
                                    >
                                      Add Metric
                                    </button>
                                  </div>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs bg-white rounded border border-brand-border">
                                      <thead className="bg-slate-50 text-[10px] text-brand-muted font-bold uppercase tracking-wider border-b border-brand-border">
                                        <tr>
                                          <th className="py-2 px-3">Metric #</th>
                                          <th className="py-2 px-3">Metric Name & Description</th>
                                          <th className="py-2 px-3">Type</th>
                                          <th className="py-2 px-3 text-center">Weightage</th>
                                          <th className="py-2 px-3">Benchmark</th>
                                          <th className="py-2 px-3 text-right">Actions</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {metrics.map((m) => (
                                          <tr key={m.id} className="hover:bg-slate-50/60">
                                            <td className={`py-2 px-3 font-mono font-semibold whitespace-nowrap ${m.parentMetricId ? 'pl-7 text-slate-500' : 'text-slate-700'}`}>
                                              {m.parentMetricId && <span aria-hidden="true" className="text-slate-300 mr-1">↳</span>}
                                              {m.metricNumber}
                                            </td>
                                            <td className="py-2 px-3 max-w-sm">
                                              <p className="font-medium text-slate-600 leading-snug">
                                                {m.name}
                                              </p>
                                              {m.description && (
                                                <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                                                  {m.description}
                                                </p>
                                              )}
                                            </td>
                                            <td className="py-2 px-3 whitespace-nowrap">
                                              <span
                                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                                  m.metricType?.includes('Quantitative')
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                                }`}
                                              >
                                                {m.metricType}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 text-center font-bold text-brand-cyan whitespace-nowrap">
                                              {m.weightage}
                                            </td>
                                            <td className="py-2 px-3 text-slate-500 text-[11px] truncate max-w-xs">
                                              {m.benchmark || '—'}
                                            </td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap">
                                              <div className="flex items-center justify-end space-x-1">
                                                <button
                                                  onClick={() => handleOpenEditMetric(m)}
                                                  className="p-1 text-slate-400 hover:text-brand-cyan hover:bg-slate-100 rounded"
                                                  title="Edit Metric"
                                                >
                                                  <Edit className="w-3 h-3" />
                                                </button>
                                                <button
                                                  onClick={() => handleDeleteMetric(m)}
                                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                                                  title="Delete Metric"
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: Criterion */}
      <Modal
        isOpen={isCriterionModalOpen}
        onClose={() => setIsCriterionModalOpen(false)}
        title={isEditingCriterion ? 'Edit Criterion' : 'Add NAAC Criterion'}
        subtitle="Configure primary accreditation dimension (Criterion 1 to 10)."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCriterion} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Criterion Number (1–10) *
              </label>
              <input
                type="number"
                min="1"
                max="10"
                required
                value={criterionForm.criterionNumber}
                onChange={(e) =>
                  setCriterionForm({ ...criterionForm, criterionNumber: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Criterion Weightage *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={criterionForm.weightage}
                onChange={(e) =>
                  setCriterionForm({ ...criterionForm, weightage: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Criterion Title *
            </label>
            <input
              type="text"
              required
              value={criterionForm.title}
              onChange={(e) => setCriterionForm({ ...criterionForm, title: e.target.value })}
              placeholder="e.g. Curricular Aspects"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              value={criterionForm.description}
              onChange={(e) =>
                setCriterionForm({ ...criterionForm, description: e.target.value })
              }
              placeholder="Scope, guidelines, and evaluation focal points..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsCriterionModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingCriterion ? 'Save Changes' : 'Create Criterion'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Key Indicator */}
      <Modal
        isOpen={isKIModalOpen}
        onClose={() => setIsKIModalOpen(false)}
        title={isEditingKI ? 'Edit Key Indicator' : 'Add Key Indicator (KI)'}
        subtitle="Define indicator focal area under the designated criterion."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveKI} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Indicator # (e.g. 1.1) *
              </label>
              <input
                type="text"
                required
                value={kiForm.indicatorNumber}
                onChange={(e) => setKiForm({ ...kiForm, indicatorNumber: e.target.value })}
                placeholder="1.1"
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border font-mono focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Indicator Weightage
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={kiForm.weightage}
                onChange={(e) => setKiForm({ ...kiForm, weightage: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Indicator Title *
            </label>
            <input
              type="text"
              required
              value={kiForm.title}
              onChange={(e) => setKiForm({ ...kiForm, title: e.target.value })}
              placeholder="e.g. Curricular Planning and Implementation"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              value={kiForm.description}
              onChange={(e) => setKiForm({ ...kiForm, description: e.target.value })}
              placeholder="Context and evaluation criteria..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsKIModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingKI ? 'Save Changes' : 'Create Key Indicator'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Metric */}
      <Modal
        isOpen={isMetricModalOpen}
        onClose={() => setIsMetricModalOpen(false)}
        title={isEditingMetric ? 'Edit Metric / Parameter' : 'Add Metric / Parameter'}
        subtitle="Configure qualitative or quantitative assessment parameter."
      >
        <form onSubmit={handleSaveMetric} className="space-y-4">
          <div>
            <label htmlFor="metric-parent" className="block text-xs font-semibold text-slate-700 mb-1">
              Sub-metric of
            </label>
            <select
              id="metric-parent"
              value={metricForm.parentMetricId}
              onChange={(e) => setMetricForm({ ...metricForm, parentMetricId: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              <option value="">None (this is a main metric)</option>
              {frameworkData.criteria
                .flatMap((c) => c.keyIndicators || [])
                .filter((k) => k.id === metricForm.keyIndicatorId)
                .flatMap((k) => k.metrics || [])
                .filter((m) => !m.parentMetricId && m.id !== metricForm.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>{m.metricNumber} {m.name}</option>
                ))}
            </select>
            <p className="text-[10px] text-slate-500 mt-1">
              Sub-metrics such as 3.3.1(a) are what faculty submit KMI data for; the IQAC Sub-Incharge compiles them into the main metric's report.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Metric # (e.g. 1.1.1) *
              </label>
              <input
                type="text"
                required
                value={metricForm.metricNumber}
                onChange={(e) => setMetricForm({ ...metricForm, metricNumber: e.target.value })}
                placeholder="1.1.1"
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border font-mono focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Metric Type *
              </label>
              <select
                value={metricForm.metricType}
                onChange={(e) => setMetricForm({ ...metricForm, metricType: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              >
                <option value="Qualitative (QlM)">Qualitative (QlM)</option>
                <option value="Quantitative (QnM)">Quantitative (QnM)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Metric Weightage
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={metricForm.weightage}
                onChange={(e) => setMetricForm({ ...metricForm, weightage: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Metric Name / Question *
            </label>
            <input
              type="text"
              required
              value={metricForm.name}
              onChange={(e) => setMetricForm({ ...metricForm, name: e.target.value })}
              placeholder="e.g. Curricula developed and implemented with relevance to local/national needs"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Detailed Description & Calculation Formula
            </label>
            <textarea
              rows="3"
              value={metricForm.description}
              onChange={(e) => setMetricForm({ ...metricForm, description: e.target.value })}
              placeholder="Provide exact narrative instructions, formula, or proof requirements..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Benchmark / Document Verification Standard
            </label>
            <input
              type="text"
              value={metricForm.benchmark}
              onChange={(e) => setMetricForm({ ...metricForm, benchmark: e.target.value })}
              placeholder="e.g. BoS minutes, syllabus revision copies, web links"
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsMetricModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              {isEditingMetric ? 'Save Changes' : 'Create Metric'}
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

export default NaacFramework;
