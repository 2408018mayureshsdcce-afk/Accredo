import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  FileCheck,
  Eye,
  FileText,
  CornerDownRight,
  Send,
  HelpCircle,
  ChevronRight,
  FolderCheck,
  Building2,
  User as UserIcon,
  Check,
  X
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/iqac/ConfirmDialog';

const VerifyCompileScreen = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [hierarchy, setHierarchy] = useState([]);
  const [selectedMetricId, setSelectedMetricId] = useState(searchParams.get('metricId') || '');
  const [treeData, setTreeData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);

  // Document preview
  const [selectedDoc, setSelectedDoc] = useState(null);

  // Correction Modal State
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [targetSubmission, setTargetSubmission] = useState(null);
  const [correctionRemarks, setCorrectionRemarks] = useState('');
  const [correctionError, setCorrectionError] = useState('');

  // Verify Confirmation
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyNotes, setVerifyNotes] = useState('');

  // Compile Modal State
  const [compileModalOpen, setCompileModalOpen] = useState(false);
  const [observations, setObservations] = useState('');

  useEffect(() => {
    loadHierarchy();
  }, []);

  useEffect(() => {
    if (selectedMetricId) {
      loadTree(selectedMetricId);
    }
  }, [selectedMetricId]);

  const loadHierarchy = async () => {
    try {
      const res = await subInchargeDataService.getNaacHierarchy();
      if (res.success && res.hierarchy) {
        setHierarchy(res.hierarchy);
        // Default to Metric 3.2.1 if present, otherwise first available metric
        if (!selectedMetricId && res.hierarchy.length > 0) {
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
      console.error('Failed to load NAAC hierarchy:', err);
    }
  };

  const loadTree = async (metricId) => {
    try {
      setLoading(true);
      setError(null);
      const res = await subInchargeDataService.getSubMetricTree(metricId);
      if (res.success) {
        setTreeData(res);
      } else {
        setError(res.message || 'Failed to load metric verification tree');
      }
    } catch (err) {
      console.error('Error fetching tree:', err);
      setError(err.response?.data?.message || err.message || 'Error fetching verification data');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenVerifyModal = (sub) => {
    setTargetSubmission(sub);
    setVerifyNotes('Verified all primary quantitative numbers and uploaded supporting evidence.');
    setVerifyModalOpen(true);
  };

  const handleConfirmVerify = async () => {
    if (!targetSubmission) return;
    try {
      setActionLoading(true);
      const res = await subInchargeDataService.verifySubMetric(targetSubmission.id, {
        status: 'Verified',
        remarks: verifyNotes
      });
      if (res.success) {
        setVerifyModalOpen(false);
        setTargetSubmission(null);
        await loadTree(selectedMetricId);
      } else {
        alert(res.message || 'Verification failed');
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Error verifying sub-metric');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenCorrectionModal = (sub) => {
    setTargetSubmission(sub);
    setCorrectionRemarks('');
    setCorrectionError('');
    setCorrectionModalOpen(true);
  };

  const handleSubmitCorrection = async () => {
    if (!correctionRemarks.trim()) {
      setCorrectionError('Remarks are strictly mandatory when requesting correction.');
      return;
    }
    try {
      setActionLoading(true);
      const res = await subInchargeDataService.verifySubMetric(targetSubmission.id, {
        status: 'Needs Correction',
        remarks: correctionRemarks.trim()
      });
      if (res.success) {
        setCorrectionModalOpen(false);
        setTargetSubmission(null);
        setCorrectionRemarks('');
        await loadTree(selectedMetricId);
      } else {
        setCorrectionError(res.message || 'Failed to request correction');
      }
    } catch (err) {
      setCorrectionError(err.response?.data?.message || err.message || 'Error sending correction request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompileReport = async () => {
    const activeMetric = treeData?.mainMetric || treeData?.metric;
    const subMetricItems = (treeData?.submissions || [])
      .filter((s) => s.status === 'Verified' || s.status === 'Compiled')
      .map((s) => ({
        kmiSubmissionId: s.id,
        subMetricNumber: s.subMetricNumber,
        subMetricScore: s.quantitativeValue || 0,
        notes: s.verificationRemarks || 'Verified and compiled'
      }));

    try {
      setActionLoading(true);
      const res = await subInchargeDataService.compileMetricReport({
        metricId: activeMetric?.id || selectedMetricId,
        criterionId: activeMetric?.keyIndicator?.criterionId,
        title: `Compiled Institutional Report on Metric ${activeMetric?.metricNumber || ''}: ${activeMetric?.name || 'Quality Dossier'}`,
        observations: observations.trim() || 'All sub-metric evidence compiled and verified according to NAAC standard guidelines.',
        subMetricItems
      });
      if (res.success) {
        setCompileModalOpen(false);
        navigate(`/subincharge/report-builder?reportId=${res.report.id}`);
      } else {
        alert(res.message || 'Failed to compile report');
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Error compiling report');
    } finally {
      setActionLoading(false);
    }
  };

  const activeMetric = treeData?.mainMetric || treeData?.metric;
  const isAllVerified = treeData && treeData.readyToCompile;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-brand-border">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-muted">
            <span>Workflow Step 7</span>
            <span>&bull;</span>
            <span>Quality Verification</span>
          </div>
          <h1 className="text-2xl font-bold text-brand-dark mt-1">Verify & Compile Sub-Metrics</h1>
          <p className="text-sm text-brand-muted mt-0.5">
            Audit faculty KMI submissions, review evidence, and synthesize verified sub-metrics into the Main Metric Report.
          </p>
        </div>

        {/* Metric Selector Dropdown */}
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-brand-dark whitespace-nowrap">
            Select Main Metric:
          </label>
          <select
            value={selectedMetricId}
            onChange={(e) => setSelectedMetricId(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-brand-border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-cyan font-medium text-brand-dark max-w-xs"
          >
            {hierarchy.map((crit) => (
              <optgroup key={crit.id} label={`Criterion ${crit.criterionNumber}: ${(crit.title || '').substring(0, 35)}...`}>
                {crit.keyIndicators?.map((ind) =>
                  ind.metrics?.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.metricNumber} - {(m.name || '').substring(0, 50)}...
                    </option>
                  ))
                )}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-brand-border">
          <div className="w-10 h-10 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-brand-muted mt-3">Loading sub-metric verification tree...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <h3 className="text-base font-semibold text-red-800">Unable to load verification tree</h3>
          <p className="text-sm text-red-600 mt-1">{error}</p>
        </div>
      ) : treeData ? (
        <>
          {/* Main Metric Information Banner */}
          <div className="bg-white rounded-xl border border-brand-border p-5 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-100 text-brand-cyan border border-cyan-200">
                    Metric {activeMetric?.metricNumber}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                    {activeMetric?.metricType || 'Quantitative'}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-brand-dark">{activeMetric?.name}</h2>
                {activeMetric?.description && (
                  <p className="text-xs text-brand-muted max-w-3xl">{activeMetric.description}</p>
                )}
              </div>

              {/* Status & Compile Action Pill */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-brand-light p-3.5 rounded-xl border border-brand-border">
                <div className="text-left sm:text-right">
                  <div className="text-xs text-brand-muted font-medium">Verification Progress</div>
                  <div className="text-sm font-bold text-brand-dark">
                    <span className={isAllVerified ? 'text-emerald-600' : 'text-amber-600'}>
                      {treeData.verifiedSubmissions}
                    </span>{' '}
                    of {treeData.totalSubmissions} Sub-Metrics Verified
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!isAllVerified || actionLoading}
                  onClick={() => setCompileModalOpen(true)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                    isAllVerified
                      ? 'bg-brand-cyan hover:bg-cyan-600 text-white cursor-pointer hover:shadow'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                  title={
                    isAllVerified
                      ? 'Compile verified sub-metrics into a cohesive Metric Report'
                      : 'All sub-metrics must be verified before compilation'
                  }
                >
                  <FolderCheck className="w-4 h-4" />
                  <span>Compile into Main Metric Report</span>
                </button>
              </div>
            </div>

            {!isAllVerified && treeData.totalSubmissions > 0 && (
              <div className="mt-4 p-3 bg-amber-50/80 border border-amber-200 rounded-lg flex items-center gap-2.5 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  <strong>Action Required:</strong> To enable report compilation, all pending sub-metrics below must be audited and marked as <strong>Verified</strong>. If any item has inaccuracies, request correction from the faculty.
                </span>
              </div>
            )}
          </div>

          {/* Sub-Metric Verification List / Tree */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-brand-dark flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-cyan" />
                <span>Sub-Metric Verification Items ({treeData.submissions.length})</span>
              </h3>
              <span className="text-xs text-brand-muted">
                Audit each department's contribution and supporting evidence dossiers
              </span>
            </div>

            {treeData.submissions.length === 0 ? (
              <div className="bg-white rounded-xl border border-brand-border p-12 text-center">
                <Layers className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-brand-dark">No KMI submissions found for this metric</p>
                <p className="text-xs text-brand-muted mt-1">
                  Faculty in-charges have not submitted data for this metric yet.
                </p>
              </div>
            ) : (
              treeData.submissions.map((sub, index) => {
                const isVerified = sub.status === 'Verified' || sub.status === 'Compiled';
                const isNeedsCorrection = sub.status === 'Needs Correction';

                return (
                  <div
                    key={sub.id}
                    className={`bg-white rounded-xl border transition-all ${
                      isVerified
                        ? 'border-emerald-200 shadow-xs'
                        : isNeedsCorrection
                        ? 'border-amber-200 shadow-xs'
                        : 'border-brand-border shadow-xs'
                    }`}
                  >
                    {/* Item Header */}
                    <div className="p-5">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                              isVerified
                                ? 'bg-emerald-100 text-emerald-700'
                                : isNeedsCorrection
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {index + 1}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-brand-dark text-base">
                                {sub.subMetricNumber || `Sub-metric ${index + 1}`}
                              </span>
                              <Badge variant={sub.status}>{sub.status}</Badge>
                              <span className="text-xs text-brand-muted flex items-center gap-1">
                                <Building2 className="w-3 h-3" />
                                {sub.department?.name || 'Institutional'}
                              </span>
                            </div>
                            <p className="text-xs text-brand-muted mt-0.5">
                              Faculty In-Charge: <strong className="text-brand-dark">{sub.facultyIncharge?.fullName || 'Faculty Member'}</strong> &bull; Submitted on {new Date(sub.submittedAt || sub.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        {/* Verification Action Buttons */}
                        <div className="flex items-center gap-2 self-end md:self-auto">
                          <Link
                            to={`/subincharge/kmis/${sub.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-brand-border hover:bg-gray-50 text-xs font-medium text-brand-dark"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Full Details</span>
                          </Link>

                          {sub.status !== 'Compiled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenCorrectionModal(sub)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                  isNeedsCorrection
                                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                    : 'border border-amber-300 text-amber-700 hover:bg-amber-50'
                                }`}
                              >
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span>Request Correction</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenVerifyModal(sub)}
                                className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                  isVerified
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isVerified ? 'Verified ✓' : 'Verify Sub-Metric'}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Faculty Remarks & Verification Comments */}
                      <div className="mt-4 pt-4 border-t border-brand-border grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <span className="font-semibold text-brand-dark block mb-1">Faculty Remarks / Narrative:</span>
                          <p className="text-brand-muted leading-relaxed">
                            {sub.facultyRemarks || sub.qualitativeNarrative || 'No specific remarks provided with this submission.'}
                          </p>
                        </div>

                        {sub.verifications && sub.verifications.length > 0 ? (
                          <div
                            className={`p-3 rounded-lg border ${
                              sub.verifications[0].status === 'Verified'
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-amber-50/70 border-amber-200'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-brand-dark">Latest Verification Log:</span>
                              <span className="text-[10px] text-brand-muted">
                                {new Date(sub.verifications[0].createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-brand-dark leading-relaxed">
                              {sub.verifications[0].remarks || 'Verified without extra remarks.'}
                            </p>
                          </div>
                        ) : (sub.verificationRemarks || sub.verificationNotes) ? (
                          <div
                            className={`p-3 rounded-lg border ${
                              sub.status === 'Verified' || sub.status === 'Compiled'
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-amber-50/70 border-amber-200'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-brand-dark">Verification Remarks:</span>
                              {sub.verifiedAt && (
                                <span className="text-[10px] text-brand-muted">
                                  {new Date(sub.verifiedAt).toLocaleString()}
                                </span>
                              )}
                            </div>
                            <p className="text-brand-dark leading-relaxed">
                              {sub.verificationRemarks || sub.verificationNotes}
                            </p>
                          </div>
                        ) : (
                          <div className="p-3 bg-gray-50 rounded-lg flex items-center justify-center text-brand-muted italic">
                            No verification review logged yet.
                          </div>
                        )}
                      </div>

                      {/* Evidence Documents Preview */}
                      {sub.evidenceFiles && sub.evidenceFiles.length > 0 && (
                        <div className="mt-4">
                          <span className="text-xs font-semibold text-brand-dark block mb-2">
                            Attached Evidence Dossiers ({sub.evidenceFiles.length}):
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {sub.evidenceFiles.map((doc, docIdx) => (
                              <button
                                key={docIdx}
                                type="button"
                                onClick={() => setSelectedDoc(doc)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 hover:bg-cyan-50 border border-brand-border hover:border-cyan-200 rounded-lg text-xs text-brand-dark transition-colors group"
                              >
                                <FileText className="w-3.5 h-3.5 text-brand-cyan group-hover:scale-105 transition-transform" />
                                <span className="font-medium truncate max-w-[200px]">{doc.name}</span>
                                <span className="text-[10px] text-brand-muted uppercase">({doc.type || 'PDF'})</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : null}

      {/* Verify Confirmation Modal */}
      <Modal
        isOpen={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        title="Verify Sub-Metric Accuracy"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-brand-dark">
            Confirm that you have cross-checked the quantitative/qualitative data and validated all supporting documentary evidence for sub-metric{' '}
            <strong>{targetSubmission?.subMetricNumber}</strong>.
          </p>

          <div>
            <label className="block text-xs font-semibold text-brand-dark mb-1">
              Verification Notes / Observation:
            </label>
            <textarea
              rows={3}
              value={verifyNotes}
              onChange={(e) => setVerifyNotes(e.target.value)}
              placeholder="e.g. Verified data records against department registers and validated official circulars."
              className="w-full px-3 py-2 text-sm border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-cyan"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setVerifyModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-dark"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleConfirmVerify}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
            >
              {actionLoading ? 'Verifying...' : 'Mark as Verified'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Request Correction Modal (Mandatory remarks) */}
      <Modal
        isOpen={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title="Request Faculty Correction"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
            <strong>Mandatory Requirement:</strong> Provide clear, constructive suggestions specifying what data discrepancies or missing evidence documents need correction.
          </div>

          <div>
            <label className="block text-xs font-semibold text-brand-dark mb-1">
              Correction Guidance & Required Action <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              value={correctionRemarks}
              onChange={(e) => {
                setCorrectionRemarks(e.target.value);
                setCorrectionError('');
              }}
              placeholder="e.g., Attendance sheet missing page 2; participant count does not match the sanctioned seminar circular."
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                correctionError
                  ? 'border-red-300 focus:ring-red-500 bg-red-50/30'
                  : 'border-brand-border focus:ring-brand-cyan'
              }`}
            />
            {correctionError && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{correctionError}</span>
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setCorrectionModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-dark"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleSubmitCorrection}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm"
            >
              {actionLoading ? 'Sending...' : 'Send Correction Request'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Compile Report Modal */}
      <Modal
        isOpen={compileModalOpen}
        onClose={() => setCompileModalOpen(false)}
        title="Compile Main Metric Report"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <p className="text-sm text-brand-dark">
            All sub-metrics for <strong>Metric {activeMetric?.metricNumber}</strong> have been verified! You are now synthesizing these items into a cohesive Metric Report dossier for Coordinator submission.
          </p>

          <div>
            <label className="block text-xs font-semibold text-brand-dark mb-1">
              Sub Incharge Observations & Executive Analysis:
            </label>
            <textarea
              rows={4}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Summarize institutional achievements, qualitative impact, or verification takeaways for this metric..."
              className="w-full px-3 py-2 text-sm border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-cyan"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setCompileModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-dark"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleCompileReport}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand-cyan hover:bg-cyan-600 text-white text-xs font-bold shadow-sm"
            >
              {actionLoading ? 'Compiling Dossier...' : 'Compile & Proceed to Report Builder'}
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

export default VerifyCompileScreen;
