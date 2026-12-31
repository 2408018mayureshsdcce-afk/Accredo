import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  RotateCcw,
  CheckSquare,
  Square,
  AlertTriangle,
  User,
  Clock,
  Layers,
  ArrowLeft,
  Eye,
  FileText,
  Search,
  Database
} from 'lucide-react';
import { iqacDataService } from '../../services/iqacDataService';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import StatusTimeline from '../../components/iqac/StatusTimeline';
import EmptyState from '../../components/common/EmptyState';

const MetricReportReview = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedReportId = searchParams.get('reportId');

  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Completeness Checklist State
  const [checklist, setChecklist] = useState({
    subMetricsVerified: false,
    evidenceAuthenticityChecked: false,
    quantitativeTotalsReconciled: false,
    qualitativeNarrativeBenchmarked: false
  });
  const resetChecklist = () => setChecklist({
    subMetricsVerified: false,
    evidenceAuthenticityChecked: false,
    quantitativeTotalsReconciled: false,
    qualitativeNarrativeBenchmarked: false
  });

  // Decision Modal State
  const [isAcceptModalOpen, setIsAcceptModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [coordinatorSuggestions, setCoordinatorSuggestions] = useState('');

  // Evidence Viewer
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await iqacDataService.getMetricReports({ status: statusFilter });
      if (res.success) {
        setReports(res.reports || []);
      }
    } catch (err) {
      console.error('Failed to load metric reports:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchReportDetail = async (id) => {
    try {
      setLoading(true);
      let res = await iqacDataService.getMetricReportById(id);
      // Opening a freshly submitted dossier starts its evaluation.
      if (res.success && res.report.status === 'Submitted to Coordinator') {
        res = await iqacDataService.startEvaluation(id);
      }
      if (res.success) {
        resetChecklist();
        setSelectedReport(res.report);
      }
    } catch (err) {
      console.error('Failed to load report detail:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedReportId) {
      fetchReportDetail(selectedReportId);
    } else {
      setSelectedReport(null);
      fetchReports();
    }
  }, [selectedReportId, statusFilter]);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 6000);
  };

  const handleToggleChecklist = (key) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // 1. Accept and Finalize into Central Repository
  const handleAccept = async () => {
    try {
      setActionLoading(true);
      const res = await iqacDataService.evaluateMetricReport(selectedReport.id, {
        decision: 'Accept',
        suggestions: coordinatorSuggestions,
        completenessChecklist: checklist
      });
      if (res.success) {
        setSelectedReport(res.report);
        setIsAcceptModalOpen(false);
        setCoordinatorSuggestions('');
        showFeedback('success', 'Metric report accepted, finalized, and stored in NAAC central repository!');
      }
    } catch (err) {
      showFeedback('danger', err.response?.data?.message || 'Failed to accept metric report.');
    } finally {
      setActionLoading(false);
    }
  };

  // 2. Return to Sub Incharge with suggestions
  const handleReturn = async () => {
    if (!coordinatorSuggestions || !coordinatorSuggestions.trim()) {
      showFeedback('danger', 'Suggestions / remarks are mandatory when returning a metric report.');
      return;
    }

    try {
      setActionLoading(true);
      const res = await iqacDataService.evaluateMetricReport(selectedReport.id, {
        decision: 'Return',
        suggestions: coordinatorSuggestions,
        completenessChecklist: checklist
      });
      if (res.success) {
        setSelectedReport(res.report);
        setIsReturnModalOpen(false);
        setCoordinatorSuggestions('');
        showFeedback('warning', 'Metric report returned to Sub-Incharge with corrective directives.');
      }
    } catch (err) {
      showFeedback('danger', err.response?.data?.message || 'Failed to return metric report.');
    } finally {
      setActionLoading(false);
    }
  };

  // If viewing single report detail
  if (selectedReport) {
    const isFinalized = selectedReport.status === 'Finalized';
    const isReturned = selectedReport.status === 'Returned';
    const allChecked = Object.values(checklist).every(Boolean);

    return (
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between pb-4 border-b border-brand-border">
          <button
            onClick={() => setSearchParams({})}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 hover:text-brand-cyan transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Metric Reports List</span>
          </button>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-brand-muted">Report Status:</span>
            <Badge variant={selectedReport.status}>{selectedReport.status}</Badge>
          </div>
        </div>

        {feedback.message && (
          <div className={`p-3.5 rounded-xl text-xs font-medium border flex items-center space-x-2 ${
            feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}>
            <span className="w-2 h-2 rounded-full bg-current" />
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (8 cols): Report synthesis & compiled sub-metrics */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm space-y-4">
              <div>
                <span className="px-2 py-0.5 text-[10px] font-bold text-brand-cyan bg-cyan-50 rounded border border-cyan-100 uppercase tracking-wider">
                  Criterion {selectedReport.criterion?.criterionNumber}: {selectedReport.criterion?.title}
                </span>
                <h2 className="text-base font-bold text-slate-800 mt-1 leading-snug">
                  {selectedReport.title}
                </h2>
                <p className="text-xs text-brand-muted mt-0.5">
                  Parent Metric: <strong className="text-slate-700">{selectedReport.metric?.metricNumber}</strong> — {selectedReport.metric?.name}
                </p>
              </div>

              {/* Sub Incharge & Compilation Meta */}
              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                <div>
                  <span className="text-[10px] text-brand-muted uppercase tracking-wider block font-bold">Compiled By</span>
                  <span className="font-semibold text-slate-800 block truncate">{selectedReport.subIncharge?.fullName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-brand-muted uppercase tracking-wider block font-bold">Academic Cycle</span>
                  <span className="font-semibold text-slate-800 block">{selectedReport.academicYear}</span>
                </div>
                <div>
                  <span className="text-[10px] text-brand-muted uppercase tracking-wider block font-bold">Submitted Date</span>
                  <span className="font-semibold text-slate-800 block">
                    {selectedReport.submittedToCoordinatorAt
                      ? new Date(selectedReport.submittedToCoordinatorAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                      : 'Recent'}
                  </span>
                </div>
              </div>

              {/* Synthesis Observations */}
              <div className="space-y-1.5 pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Sub-Incharge Consolidated Observations & Synthesis
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-200 font-medium">
                  {selectedReport.observations}
                </p>
              </div>
            </div>

            {/* Compiled Sub-Metrics Items Table */}
            <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
                Compiled Sub-Metric Items & Departmental Proofs
              </h3>

              <div className="space-y-3">
                {selectedReport.items?.map((item) => {
                  const subKmi = item.kmiSubmission;
                  const parsedEvidence = subKmi?.evidenceFiles || [];

                  return (
                    <div key={item.id} className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-0.5 bg-slate-800 text-white rounded font-mono text-xs font-bold">
                            {item.subMetricNumber}
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {subKmi?.submissionTitle || `Sub-metric item ${item.subMetricNumber}`}
                          </span>
                        </div>
                        <Badge variant={item.isVerified ? 'Verified' : 'Needs Correction'}>
                          {item.isVerified ? 'Sub-metric Verified' : 'Unverified'}
                        </Badge>
                      </div>

                      {/* Sub-metric details */}
                      <p className="text-xs text-slate-600">
                        {subKmi?.qualitativeNarrative}
                      </p>

                      {/* Quantitative Value & Evidence Files */}
                      <div className="flex flex-wrap items-center justify-between text-xs pt-2 border-t border-slate-200 text-slate-500 gap-2">
                        <span>
                          Reported Quantitative Score: <strong className="text-slate-800">{subKmi?.quantitativeValue || item.subMetricScore}</strong>
                        </span>

                        {parsedEvidence.length > 0 && (
                          <div className="flex items-center space-x-2">
                            <span className="text-[11px] text-brand-muted">Proofs:</span>
                            {parsedEvidence.map((f, fIdx) => (
                              <button
                                key={fIdx}
                                onClick={() => {
                                  setSelectedDoc(f);
                                  setIsDocModalOpen(true);
                                }}
                                className="text-xs font-semibold text-brand-cyan hover:underline inline-flex items-center space-x-1"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{f.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column (4 cols): Evaluation Checklist, Coordinator Decision, Audit Trail */}
          <div className="lg:col-span-4 space-y-6">
            {/* Completeness Checklist Panel */}
            <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
                Coordinator Evaluation Checklist
              </h3>

              <div className="space-y-2.5">
                {[
                  { key: 'subMetricsVerified', label: 'All sub-metrics verified by Sub-Incharge' },
                  { key: 'evidenceAuthenticityChecked', label: 'Primary evidence files audited & authentic' },
                  { key: 'quantitativeTotalsReconciled', label: 'Quantitative figures cross-reconciled' },
                  { key: 'qualitativeNarrativeBenchmarked', label: 'Narrative satisfies NAAC A++ rubric' }
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(checklist[item.key])}
                    onClick={() => handleToggleChecklist(item.key)}
                    disabled={isFinalized}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-start space-x-2.5 transition-colors disabled:cursor-default"
                  >
                    {checklist[item.key] ? (
                      <CheckSquare className="w-4 h-4 text-brand-cyan flex-shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-300 flex-shrink-0 mt-0.5" />
                    )}
                    <span className={`text-xs ${checklist[item.key] ? 'font-medium text-slate-800' : 'text-slate-500'}`}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Coordinator Evaluation Decision (Steps 12 & 13) */}
            <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
                Evaluation Decision
              </h3>

              {isFinalized ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1 text-xs text-emerald-800">
                  <div className="flex items-center space-x-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Accepted & Finalized</span>
                  </div>
                  <p className="text-[11px] text-emerald-700">
                    This compiled metric report is stored in the Central Repository for institutional AQAR/SSR submission.
                  </p>
                </div>
              ) : isReturned ? (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1 text-xs text-rose-800">
                  <span className="font-bold block">Status: Returned with Feedback</span>
                  <p className="text-[11px] italic">"{selectedReport.coordinatorSuggestions}"</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => setIsAcceptModalOpen(true)}
                      disabled={actionLoading || !allChecked}
                      title={allChecked ? '' : 'Complete the evaluation checklist first'}
                      className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center justify-center space-x-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Accept & Finalize Report</span>
                    </button>

                    <button
                      onClick={() => setIsReturnModalOpen(true)}
                      disabled={actionLoading}
                      className="w-full py-2.5 px-3 border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-bold rounded-lg transition-colors flex items-center justify-center space-x-1.5"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Return with Suggestions</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Status Timeline */}
            <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
                Metric Review History
              </h3>
              <StatusTimeline history={selectedReport.history || []} />
            </div>
          </div>
        </div>

        {/* Modal: Accept Confirmation */}
        <Modal
          isOpen={isAcceptModalOpen}
          onClose={() => setIsAcceptModalOpen(false)}
          title="Accept & Finalize Metric Report"
          subtitle="Finalizing archives this comprehensive report into the central institutional NAAC repository."
        >
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
              Checklist verification passed. This metric report will be archived under Criterion {selectedReport.criterion?.criterionNumber}.
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Coordinator Evaluation Notes (Optional)
              </label>
              <textarea
                rows={3}
                value={coordinatorSuggestions}
                onChange={(e) => setCoordinatorSuggestions(e.target.value)}
                placeholder="Enter validation observations or archive notes..."
                className="block w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-brand-border">
              <button
                onClick={() => setIsAcceptModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAccept}
                disabled={actionLoading}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
              >
                {actionLoading ? 'Finalizing...' : 'Confirm Acceptance & Store'}
              </button>
            </div>
          </div>
        </Modal>

        {/* Modal: Return Confirmation */}
        <Modal
          isOpen={isReturnModalOpen}
          onClose={() => setIsReturnModalOpen(false)}
          title="Return Metric Report to Sub-Incharge"
          subtitle="Coordinator suggestions and remarks are strictly mandatory for returning."
        >
          <div className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
              The Sub-Incharge will receive this directive to correct the compiled data, observations, or evidence proofs.
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Corrective Suggestions & Feedback *
              </label>
              <textarea
                rows={4}
                required
                value={coordinatorSuggestions}
                onChange={(e) => setCoordinatorSuggestions(e.target.value)}
                placeholder="Explain the required revisions, missing data, or documentation criteria..."
                className="block w-full px-3 py-2 text-xs rounded-lg border border-rose-300 bg-rose-50/20 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-brand-border">
              <button
                onClick={() => setIsReturnModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReturn}
                disabled={!coordinatorSuggestions.trim() || actionLoading}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-sm disabled:opacity-50"
              >
                {actionLoading ? 'Returning...' : 'Return with Suggestions'}
              </button>
            </div>
          </div>
        </Modal>

        {/* Document Viewer Modal */}
        <DocumentViewerModal
          isOpen={isDocModalOpen}
          onClose={() => setIsDocModalOpen(false)}
          document={selectedDoc}
        />
      </div>
    );
  }

  // Reports List View
  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
              <FileSpreadsheet className="w-4 h-4 text-brand-cyan" />
              <span>Metric Reports Evaluation Queue</span>
            </h2>
            <p className="text-xs text-brand-muted">
              Steps 10–13: Evaluate compiled metric reports submitted by Sub-Incharges and finalize into repository
            </p>
          </div>

          <div className="w-full sm:w-64">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
            >
              <option value="">All Statuses</option>
              <option value="Submitted to Coordinator">Submitted to Coordinator (Awaiting Review)</option>
              <option value="Under Evaluation">Under Evaluation</option>
              <option value="Finalized">Finalized in Repository</option>
              <option value="Returned">Returned to Sub-Incharge</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-brand-muted">Loading metric reports...</div>
        ) : reports.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="No metric reports found"
            description="Sub-Incharges will compile and submit metric reports here for your evaluation."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-brand-border text-left text-xs">
              <thead className="bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Metric Report</th>
                  <th className="px-4 py-3">NAAC Criterion</th>
                  <th className="px-4 py-3">Sub-Incharge</th>
                  <th className="px-4 py-3">Compiled Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 max-w-xs">
                      <span className="font-bold text-slate-800 block truncate" title={rep.title}>
                        {rep.title}
                      </span>
                      <span className="text-[10px] text-brand-cyan font-medium block mt-0.5">
                        Metric {rep.metric?.metricNumber} • {rep.metric?.metricType}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-semibold text-slate-700 block">
                        Criterion {rep.criterion?.criterionNumber}
                      </span>
                      <span className="text-[10px] text-slate-500 block truncate max-w-[140px]">
                        {rep.criterion?.title}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-semibold text-slate-700 block">{rep.subIncharge?.fullName}</span>
                      <span className="text-[10px] text-slate-400 block">{rep.academicYear}</span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-bold text-slate-700">{rep.items?.length || 0} sub-metrics</span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Badge variant={rep.status}>{rep.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <button
                        onClick={() => setSearchParams({ reportId: rep.id })}
                        className="px-3 py-1.5 text-xs font-bold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg shadow-sm transition-all"
                      >
                        Evaluate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default MetricReportReview;
