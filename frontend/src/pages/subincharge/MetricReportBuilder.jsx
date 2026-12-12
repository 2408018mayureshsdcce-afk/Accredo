import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  Send,
  ArrowRight,
  Sparkles,
  CheckSquare,
  Square,
  FileText,
  Eye,
  Save,
  Check,
  Building2,
  User as UserIcon,
  HelpCircle
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import StatusTimeline from '../../components/iqac/StatusTimeline';

const MetricReportBuilder = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const urlReportId = searchParams.get('reportId');
  const urlMetricId = searchParams.get('metricId');

  const [hierarchy, setHierarchy] = useState([]);
  const [selectedMetricId, setSelectedMetricId] = useState(urlMetricId || '');
  const [academicYear, setAcademicYear] = useState('2026–2027');

  // Report Form state
  const [reportTitle, setReportTitle] = useState('');
  const [observations, setObservations] = useState('');
  const [currentReport, setCurrentReport] = useState(null);

  // Submissions under this metric
  const [treeData, setTreeData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Verification & Completeness Checklist
  const [checklist, setChecklist] = useState({
    subMetricsVerified: true,
    evidenceAuthenticityChecked: true,
    institutionalSynthesisComplete: true
  });

  // Modals
  const [submitConfirmModalOpen, setSubmitConfirmModalOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 6000);
  };

  useEffect(() => {
    loadHierarchy();
  }, []);

  const loadHierarchy = async () => {
    try {
      const res = await subInchargeDataService.getNaacHierarchy();
      if (res.success && res.hierarchy) {
        setHierarchy(res.hierarchy);
        if (!selectedMetricId && !urlReportId && res.hierarchy.length > 0) {
          let defaultMetric = null;
          for (const crit of res.hierarchy) {
            for (const ind of crit.keyIndicators || []) {
              for (const m of ind.metrics || []) {
                if (!defaultMetric) defaultMetric = m;
                if (m.metricNumber === '3.2.1') {
                  defaultMetric = m;
                  break;
                }
              }
              if (defaultMetric?.metricNumber === '3.2.1') break;
            }
            if (defaultMetric?.metricNumber === '3.2.1') break;
          }
          if (defaultMetric) {
            setSelectedMetricId(defaultMetric.id.toString());
          }
        }
      }
    } catch (err) {
      console.error('Failed to load hierarchy:', err);
    }
  };

  // If reportId is provided, load the existing report
  useEffect(() => {
    if (urlReportId) {
      loadReportById(urlReportId);
    }
  }, [urlReportId]);

  const loadReportById = async (reportId) => {
    try {
      setLoading(true);
      const res = await subInchargeDataService.getMetricReportById(reportId);
      if (res.success && res.report) {
        setCurrentReport(res.report);
        setSelectedMetricId(res.report.metricId?.toString());
        setReportTitle(res.report.title || '');
        setObservations(res.report.observations || '');
        setAcademicYear(res.report.academicYear || '2026–2027');
        // Also load tree for submetric data
        loadTree(res.report.metricId);
      }
    } catch (err) {
      console.error('Failed to load report:', err);
      showFeedback('danger', 'Failed to load metric report draft.');
    } finally {
      setLoading(false);
    }
  };

  // When metric changes, load sub-metric tree
  useEffect(() => {
    if (selectedMetricId && !urlReportId) {
      loadTree(selectedMetricId);
    }
  }, [selectedMetricId]);

  const loadTree = async (metricId) => {
    try {
      setLoading(true);
      const res = await subInchargeDataService.getSubMetricTree(metricId);
      if (res.success) {
        setTreeData(res);
        const activeMetric = res.mainMetric || res.metric;
        if (!urlReportId) {
          setReportTitle(`Compiled Institutional Quality Dossier for Metric ${activeMetric?.metricNumber || ''}: ${activeMetric?.name || ''}`);
          setObservations(
            `The verified data under Metric ${activeMetric?.metricNumber || ''} demonstrates institutional compliance across participating academic departments. All documentation, approvals, and statistical records have been verified.`
          );
        }
      }
    } catch (err) {
      console.error('Failed to load metric tree:', err);
    } finally {
      setLoading(false);
    }
  };

  const buildCompilePayload = () => {
    const activeMetric = treeData?.mainMetric || treeData?.metric;
    const subMetricItems = (treeData?.submissions || [])
      .filter((s) => s.status === 'Verified' || s.status === 'Compiled')
      .map((s) => ({
        kmiSubmissionId: s.id,
        subMetricNumber: s.subMetricNumber,
        subMetricScore: s.quantitativeValue || 0,
        notes: s.verificationRemarks || 'Verified and compiled'
      }));

    return {
      academicYear,
      metricId: activeMetric?.id || selectedMetricId,
      criterionId: activeMetric?.keyIndicator?.criterionId,
      title: reportTitle,
      observations,
      subMetricItems
    };
  };

  // Compile or Save Draft
  const handleSaveDraft = async () => {
    if (!observations.trim()) {
      showFeedback('danger', 'Observations are required for compiling this report.');
      return;
    }
    try {
      setActionLoading(true);
      let res;
      if (currentReport?.id) {
        res = await subInchargeDataService.updateMetricReportDraft(currentReport.id, {
          academicYear,
          title: reportTitle,
          observations
        });
      } else {
        const payload = buildCompilePayload();
        if (payload.subMetricItems.length === 0) {
          showFeedback('danger', 'At least one verified sub-metric is required. Please verify sub-metrics first.');
          setActionLoading(false);
          return;
        }
        res = await subInchargeDataService.compileMetricReport(payload);
      }

      if (res.success) {
        setCurrentReport(res.report);
        showFeedback('success', currentReport?.id ? 'Metric report draft updated successfully!' : 'Metric report draft successfully saved and compiled!');
      } else {
        showFeedback('danger', res.message || 'Failed to save draft.');
      }
    } catch (err) {
      showFeedback('danger', err.response?.data?.message || err.message || 'Error saving report draft.');
    } finally {
      setActionLoading(false);
    }
  };

  // Submit to Coordinator
  const handleConfirmSubmit = async () => {
    let reportIdToSubmit = currentReport?.id;

    // If report isn't compiled in state yet, compile it first
    if (!reportIdToSubmit) {
      try {
        setActionLoading(true);
        const payload = buildCompilePayload();
        if (payload.subMetricItems.length === 0) {
          showFeedback('danger', 'At least one verified sub-metric is required before submitting to Coordinator.');
          setSubmitConfirmModalOpen(false);
          setActionLoading(false);
          return;
        }
        const compileRes = await subInchargeDataService.compileMetricReport(payload);
        if (!compileRes.success) {
          showFeedback('danger', compileRes.message || 'Failed to compile report prior to submission.');
          setSubmitConfirmModalOpen(false);
          setActionLoading(false);
          return;
        }
        reportIdToSubmit = compileRes.report.id;
        setCurrentReport(compileRes.report);
      } catch (err) {
        showFeedback('danger', err.response?.data?.message || err.message || 'Error preparing report for submission.');
        setSubmitConfirmModalOpen(false);
        setActionLoading(false);
        return;
      }
    }

    try {
      setActionLoading(true);
      const res = await subInchargeDataService.submitMetricReportToCoordinator(reportIdToSubmit);
      if (res.success) {
        setSubmitConfirmModalOpen(false);
        setCurrentReport(res.report);
        showFeedback('success', 'Report successfully submitted to IQAC Coordinator for evaluation!');
        setTimeout(() => {
          navigate('/subincharge/my-reports');
        }, 1500);
      } else {
        showFeedback('danger', res.message || 'Submission failed.');
      }
    } catch (err) {
      showFeedback('danger', err.response?.data?.message || err.message || 'Error submitting report.');
    } finally {
      setActionLoading(false);
    }
  };

  const isAllChecklistPassed =
    checklist.subMetricsVerified &&
    checklist.evidenceAuthenticityChecked &&
    checklist.institutionalSynthesisComplete &&
    observations.trim().length > 10;

  const isSubmitted = currentReport?.status === 'Submitted to Coordinator' || currentReport?.status === 'Finalized';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-brand-border gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-muted">
              <span>Workflow Step 8 & 9</span>
              <span>&bull;</span>
              <span>Dossier Compilation</span>
            </div>
            <h1 className="text-xl font-bold text-brand-dark flex items-center gap-2 mt-1">
              <FileSpreadsheet className="w-5 h-5 text-brand-cyan" />
              <span>Metric Report Builder</span>
            </h1>
            <p className="text-xs text-brand-muted mt-0.5">
              Consolidate verified sub-metric contributions, compose institutional synthesis, and transmit the final dossier to the IQAC Coordinator.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-brand-muted">Academic Cycle:</span>
            <span className="text-xs font-bold text-brand-cyan bg-cyan-50 px-2.5 py-1 rounded-md border border-cyan-100">
              {academicYear}
            </span>
            {currentReport && (
              <Badge status={currentReport.status} />
            )}
          </div>
        </div>

        {feedback.message && (
          <div
            className={`mt-4 p-3 rounded-lg text-xs font-medium border flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Metric Selector (disabled if report already loaded/submitted) */}
        {!urlReportId && (
          <div className="mt-4 max-w-xl">
            <label className="block text-xs font-bold text-brand-dark mb-1">
              Select Target Main Metric to Synthesize:
            </label>
            <select
              value={selectedMetricId}
              disabled={isSubmitted}
              onChange={(e) => setSelectedMetricId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-brand-border bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan font-semibold text-brand-dark"
            >
              {hierarchy.map((crit) => (
                <optgroup key={crit.id} label={`Criterion ${crit.criterionNumber}: ${crit.title}`}>
                  {crit.keyIndicators?.map((ind) =>
                    ind.metrics?.map((m) => (
                      <option key={m.id} value={m.id}>
                        Metric {m.metricNumber}: {(m.name || '').substring(0, 75)}...
                      </option>
                    ))
                  )}
                </optgroup>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-brand-border">
          <div className="w-10 h-10 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-brand-muted mt-3">Loading metric dossier data...</p>
        </div>
      ) : treeData ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Column (8 cols): Report Form & Bundled Sub-metrics */}
          <div className="lg:col-span-8 space-y-6">
            {/* Report Metadata Card */}
            <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
              <div>
                <label className="block text-xs font-bold text-brand-dark mb-1">
                  Metric Report Dossier Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={isSubmitted}
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan font-medium text-brand-dark"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-brand-dark">
                    Sub Incharge Observations & Executive Analysis <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-brand-muted">Required for Coordinator review</span>
                </div>
                <textarea
                  rows={5}
                  disabled={isSubmitted}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Detail institutional strengths, methodologies, verification checks, and recommendations for this metric..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan text-brand-dark"
                />
              </div>
            </div>

            {/* Compiled Sub-Metrics Table */}
            <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden">
              <div className="p-4 border-b border-brand-border flex items-center justify-between bg-gray-50/50">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-brand-cyan" />
                  <h3 className="text-sm font-bold text-brand-dark">
                    Synthesized Sub-Metric Contributions ({treeData.submissions.length})
                  </h3>
                </div>
                <span className="text-xs text-brand-muted">
                  Metric {(treeData.mainMetric || treeData.metric)?.metricNumber}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-brand-border bg-gray-50 text-[11px] font-semibold text-brand-muted uppercase">
                      <th className="py-2.5 px-4">Sub-Metric</th>
                      <th className="py-2.5 px-4">Faculty In-Charge</th>
                      <th className="py-2.5 px-4">Department</th>
                      <th className="py-2.5 px-4 text-center">Evidence Dossiers</th>
                      <th className="py-2.5 px-4">Verification Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border text-xs">
                    {treeData.submissions.map((sub, idx) => (
                      <tr key={sub.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-4 font-bold text-brand-dark">
                          {sub.subMetricNumber || `Item ${idx + 1}`}
                        </td>
                        <td className="py-3 px-4 text-brand-dark">
                          <div className="flex items-center gap-1.5 font-medium">
                            <UserIcon className="w-3.5 h-3.5 text-brand-muted" />
                            <span>{sub.facultyIncharge?.fullName || 'Faculty Member'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-brand-muted">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-brand-muted" />
                            <span>{sub.department?.name || 'General'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-50 text-brand-cyan font-bold text-[11px] border border-cyan-100">
                            <FileText className="w-3 h-3" />
                            {sub.evidenceFiles?.length || 0} Files
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={sub.status}>{sub.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Document Evidence Viewer Links */}
            {treeData.submissions.some((s) => s.evidenceFiles?.length > 0) && (
              <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
                <h4 className="text-xs font-bold text-brand-dark mb-3 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-brand-cyan" />
                  <span>Associated Documentary Evidence Files</span>
                </h4>
                <div className="flex flex-wrap gap-2">
                  {treeData.submissions.flatMap((s) =>
                    (s.evidenceFiles || []).map((doc, dIdx) => (
                      <button
                        key={`${s.id}-${dIdx}`}
                        type="button"
                        onClick={() => setSelectedDoc(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-border bg-gray-50 hover:bg-cyan-50 hover:border-cyan-200 text-xs text-brand-dark transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-brand-cyan" />
                        <span className="font-medium truncate max-w-[180px]">{doc.name}</span>
                        <Eye className="w-3 h-3 text-brand-muted" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar (4 cols): Checklist, Submission Actions, Timeline */}
          <div className="lg:col-span-4 space-y-6">
            {/* Completeness Checklist Card */}
            <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-brand-dark flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-brand-cyan" />
                <span>Pre-Submission Checklist</span>
              </h3>
              <p className="text-xs text-brand-muted">
                Ensure all quality benchmarks are fulfilled prior to transmitting to Coordinator.
              </p>

              <div className="space-y-3 pt-2 border-t border-brand-border">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={checklist.subMetricsVerified}
                    onChange={(e) =>
                      setChecklist({ ...checklist, subMetricsVerified: e.target.checked })
                    }
                    className="mt-0.5 rounded border-gray-300 text-brand-cyan focus:ring-brand-cyan"
                  />
                  <span className="text-brand-dark font-medium leading-snug">
                    All sub-metrics ({treeData.verifiedSubmissions}/{treeData.totalSubmissions}) verified and validated
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={checklist.evidenceAuthenticityChecked}
                    onChange={(e) =>
                      setChecklist({ ...checklist, evidenceAuthenticityChecked: e.target.checked })
                    }
                    className="mt-0.5 rounded border-gray-300 text-brand-cyan focus:ring-brand-cyan"
                  />
                  <span className="text-brand-dark font-medium leading-snug">
                    Primary institutional evidence and attendance dossiers cross-checked
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={checklist.institutionalSynthesisComplete}
                    onChange={(e) =>
                      setChecklist({ ...checklist, institutionalSynthesisComplete: e.target.checked })
                    }
                    className="mt-0.5 rounded border-gray-300 text-brand-cyan focus:ring-brand-cyan"
                  />
                  <span className="text-brand-dark font-medium leading-snug">
                    Sub Incharge observations and executive analysis completed
                  </span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-brand-border space-y-2">
                {!isSubmitted ? (
                  <>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleSaveDraft}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-brand-border bg-white hover:bg-gray-50 text-xs font-bold text-brand-dark shadow-sm transition-colors"
                    >
                      <Save className="w-3.5 h-3.5 text-brand-muted" />
                      <span>{actionLoading ? 'Saving...' : 'Save Report Draft'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!isAllChecklistPassed || actionLoading}
                      onClick={() => setSubmitConfirmModalOpen(true)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold shadow-sm transition-all ${
                        isAllChecklistPassed
                          ? 'bg-brand-cyan hover:bg-cyan-600 text-white cursor-pointer hover:shadow'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit to IQAC Coordinator</span>
                    </button>
                  </>
                ) : (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-center space-y-1">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
                    <span className="text-xs font-bold text-emerald-800 block">
                      Submitted to IQAC Coordinator
                    </span>
                    <p className="text-[11px] text-emerald-700">
                      Report is currently awaiting Coordinator evaluation (Step 10–13).
                    </p>
                    <Link
                      to="/subincharge/my-reports"
                      className="inline-block mt-2 text-xs font-semibold text-brand-cyan hover:underline"
                    >
                      Track in My Reports &rarr;
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Audit / Timeline Card */}
            {(currentReport?.history || currentReport?.reviewHistory)?.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
                <h4 className="text-xs font-bold text-brand-dark mb-3 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-brand-cyan" />
                  <span>Report Review Trail</span>
                </h4>
                <StatusTimeline history={currentReport.history || currentReport.reviewHistory} />
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Submit to Coordinator Confirmation Modal */}
      <Modal
        isOpen={submitConfirmModalOpen}
        onClose={() => setSubmitConfirmModalOpen(false)}
        title="Submit Metric Report to Coordinator"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-brand-dark leading-relaxed">
            Are you sure you want to officially forward this compiled Metric Report to the{' '}
            <strong>IQAC Coordinator</strong>?
          </p>
          <div className="p-3 bg-cyan-50 border border-cyan-200 rounded-lg text-xs text-cyan-900">
            <strong>Handoff Notice (Workflow Step 9):</strong> Once submitted, this report will appear in the IQAC Coordinator's evaluation queue. You will not be able to edit it unless returned with feedback.
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setSubmitConfirmModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-dark"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleConfirmSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-cyan hover:bg-cyan-600 text-white text-xs font-bold shadow-sm"
            >
              {actionLoading ? 'Transmitting...' : 'Confirm & Transmit'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Document Viewer Modal */}
      <DocumentViewerModal
        isOpen={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        document={selectedDoc}
      />
    </div>
  );
};

export default MetricReportBuilder;
