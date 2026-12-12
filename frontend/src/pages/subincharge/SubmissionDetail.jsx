import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  User,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Eye,
  ShieldCheck,
  CheckSquare
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import StatusTimeline from '../../components/iqac/StatusTimeline';

const SubmissionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDetail = async () => {
    try {
      setLoading(true);
      const res = await subInchargeDataService.getKmiSubmissionById(id);
      if (res.success && res.submission) {
        setSubmission(res.submission);
      } else {
        setError('Submission not found.');
      }
    } catch (err) {
      console.error('Failed to load submission:', err);
      setError('Failed to load KMI submission details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const handleStartVerifying = async () => {
    try {
      setActionLoading(true);
      const res = await subInchargeDataService.markKmiVerifying(id);
      if (res.success) {
        setSubmission(res.submission);
      }
    } catch (err) {
      console.error('Failed to mark verifying:', err);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-brand-muted">Loading KMI submission dossier...</p>
        </div>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-brand-border text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-sm font-bold text-slate-800">{error || 'Record Not Found'}</h3>
        <Link to="/subincharge/kmis" className="inline-block text-xs font-semibold text-brand-cyan hover:underline">
          &larr; Back to KMI Inbox
        </Link>
      </div>
    );
  }

  const files = Array.isArray(submission.evidenceFiles) ? submission.evidenceFiles : [];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold text-brand-cyan">
                Sub-Metric {submission.subMetricNumber}
              </span>
              <Badge variant={submission.status}>{submission.status}</Badge>
            </div>
            <h2 className="text-base font-bold text-slate-800 mt-0.5 line-clamp-1">
              {submission.submissionTitle}
            </h2>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {submission.status === 'KMI Received' && (
            <button
              onClick={handleStartVerifying}
              disabled={actionLoading}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition-all"
            >
              Start Auditing / Verifying
            </button>
          )}
          <Link
            to={`/subincharge/verify-compile?metricId=${submission.metric?.parentMetricId || submission.metricId}`}
            className="px-3.5 py-2 rounded-xl bg-brand-cyan hover:bg-brand-cyanHover text-white text-xs font-bold shadow-sm transition-all flex items-center space-x-1.5"
          >
            <CheckSquare className="w-4 h-4" />
            <span>Open in Verify & Compile</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Details & Evidence */}
        <div className="lg:col-span-2 space-y-6">
          {/* Faculty Summary Card */}
          <div className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
              Faculty KMI In-Charge & Department Summary
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Department:</span>
                <span className="font-bold text-slate-800">
                  {submission.department?.name} ({submission.department?.code})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Faculty Submitter:</span>
                <span className="font-bold text-slate-800">
                  {submission.facultyIncharge?.fullName}
                </span>
                <span className="text-brand-muted block text-[11px]">{submission.facultyIncharge?.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Academic Assessment Year:</span>
                <span className="font-bold text-slate-800">{submission.academicYear}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Submission Date:</span>
                <span className="font-bold text-slate-800">
                  {new Date(submission.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* Quantitative & Qualitative Data */}
          <div className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
              Consolidated KMI Data & Narrative
            </h3>

            {submission.quantitativeValue !== null && submission.quantitativeValue !== undefined && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Reported Quantitative Score / Metric Value:
                </span>
                <span className="text-2xl font-black text-brand-cyan tracking-tight font-mono mt-1 block">
                  {Number(submission.quantitativeValue).toLocaleString()}
                </span>
              </div>
            )}

            {submission.qualitativeNarrative && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-1">Qualitative Institutional Narrative:</h4>
                <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {submission.qualitativeNarrative}
                </div>
              </div>
            )}

            {submission.evidenceSummary && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-1">Evidence Scope Summary:</h4>
                <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed">
                  {submission.evidenceSummary}
                </div>
              </div>
            )}

            {submission.facultyRemarks && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-1">Faculty In-Charge Remarks:</h4>
                <div className="p-3 bg-amber-50/60 border border-amber-200/70 rounded-xl text-xs text-amber-900 italic">
                  "{submission.facultyRemarks}"
                </div>
              </div>
            )}
          </div>

          {/* Evidence Documents List */}
          <div className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Attached Evidence Documents ({files.length})
              </h3>
              <span className="text-[10px] text-brand-muted">Click to preview in document viewer</span>
            </div>

            {files.length === 0 ? (
              <p className="text-xs text-slate-400 italic text-center py-4">No evidence documents attached.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {files.map((file, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 hover:border-brand-cyan/40 bg-slate-50/50 hover:bg-cyan-50/30 transition-all flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-slate-800 truncate">{file.name}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{file.size} • {file.type}</p>
                    </div>
                    <button
                      onClick={() => setSelectedDoc(file)}
                      className="p-1.5 rounded-lg text-brand-cyan hover:bg-white transition-colors"
                      title="Preview Document"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: NAAC Mapping & Status Timeline */}
        <div className="space-y-6">
          {/* NAAC Hierarchy Info */}
          <div className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
              NAAC Framework Mapping
            </h3>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Criterion:</span>
                <span className="font-semibold text-slate-800">
                  Criterion {submission.metric?.keyIndicator?.criterion?.criterionNumber}: {submission.metric?.keyIndicator?.criterion?.title}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Key Indicator:</span>
                <span className="font-semibold text-slate-800">
                  KI {submission.metric?.keyIndicator?.indicatorNumber}: {submission.metric?.keyIndicator?.title}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Metric:</span>
                <span className="font-mono font-bold text-brand-cyan block">
                  {submission.metric?.metricNumber} — {submission.metric?.name}
                </span>
              </div>
            </div>
          </div>

          {/* Verification Status */}
          {submission.verificationRemarks && (
            <div className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm space-y-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
                Latest Sub Incharge Audit Feedback
              </h3>
              <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200 italic">
                "{submission.verificationRemarks}"
              </p>
              {submission.verifiedAt && (
                <p className="text-[10px] text-brand-muted text-right">
                  Audited on {new Date(submission.verifiedAt).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* Status Timeline */}
          <div className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-brand-border">
              Workflow Status Timeline
            </h3>
            <StatusTimeline history={submission.history || []} />
          </div>
        </div>
      </div>

      {/* Document Viewer Modal */}
      <DocumentViewerModal
        isOpen={!!selectedDoc}
        onClose={() => setSelectedDoc(null)}
        document={selectedDoc}
      />
    </div>
  );
};

export default SubmissionDetail;
