import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  RotateCcw,
  AlertCircle,
  FileSpreadsheet,
  Send,
  Edit3,
  Clock,
  ArrowRight,
  Eye,
  CheckCircle2,
  FileText,
  MessageSquare,
  Building2,
  Calendar,
  Layers,
  History
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import StatusTimeline from '../../components/iqac/StatusTimeline';

const ReturnedReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [revisedObservations, setRevisedObservations] = useState('');
  const [resubmitNotes, setResubmitNotes] = useState('');
  const [isResubmitting, setIsResubmitting] = useState(false);
  const [resubmitModalOpen, setResubmitModalOpen] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Forward to Faculty Modal State
  const [forwardReport, setForwardReport] = useState(null);
  const [selectedKmiIds, setSelectedKmiIds] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [forwardingRemarks, setForwardingRemarks] = useState('');
  const [isForwarding, setIsForwarding] = useState(false);

  const fetchReturnedReports = async () => {
    try {
      setLoading(true);
      const [repRes, facRes] = await Promise.all([
        subInchargeDataService.getMetricReports({ status: 'Returned' }),
        subInchargeDataService.getFacultyList().catch(() => ({ success: false }))
      ]);
      if (repRes.success) {
        setReports(repRes.reports || []);
      }
      if (facRes.success && facRes.faculty) {
        setFacultyList(facRes.faculty);
      }
    } catch (err) {
      console.error('Failed to load returned reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturnedReports();
  }, []);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 6000);
  };

  const handleOpenEdit = (report) => {
    setSelectedReport(report);
    setRevisedObservations(report.observations || '');
    setResubmitNotes(`Addressed Coordinator directives for Metric ${report.metric?.metricNumber}. Updated synthesis and verified data.`);
  };

  const getReportSubmissions = (report) => {
    if (!report) return [];
    const fromItems = (report.items || [])
      .map((i) => i.kmiSubmission)
      .filter(Boolean);
    if (fromItems.length > 0) return fromItems;
    return report.relatedSubmissions || [];
  };

  const handleOpenForwardModal = (report) => {
    const subs = getReportSubmissions(report);
    setForwardReport(report);
    setSelectedKmiIds(subs.map((s) => s.id));
    setSelectedFacultyId(facultyList[0]?.id ? String(facultyList[0].id) : '');
    setForwardingRemarks(
      report.coordinatorSuggestions ||
        `Correction required for Metric ${report.metric?.metricNumber || ''}. Please review IQAC feedback and resubmit corrected data.`
    );
  };

  const toggleKmiSelection = (kmiId) => {
    setSelectedKmiIds((prev) =>
      prev.includes(kmiId) ? prev.filter((id) => id !== kmiId) : [...prev, kmiId]
    );
  };

  const handleConfirmForwardToFaculty = async () => {
    if (!forwardReport) return;
    if (!forwardingRemarks.trim()) {
      showFeedback('danger', 'Please provide correction instructions before forwarding to faculty.');
      return;
    }

    const subs = getReportSubmissions(forwardReport);
    if (subs.length > 0 && selectedKmiIds.length === 0) {
      showFeedback('danger', 'Please select at least one KMI submission to forward for correction.');
      return;
    }

    try {
      setIsForwarding(true);
      const res = await subInchargeDataService.forwardReturnedReportToFaculty(forwardReport.id, {
        kmiSubmissionIds: selectedKmiIds,
        facultyId: subs.length === 0 ? selectedFacultyId : undefined,
        forwardingRemarks: forwardingRemarks.trim()
      });

      if (res.success) {
        showFeedback(
          'success',
          `IQAC return feedback for Metric ${forwardReport.metric?.metricNumber} forwarded to ${res.notifiedFacultyCount || 1} faculty in-charge(s) (${res.forwardedCount || 0} KMI submission(s) marked Needs Correction).`
        );
        setForwardReport(null);
        fetchReturnedReports();
      } else {
        showFeedback('danger', res.message || 'Failed to forward feedback to faculty.');
      }
    } catch (err) {
      showFeedback('danger', err.response?.data?.message || err.message || 'Error forwarding feedback to faculty.');
    } finally {
      setIsForwarding(false);
    }
  };

  const handleConfirmResubmit = async () => {
    if (!selectedReport) return;
    if (!revisedObservations.trim()) {
      showFeedback('danger', 'Revised observations are required.');
      return;
    }

    try {
      setIsResubmitting(true);
      const res = await subInchargeDataService.resubmitMetricReport(selectedReport.id, {
        observations: revisedObservations,
        resubmissionNotes: resubmitNotes.trim()
      });
      if (res.success) {
        showFeedback(
          'success',
          `Report for Metric ${selectedReport.metric?.metricNumber} resubmitted to Coordinator with incremented revision v${res.report?.version || 2}!`
        );
        setSelectedReport(null);
        setResubmitModalOpen(false);
        fetchReturnedReports();
      } else {
        showFeedback('danger', res.message || 'Failed to resubmit report.');
      }
    } catch (err) {
      showFeedback('danger', err.response?.data?.message || err.message || 'Failed to resubmit report.');
    } finally {
      setIsResubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600">
              <span>Workflow Step 12A</span>
              <span>&bull;</span>
              <span>Coordinator Feedback</span>
            </div>
            <h1 className="text-xl font-bold text-brand-dark flex items-center gap-2 mt-1">
              <RotateCcw className="w-5 h-5 text-rose-600" />
              <span>Returned Reports Center</span>
            </h1>
            <p className="text-xs text-brand-muted mt-0.5">
              Address evaluation feedback and correction directives returned by the IQAC Coordinator, revise synthesis observations, and resubmit for finalization.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200">
              {reports.length} Reports Require Action
            </span>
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
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-brand-border">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-brand-muted mt-3">Fetching returned reports...</p>
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No Returned Reports"
          description="There are currently no reports returned by the IQAC Coordinator requiring correction. All submitted dossiers are either pending review or finalized!"
          action={
            <Link
              to="/subincharge/my-reports"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-cyan hover:bg-cyan-600 text-white text-xs font-semibold shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>View Submitted Dossiers</span>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <div
              key={report.id}
              className="bg-white rounded-xl border border-rose-200 shadow-xs hover:border-rose-300 transition-all p-5"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-brand-border">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                      Metric {report.metric?.metricNumber}
                    </span>
                    <Badge status={report.status} />
                    <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-semibold">
                      Version v{report.version || 1}
                    </span>
                    {(report.history || []).some((h) => h.action === 'Forwarded to Faculty for Correction') && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-semibold">
                        Forwarded to Faculty
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-brand-dark">{report.title}</h3>
                  <p className="text-xs text-brand-muted flex items-center gap-3">
                    <span>Academic Year: <strong>{report.academicYear}</strong></span>
                    <span>&bull;</span>
                    <span>Submitted by: <strong>{report.subIncharge?.fullName || 'Sub-Incharge'}</strong></span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end md:self-auto">
                  <button
                    type="button"
                    onClick={() => handleOpenForwardModal(report)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold shadow-xs transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Forward to Faculty</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(report)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Review Directives & Revise</span>
                  </button>
                </div>
              </div>

              {/* Suggestions Callout Banner */}
              <div className="mt-4 p-4 bg-rose-50/70 border border-rose-200 rounded-lg">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-rose-900">
                        Mistake / Improvement Description from IQAC Coordinator:
                      </span>
                      {report.coordinator?.fullName && (
                        <span className="text-[11px] text-rose-700">
                          (Returned by {report.coordinator.fullName})
                        </span>
                      )}
                    </div>
                    <p className="text-rose-800 leading-relaxed font-medium">
                      {report.coordinatorSuggestions || 'Coordinator requested revisions to metric figures and observations.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Prior Observations preview */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <span className="font-semibold text-brand-dark block mb-1">Current Report Observations:</span>
                  <p className="text-brand-muted line-clamp-3">
                    {report.observations || 'No observations recorded.'}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg flex flex-col justify-between">
                  <div>
                    <span className="font-semibold text-brand-dark block mb-1">Synthesized Items:</span>
                    <span className="text-brand-muted">
                      {report.items?.length || 0} sub-metric contributions bundled
                    </span>
                  </div>
                  <div className="text-[11px] text-brand-muted mt-2">
                    Returned on {new Date(report.updatedAt).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Forward Returned Report Mistake to Faculty Modal */}
      {forwardReport && (
        <Modal
          isOpen={Boolean(forwardReport)}
          onClose={() => setForwardReport(null)}
          title={`Forward IQAC Feedback to Faculty — Metric ${forwardReport.metric?.metricNumber || ''}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs space-y-1">
              <span className="font-bold text-rose-900 block">
                IQAC Coordinator Mistake / Improvement Description:
              </span>
              <p className="text-rose-800 leading-relaxed">
                {forwardReport.coordinatorSuggestions || 'Coordinator requested corrections on this metric report.'}
              </p>
            </div>

            {(() => {
              const subs = getReportSubmissions(forwardReport);
              if (subs.length > 0) {
                return (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-brand-dark">
                      Select Sub-Metric KMI Submissions to Return to Faculty ({selectedKmiIds.length}/{subs.length} selected):
                    </label>
                    <div className="max-h-48 overflow-y-auto space-y-2 border border-brand-border rounded-lg p-2.5 bg-slate-50/60">
                      {subs.map((sub) => {
                        const checked = selectedKmiIds.includes(sub.id);
                        return (
                          <label
                            key={sub.id}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                              checked ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-brand-border'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleKmiSelection(sub.id)}
                              className="mt-0.5 rounded border-gray-300 text-brand-cyan focus:ring-brand-cyan"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-brand-dark">
                                  {sub.subMetricNumber} — {sub.submissionTitle}
                                </span>
                                <Badge variant={sub.status}>{sub.status}</Badge>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Faculty: <strong>{sub.facultyIncharge?.fullName || 'Faculty In-Charge'}</strong> ({sub.department?.code || 'Dept'})
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              }
              return (
                <div>
                  <label className="block text-xs font-bold text-brand-dark mb-1">
                    Select Faculty In-Charge to Notify:
                  </label>
                  <select
                    value={selectedFacultyId}
                    onChange={(e) => setSelectedFacultyId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan"
                  >
                    {facultyList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.fullName} ({f.department?.code || 'Faculty'}) — {f.email}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                Instructions Forwarded to Faculty (pre-filled with IQAC description) <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                value={forwardingRemarks}
                onChange={(e) => setForwardingRemarks(e.target.value)}
                placeholder="Explain what needs to be corrected and re-uploaded by the faculty..."
                className="w-full px-3 py-2 text-xs border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-cyan"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-brand-border">
              <button
                type="button"
                onClick={() => setForwardReport(null)}
                className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-dark"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isForwarding || !forwardingRemarks.trim()}
                onClick={handleConfirmForwardToFaculty}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isForwarding ? 'Forwarding...' : 'Forward Correction to Faculty'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit & Resubmit Modal */}
      {selectedReport && (
        <Modal
          isOpen={Boolean(selectedReport)}
          onClose={() => setSelectedReport(null)}
          title={`Revise Metric ${selectedReport.metric?.metricNumber} Report (v${selectedReport.version || 1})`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-5">
            {/* Coordinator Directives Callout */}
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs space-y-1">
              <span className="font-bold text-rose-900 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-rose-600" />
                <span>Coordinator Suggestions to Rectify:</span>
              </span>
              <p className="text-rose-800 font-medium leading-relaxed pl-5">
                {selectedReport.coordinatorSuggestions}
              </p>
            </div>

            {/* Editable Observations */}
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                Revised Sub Incharge Observations & Executive Analysis <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={6}
                value={revisedObservations}
                onChange={(e) => setRevisedObservations(e.target.value)}
                placeholder="Incorporate the Coordinator's suggestions, update verification figures or narrative..."
                className="w-full px-3 py-2 text-sm border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-cyan"
              />
            </div>

            {/* Resubmission Changelog Note */}
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                Revision Remarks / Changelog for Version v{(selectedReport.version || 1) + 1}
              </label>
              <input
                type="text"
                value={resubmitNotes}
                onChange={(e) => setResubmitNotes(e.target.value)}
                placeholder="e.g. Rectified participant numbers as requested and attached supplementary circular."
                className="w-full px-3 py-2 text-xs border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-cyan"
              />
            </div>

            {/* Prior Review Trail */}
            {(selectedReport.history || selectedReport.reviewHistory)?.length > 0 && (
              <div className="pt-3 border-t border-brand-border">
                <span className="text-xs font-bold text-brand-dark block mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-brand-cyan" />
                  <span>Evaluation Audit Trail:</span>
                </span>
                <StatusTimeline history={selectedReport.history || selectedReport.reviewHistory} />
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-brand-border">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-dark"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResubmitting || !revisedObservations.trim()}
                onClick={handleConfirmResubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand-cyan hover:bg-cyan-600 text-white text-xs font-bold shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isResubmitting ? 'Resubmitting...' : `Resubmit as Version v${(selectedReport.version || 1) + 1}`}
                </span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ReturnedReports;
