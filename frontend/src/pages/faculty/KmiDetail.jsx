import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Upload, X, FileText, Eye, AlertTriangle, Send } from 'lucide-react';
import { kmiApi } from '../../services/kmiApi';
import { apiError, prepareSignedFileUpload, formatBytes } from '../../services/activityApi';
import { Alert, Spinner, TextField, TextAreaField, SelectField, PrimaryButton, SecondaryButton } from '../../components/activity/formFields';
import { SectionCard } from '../../components/activity/ActivityView';
import Badge from '../../components/common/Badge';
import StatusTimeline from '../../components/iqac/StatusTimeline';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

/** Create (id = "new"), view, or — when the Sub-Incharge asked for corrections — fix and resubmit a KMI submission. */
const KmiDetail = () => {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const fileInput = useRef(null);

  const [meta, setMeta] = useState(null);
  const [sub, setSub] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [viewing, setViewing] = useState(null);

  const [assignmentId, setAssignmentId] = useState(params.get('assignment') || '');
  const [form, setForm] = useState({ metricId: '', submissionTitle: '', quantitativeValue: '', qualitativeNarrative: '', evidenceSummary: '', facultyRemarks: '' });
  const [files, setFiles] = useState([]);           // new File objects
  const [removeIds, setRemoveIds] = useState([]);   // existing evidence to drop (edit mode)
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };

  useEffect(() => {
    (async () => {
      try {
        if (isNew) {
          const m = await kmiApi.meta();
          setMeta(m.data);
        } else {
          const r = await kmiApi.get(id);
          setSub(r.data.submission);
          const s = r.data.submission;
          setForm({ metricId: s.metricId, submissionTitle: s.submissionTitle, quantitativeValue: s.quantitativeValue ?? '', qualitativeNarrative: s.qualitativeNarrative || '', evidenceSummary: s.evidenceSummary || '', facultyRemarks: s.facultyRemarks || '' });
        }
      } catch (e) { setLoadError(apiError(e)); }
    })();
  }, [id]);

  if (loadError) return <Alert>{loadError}</Alert>;
  if (isNew ? !meta : !sub) return <Spinner />;

  const editable = isNew || sub.status === 'Needs Correction';
  const assignment = isNew ? meta.assignments.find((a) => String(a.id) === String(assignmentId)) : null;
  const metric = isNew
    ? assignment?.submittableMetrics.find((m) => String(m.id) === String(form.metricId))
    : sub.metric;
  const isQuant = metric?.metricType?.includes('Quantitative');
  const keptCount = isNew ? 0 : sub.evidenceFiles.filter((f) => !removeIds.includes(f.id)).length;

  const addFiles = (list) => {
    const next = [];
    let problem = '';
    for (const f of Array.from(list)) {
      if (!ALLOWED.includes(f.type)) problem = `“${f.name}” is not an accepted type. Use PDF, DOCX, XLSX or JPG/PNG/WEBP.`;
      else if (f.size > MAX_BYTES) problem = `“${f.name}” is larger than 10 MB.`;
      else next.push(f);
    }
    setErrors((x) => ({ ...x, files: problem || undefined }));
    setFiles((cur) => [...cur, ...next]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const validate = () => {
    const e = {};
    if (isNew && !assignmentId) e.assignment = 'Choose the responsibility this data is for.';
    if (isNew && !form.metricId) e.metricId = 'Choose the metric or sub-metric.';
    if (!form.submissionTitle.trim()) e.submissionTitle = 'Give this submission a title.';
    if (isQuant && (form.quantitativeValue === '' || Number(form.quantitativeValue) < 0)) e.quantitativeValue = 'Enter the reported value (0 or more).';
    if (!form.qualitativeNarrative.trim()) e.qualitativeNarrative = 'Describe the data you are submitting.';
    if (keptCount + files.length < 1) e.files = 'Attach at least one evidence file.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setBusy(true);
    setMsg('');
    try {
      const encoded = await Promise.all(
        files.map((f) =>
          prepareSignedFileUpload({
            file: f,
            mimeType: f.type,
            signPayload: {
              targetType: 'kmi',
              metricId: form.metricId || undefined,
              kmiSubmissionId: isNew ? undefined : id
            }
          })
        )
      );
      const body = { ...form, quantitativeValue: form.quantitativeValue === '' ? null : Number(form.quantitativeValue), files: encoded };
      if (isNew) {
        const res = await kmiApi.create(body);
        window.dispatchEvent(new Event('accredo:refresh-counts'));
        navigate('/faculty/kmi', { replace: true, state: { flash: `${res.data.message} (${res.data.submission.submissionTitle})` } });
      } else {
        const res = await kmiApi.resubmit(id, { ...body, removeEvidenceIds: removeIds });
        window.dispatchEvent(new Event('accredo:refresh-counts'));
        navigate('/faculty/kmi', { replace: true, state: { flash: `${res.data.message} (${res.data.submission.submissionTitle})` } });
      }
    } catch (e) { setMsg(apiError(e)); setBusy(false); }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <Link to="/faculty/kmi" className="text-xs text-brand-muted hover:text-brand-cyan inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> KMI Submissions</Link>
        <h2 className="mt-1 text-lg font-semibold text-slate-700">{isNew ? 'Submit KMI data' : sub.submissionTitle}</h2>
        {!isNew && <p className="mt-1 text-xs text-brand-muted flex items-center gap-2"><Badge variant={sub.status}>{sub.status}</Badge> Metric {sub.subMetricNumber} · {sub.academicYear}</p>}
      </div>

      {msg && <Alert onClose={() => setMsg('')}>{msg}</Alert>}
      {!isNew && sub.status === 'Needs Correction' && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-5 py-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 uppercase tracking-wide"><AlertTriangle className="w-3.5 h-3.5" /> The IQAC Sub-Incharge asked for corrections</p>
          <p className="mt-1 text-sm text-rose-900 whitespace-pre-line">{sub.verificationRemarks}</p>
        </div>
      )}
      {!isNew && !editable && <Alert tone="info">This submission is {sub.status.toLowerCase()} and can no longer be edited.</Alert>}

      <SectionCard title={editable ? (isNew ? 'Details' : 'Correct the details') : 'Details'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {isNew && (
            <>
              <SelectField label="Responsibility" required error={errors.assignment} value={assignmentId} className="sm:col-span-2"
                onChange={(e) => { setAssignmentId(e.target.value); setForm((f) => ({ ...f, metricId: '' })); setErrors((x) => ({ ...x, assignment: undefined })); }}>
                <option value="">Select…</option>
                {meta.assignments.filter((a) => a.status !== 'Completed').map((a) => <option key={a.id} value={a.id}>{a.activityTitle || a.metric?.name} (due {a.submissionDeadline})</option>)}
              </SelectField>
              <SelectField label="Metric / sub-metric" required error={errors.metricId} value={form.metricId} onChange={set('metricId')} disabled={!assignment} className="sm:col-span-2">
                <option value="">Select…</option>
                {assignment?.submittableMetrics.map((m) => <option key={m.id} value={m.id}>{m.metricNumber} — {m.name}</option>)}
              </SelectField>
            </>
          )}
          {!isNew && <p className="sm:col-span-2 text-sm text-slate-600"><b>{sub.metric?.metricNumber}</b> — {sub.metric?.name}</p>}
          <TextField label="Title" required error={errors.submissionTitle} value={form.submissionTitle} onChange={set('submissionTitle')} disabled={!editable} className="sm:col-span-2" maxLength={200} />
          <TextField label={`Reported value${isQuant ? '' : ' (optional)'}`} required={isQuant} error={errors.quantitativeValue} type="number" min="0" step="any" value={form.quantitativeValue} onChange={set('quantitativeValue')} disabled={!editable} />
          <div className="hidden sm:block" />
          <TextAreaField label="Narrative" required error={errors.qualitativeNarrative} rows={4} value={form.qualitativeNarrative} onChange={set('qualitativeNarrative')} disabled={!editable} className="sm:col-span-2" hint="Describe what the data shows and how it was compiled." />
          <TextAreaField label="Evidence summary" rows={2} value={form.evidenceSummary} onChange={set('evidenceSummary')} disabled={!editable} className="sm:col-span-2" hint="What each attached file proves." />
          <TextAreaField label="Remarks for the Sub-Incharge" rows={2} value={form.facultyRemarks} onChange={set('facultyRemarks')} disabled={!editable} className="sm:col-span-2" />
        </div>
      </SectionCard>

      <SectionCard title="Evidence" subtitle="PDF, DOCX, XLSX or JPG/PNG/WEBP · up to 10 MB per file · at least one file is required">
        {!isNew && (
          <ul className="space-y-2 mb-3">
            {sub.evidenceFiles.map((f) => {
              const removed = removeIds.includes(f.id);
              return (
                <li key={f.id} className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-brand-border text-xs ${removed ? 'opacity-50 line-through' : ''}`}>
                  <span className="flex items-center gap-2 min-w-0"><FileText className="w-4 h-4 text-slate-400 flex-shrink-0" /><span className="truncate">{f.name}</span><span className="text-brand-muted flex-shrink-0">{f.size}</span></span>
                  <span className="flex items-center gap-3 flex-shrink-0">
                    <button type="button" onClick={() => setViewing(f)} className="text-brand-cyan font-semibold inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> View</button>
                    {editable && <button type="button" onClick={() => setRemoveIds((r) => (removed ? r.filter((x) => x !== f.id) : [...r, f.id]))} className="text-rose-600 font-semibold">{removed ? 'Undo' : 'Remove'}</button>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {editable && (
          <>
            {files.length > 0 && (
              <ul className="space-y-2 mb-3">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-cyan-50/50 border border-cyan-100 text-xs">
                    <span className="flex items-center gap-2 min-w-0"><FileText className="w-4 h-4 text-brand-cyan flex-shrink-0" /><span className="truncate">{f.name}</span><span className="text-brand-muted flex-shrink-0">{formatBytes(f.size)}</span></span>
                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-600"><X className="w-4 h-4" /></button>
                  </li>
                ))}
              </ul>
            )}
            <input ref={fileInput} type="file" multiple hidden accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png,.webp" onChange={(e) => addFiles(e.target.files)} />
            <SecondaryButton onClick={() => fileInput.current?.click()}><Upload className="w-4 h-4" /> Add files</SecondaryButton>
            {errors.files && <p className="mt-2 text-[11px] text-rose-600" role="alert">{errors.files}</p>}
          </>
        )}
        {!editable && sub.evidenceFiles.length === 0 && <p className="text-xs text-brand-muted">No files attached.</p>}
      </SectionCard>

      {editable && (
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={() => navigate('/faculty/kmi')}>Cancel</SecondaryButton>
          <PrimaryButton onClick={submit} disabled={busy}><Send className="w-4 h-4" /> {busy ? 'Submitting…' : isNew ? 'Submit to IQAC Sub-Incharge' : 'Resubmit for verification'}</PrimaryButton>
        </div>
      )}

      {!isNew && <SectionCard title="Verification history"><StatusTimeline history={sub.history || []} /></SectionCard>}
      <DocumentViewerModal isOpen={!!viewing} onClose={() => setViewing(null)} document={viewing} />
    </div>
  );
};

export default KmiDetail;
