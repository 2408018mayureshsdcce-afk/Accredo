import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, Undo2, Printer, AlertTriangle } from 'lucide-react';
import api from '../../services/api';
import { apiError } from '../../services/activityApi';
import { useActivity, ActivityDetails, DocumentList, ReviewTimeline, SectionCard, CompletenessChecklist } from '../../components/activity/ActivityView';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import StatusBadge from '../../components/activity/StatusBadge';
import { openPrintableReport } from '../../components/activity/printReport';
import { Alert, Spinner, SecondaryButton } from '../../components/activity/formFields';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const ReviewActivity = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { loading, error, data, reload } = useActivity(id);
  const [remarks, setRemarks] = useState('');
  const [remarkError, setRemarkError] = useState('');
  const [confirm, setConfirm] = useState(null); // 'forward' | 'return'
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const { activity: a, permissions, completeness } = data;

  const ask = (action) => {
    if (action === 'return' && !remarks.trim()) { setRemarkError('Remarks are required when returning an activity. Tell the faculty what to fix.'); return; }
    setRemarkError('');
    setConfirm(action);
  };
  const run = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/activities/${a.id}/review`, { action: confirm, remarks });
      window.dispatchEvent(new Event('accredo:refresh-counts'));
      navigate('/hod/reviews', { replace: true, state: { flash: `${res.data.message} (${a.title})` } });
    } catch (e) { setConfirm(null); setMsg(apiError(e)); await reload(); setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to="/hod/reviews" className="text-xs text-brand-muted hover:text-brand-cyan inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> Review Queue</Link>
          <h2 className="mt-1 text-lg font-semibold text-slate-700">{a.title}</h2>
          <p className="mt-1 text-xs text-brand-muted flex items-center gap-2 flex-wrap"><StatusBadge status={a.status} /> {a.activityCode} · submitted by <b className="text-slate-600">{a.faculty?.fullName}</b></p>
        </div>
        <SecondaryButton onClick={() => openPrintableReport(a, completeness) || setMsg('Please allow pop-ups to open the report.')}><Printer className="w-4 h-4" /> Report / PDF</SecondaryButton>
      </div>

      {msg && <Alert onClose={() => setMsg('')}>{msg}</Alert>}
      {!permissions.canReview && <Alert tone="warn">This activity is no longer waiting for your review (current status: {a.status}). You can still read it below.</Alert>}
      {permissions.canReview && a.returnedFromStage === 'iqac_sub' && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-5 py-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 uppercase tracking-wide"><AlertTriangle className="w-3.5 h-3.5" /> Returned to you by the IQAC Sub-Incharge</p>
          <p className="mt-1 text-sm text-rose-900">{a.returnRemarks}</p>
          <p className="mt-1 text-[11px] text-rose-700">Re-check the points raised, then forward it again or send it back to the faculty to correct.</p>
        </div>
      )}

      <SectionCard title="Approval Progress"><ApprovalPipeline stage={a.stage} status={a.status} returnedFromStage={a.returnedFromStage} /></SectionCard>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 space-y-5">
          <ActivityDetails a={a} />
          <SectionCard title="Supporting Documents" subtitle="Open each file to verify the evidence"><DocumentList activityId={a.id} documents={a.documents} onError={setMsg} /></SectionCard>
          <SectionCard title="Approval History"><ReviewTimeline reviews={a.reviews} /></SectionCard>
        </div>

        <div className="xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto space-y-5 xl:pr-1">
          <SectionCard title="Completeness check"><CompletenessChecklist completeness={completeness} /></SectionCard>
          {permissions.canReview && (
            <SectionCard title="Your decision">
              <label htmlFor="remarks" className="block text-xs font-medium text-slate-600 mb-1">Remarks <span className="text-brand-muted font-normal">(required to return)</span></label>
              <textarea id="remarks" rows={4} value={remarks} onChange={(e) => { setRemarks(e.target.value); setRemarkError(''); }}
                placeholder="Add comments for the faculty or the next reviewer…"
                className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan ${remarkError ? 'border-rose-300' : 'border-brand-border'}`} />
              {remarkError && <p className="mt-1 text-[11px] text-rose-600" role="alert">{remarkError}</p>}
              <div className="mt-4 space-y-2">
                <button onClick={() => ask('forward')} disabled={!completeness.complete}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  <Send className="w-4 h-4" /> Approve & forward to IQAC Sub-Incharge
                </button>
                {!completeness.complete && <p className="text-[11px] text-amber-700">Forwarding is disabled until the checklist is complete. Return it to the faculty instead.</p>}
                <button onClick={() => ask('return')} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 rounded-lg">
                  <Undo2 className="w-4 h-4" /> Return to faculty with remarks
                </button>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      <ConfirmDialog isOpen={!!confirm} onClose={() => setConfirm(null)} onConfirm={run} isLoading={busy} isDanger={confirm === 'return'}
        title={confirm === 'forward' ? 'Forward to IQAC Sub-Incharge?' : 'Return to faculty?'}
        message={confirm === 'forward'
          ? <>You confirm <b>{a.title}</b> is complete and accurate. It moves to the IQAC Sub-Incharge for verification.</>
          : <><b>{a.faculty?.fullName}</b> will be notified with your remarks and can edit and resubmit.</>}
        confirmText={confirm === 'forward' ? 'Approve & forward' : 'Return activity'} />
    </div>
  );
};

export default ReviewActivity;
