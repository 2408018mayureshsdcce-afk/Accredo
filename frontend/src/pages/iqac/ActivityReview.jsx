import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, Undo2, Printer, AlertTriangle, Link2, Archive } from 'lucide-react';
import api from '../../services/api';
import { apiError } from '../../services/activityApi';
import { iqacDataService } from '../../services/iqacDataService';
import { useAuth } from '../../context/AuthContext';
import { useActivity, ActivityDetails, DocumentList, ReviewTimeline, SectionCard, CompletenessChecklist } from '../../components/activity/ActivityView';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import StatusBadge from '../../components/activity/StatusBadge';
import { openPrintableReport } from '../../components/activity/printReport';
import { Alert, Spinner, SecondaryButton } from '../../components/activity/formFields';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const selectCls = 'w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan disabled:bg-slate-50 disabled:text-slate-400';

// Copy that changes with the reviewer's place in the pipeline.
const ROLE_COPY = {
  'IQAC Sub-Incharge': {
    base: '/subincharge',
    forwardLabel: 'Verify & forward to IQAC Coordinator',
    forwardTitle: 'Forward to IQAC Coordinator?',
    forwardMsg: (a) => <>You confirm the evidence for <b>{a.title}</b> is verified. It moves to the IQAC Coordinator for approval.</>,
    forwardConfirm: 'Verify & forward',
    returnLabel: 'Return to HOD with remarks',
    returnTitle: 'Return to HOD?',
    returnMsg: () => <>The HOD will be notified with your remarks and can correct it or send it back to the faculty.</>,
    returnedBy: 'IQAC Coordinator'
  },
  'IQAC Coordinator': {
    base: '/iqac',
    forwardLabel: 'Approve & forward to Principal',
    forwardTitle: 'Approve and forward to the Principal?',
    forwardMsg: (a) => <>You approve <b>{a.title}</b>. It is filed in the Central Repository under Metric {a.metric?.metricNumber} and moves to the Principal for final approval.</>,
    forwardConfirm: 'Approve & forward',
    returnLabel: 'Return to IQAC Sub-Incharge',
    returnTitle: 'Return to IQAC Sub-Incharge?',
    returnMsg: () => <>The Sub-Incharge will be notified with your remarks and can re-verify it.</>,
    returnedBy: 'Principal'
  }
};

/** NAAC mapping editor: Criterion → Key Indicator → Metric. */
const MappingPanel = ({ activity, onSaved, onError }) => {
  const [hierarchy, setHierarchy] = useState([]);
  const [sel, setSel] = useState({ criterionId: activity.criterionId || '', keyIndicatorId: activity.keyIndicatorId || '', metricId: activity.metricId || '' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    iqacDataService.getHierarchy().then((r) => setHierarchy(r.hierarchy || [])).catch(() => onError('Could not load the NAAC framework.'));
  }, []);
  useEffect(() => {
    setSel({ criterionId: activity.criterionId || '', keyIndicatorId: activity.keyIndicatorId || '', metricId: activity.metricId || '' });
  }, [activity.criterionId, activity.keyIndicatorId, activity.metricId]);

  const crit = hierarchy.find((c) => String(c.id) === String(sel.criterionId));
  const kis = crit?.keyIndicators || [];
  const ki = kis.find((k) => String(k.id) === String(sel.keyIndicatorId));
  const metrics = ki?.metrics || [];
  const complete = sel.criterionId && sel.keyIndicatorId && sel.metricId;
  const unchanged = String(sel.metricId) === String(activity.metricId || '') && String(sel.keyIndicatorId) === String(activity.keyIndicatorId || '') && String(sel.criterionId) === String(activity.criterionId || '');

  const save = async () => {
    setSaving(true);
    try {
      await iqacDataService.mapActivity(activity.id, sel);
      setSaved(true);
      await onSaved();
    } catch (e) { onError(apiError(e)); } finally { setSaving(false); }
  };

  return (
    <SectionCard title="NAAC mapping" subtitle="Where this evidence counts in the accreditation framework">
      <div className="space-y-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="map-c">Criterion</label>
          <select id="map-c" className={selectCls} value={sel.criterionId} onChange={(e) => { setSaved(false); setSel({ criterionId: e.target.value, keyIndicatorId: '', metricId: '' }); }}>
            <option value="">Select criterion…</option>
            {hierarchy.map((c) => <option key={c.id} value={c.id}>{c.criterionNumber}. {c.title}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="map-k">Key Indicator</label>
          <select id="map-k" className={selectCls} value={sel.keyIndicatorId} disabled={!sel.criterionId} onChange={(e) => { setSaved(false); setSel({ ...sel, keyIndicatorId: e.target.value, metricId: '' }); }}>
            <option value="">Select key indicator…</option>
            {kis.map((k) => <option key={k.id} value={k.id}>{k.indicatorNumber} {k.title}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="map-m">Metric</label>
          <select id="map-m" className={selectCls} value={sel.metricId} disabled={!sel.keyIndicatorId} onChange={(e) => { setSaved(false); setSel({ ...sel, metricId: e.target.value }); }}>
            <option value="">{ki && metrics.length === 0 ? 'No metrics defined for this indicator' : 'Select metric…'}</option>
            {metrics.map((m) => <option key={m.id} value={m.id}>{m.parentMetricId ? '↳ ' : ''}{m.metricNumber} {m.name}</option>)}
          </select>
        </div>
        <button onClick={save} disabled={!complete || unchanged || saving}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-brand-cyan bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed">
          <Link2 className="w-4 h-4" /> {saving ? 'Saving…' : 'Save mapping'}
        </button>
        {saved && unchanged && <p className="text-[11px] text-emerald-700" role="status">Mapping saved.</p>}
        {!activity.metricId && <p className="text-[11px] text-amber-700">Not fully mapped yet. A complete mapping is required before the Coordinator can approve.</p>}
      </div>
    </SectionCard>
  );
};

const ActivityReview = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const copy = ROLE_COPY[user?.role?.name] || ROLE_COPY['IQAC Sub-Incharge'];
  const isCoordinator = user?.role?.name === 'IQAC Coordinator';
  const { loading, error, data, reload } = useActivity(id);
  const [remarks, setRemarks] = useState('');
  const [remarkError, setRemarkError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const mapped = useMemo(() => data && data.activity.criterionId && data.activity.keyIndicatorId && data.activity.metricId, [data]);

  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const { activity: a, permissions, completeness } = data;
  const needsMapping = isCoordinator && !mapped;

  const ask = (action) => {
    if (action === 'return' && !remarks.trim()) { setRemarkError('Remarks are required when returning an activity. Say what needs to be fixed.'); return; }
    setRemarkError('');
    setConfirm(action);
  };
  const run = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/activities/${a.id}/review`, { action: confirm, remarks });
      window.dispatchEvent(new Event('accredo:refresh-counts'));
      navigate(`${copy.base}/activities`, { replace: true, state: { flash: `${res.data.message} (${a.title})` } });
    } catch (e) { setConfirm(null); setMsg(apiError(e)); await reload(); setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`${copy.base}/activities`} className="text-xs text-brand-muted hover:text-brand-cyan inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> Activities</Link>
          <h2 className="mt-1 text-lg font-semibold text-slate-700">{a.title}</h2>
          <p className="mt-1 text-xs text-brand-muted flex items-center gap-2 flex-wrap"><StatusBadge status={a.status} /> {a.activityCode} · submitted by <b className="text-slate-600">{a.faculty?.fullName}</b></p>
        </div>
        <SecondaryButton onClick={() => openPrintableReport(a, completeness) || setMsg('Please allow pop-ups to open the report.')}><Printer className="w-4 h-4" /> Report / PDF</SecondaryButton>
      </div>

      {msg && <Alert onClose={() => setMsg('')}>{msg}</Alert>}
      {!permissions.canReview && <Alert tone="warn">This activity is not waiting for your review (current status: {a.status}). You can still read it below.</Alert>}
      {permissions.canReview && a.returnedFromStage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-5 py-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 uppercase tracking-wide"><AlertTriangle className="w-3.5 h-3.5" /> Returned to you by the {copy.returnedBy}</p>
          <p className="mt-1 text-sm text-rose-900">{a.returnRemarks}</p>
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
          {permissions.canReview && <MappingPanel activity={a} onSaved={reload} onError={setMsg} />}
          <SectionCard title="Completeness check"><CompletenessChecklist completeness={completeness} /></SectionCard>
          {permissions.canReview && (
            <SectionCard title="Your decision">
              <label htmlFor="remarks" className="block text-xs font-medium text-slate-600 mb-1">Remarks <span className="text-brand-muted font-normal">(required to return)</span></label>
              <textarea id="remarks" rows={4} value={remarks} onChange={(e) => { setRemarks(e.target.value); setRemarkError(''); }}
                placeholder="Add comments for the next reviewer or the person it goes back to…"
                className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan ${remarkError ? 'border-rose-300' : 'border-brand-border'}`} />
              {remarkError && <p className="mt-1 text-[11px] text-rose-600" role="alert">{remarkError}</p>}
              <div className="mt-4 space-y-2">
                <button onClick={() => ask('forward')} disabled={!completeness.complete || needsMapping}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  <Send className="w-4 h-4" /> {copy.forwardLabel}
                </button>
                {!completeness.complete && <p className="text-[11px] text-amber-700">Forwarding is disabled until the checklist is complete. Return it instead.</p>}
                {needsMapping && completeness.complete && <p className="text-[11px] text-amber-700">Save a complete NAAC mapping above to enable approval.</p>}
                {isCoordinator && mapped && completeness.complete && (
                  <p className="text-[11px] text-brand-muted flex items-start gap-1.5"><Archive className="w-3.5 h-3.5 mt-px flex-shrink-0" /> Approving files this activity in the Central Repository.</p>
                )}
                <button onClick={() => ask('return')} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 rounded-lg">
                  <Undo2 className="w-4 h-4" /> {copy.returnLabel}
                </button>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      <ConfirmDialog isOpen={!!confirm} onClose={() => setConfirm(null)} onConfirm={run} isLoading={busy} isDanger={confirm === 'return'}
        title={confirm === 'forward' ? copy.forwardTitle : copy.returnTitle}
        message={confirm === 'forward' ? copy.forwardMsg(a) : copy.returnMsg(a)}
        confirmText={confirm === 'forward' ? copy.forwardConfirm : 'Return activity'} />
    </div>
  );
};

export default ActivityReview;
