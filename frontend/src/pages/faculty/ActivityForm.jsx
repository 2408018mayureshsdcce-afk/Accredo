import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { Check, Save, ArrowLeft, ArrowRight, Send, UploadCloud, Trash2, FileText, Image as ImageIcon, Undo2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { apiError, prepareSignedFileUpload, formatBytes } from '../../services/activityApi';
import { TextField, TextAreaField, SelectField, Alert, PrimaryButton, SecondaryButton, Spinner } from '../../components/activity/formFields';
import { CompletenessChecklist, SectionCard } from '../../components/activity/ActivityView';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const STEPS = ['Basic Details', 'Coordinator', 'Activity Details', 'Student Details', 'Documents'];

const EMPTY = {
  title: '', activityType: '', mode: '', venue: '', startDate: '', endDate: '', academicYearId: '',
  assignmentId: '', criterionId: '', keyIndicatorId: '', metricId: '',
  coordinatorName: '', coordinatorDesignation: '', coordinatorEmail: '', coordinatorPhone: '',
  coCoordinators: '', resourcePerson: '', resourcePersonOrg: '', collaboratingAgency: '',
  objectives: '', description: '', outcomes: '', durationHours: '', fundingSource: '', budgetAmount: '',
  programme: '', classYear: '', totalParticipants: '', maleParticipants: '', femaleParticipants: '',
  externalParticipants: '', studentCoordinators: '', feedbackCollected: false
};

const ACCEPT = { pdf: ['.pdf'], image: ['.jpg', '.jpeg', '.png', '.webp'], doc: ['.docx'], sheet: ['.xlsx'] };
const EXT_MIME = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};
const mimeOf = (f) => f.type || EXT_MIME[f.name.split('.').pop().toLowerCase()] || '';
const blank = (v) => v === '' || v === null || v === undefined || (typeof v === 'string' && !v.trim());
const toForm = (a) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, a[k] === null || a[k] === undefined ? (typeof EMPTY[k] === 'boolean' ? false : '') : a[k]]));

const validate = (step, f) => {
  const e = {};
  if (step === 0) {
    if (blank(f.title)) e.title = 'Enter the activity title.';
    if (blank(f.activityType)) e.activityType = 'Choose the activity type.';
    if (blank(f.mode)) e.mode = 'Choose the mode.';
    if (blank(f.venue)) e.venue = 'Enter the venue or platform.';
    if (blank(f.startDate)) e.startDate = 'Choose the start date.';
    if (blank(f.endDate)) e.endDate = 'Choose the end date.';
    else if (f.startDate && f.endDate < f.startDate) e.endDate = 'End date cannot be before the start date.';
    if (blank(f.criterionId)) e.criterionId = 'Map this activity to a NAAC criterion.';
  }
  if (step === 1) {
    if (blank(f.coordinatorName)) e.coordinatorName = 'Enter the coordinator name.';
    if (blank(f.coordinatorEmail) && blank(f.coordinatorPhone)) e.coordinatorEmail = 'Provide an email or a phone number.';
  }
  if (step === 2) {
    if (blank(f.objectives)) e.objectives = 'Describe the objectives.';
    if (blank(f.description)) e.description = 'Describe what was done.';
  }
  if (step === 3) {
    if (blank(f.programme)) e.programme = 'Choose the programme.';
    if (blank(f.classYear)) e.classYear = 'Choose the class.';
    if (!(Number(f.totalParticipants) > 0)) e.totalParticipants = 'Enter the number of participants.';
    if ((Number(f.maleParticipants) || 0) + (Number(f.femaleParticipants) || 0) > (Number(f.totalParticipants) || 0)) e.maleParticipants = 'Male + female cannot exceed the total.';
  }
  return e;
};

const DocSlot = ({ def, files, activityId, locked, onChanged, maxBytes }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);
  const accept = def.accept.flatMap((g) => ACCEPT[g]).join(',');
  const full = def.multiple && files.length >= (def.max || 10);

  const upload = async (list) => {
    setErr('');
    setBusy(true);
    for (const file of Array.from(list).slice(0, def.multiple ? (def.max || 10) - files.length : 1)) {
      if (file.size > maxBytes) { setErr(`${file.name} is larger than ${Math.round(maxBytes / 1048576)} MB.`); continue; }
      try {
        const prepared = await prepareSignedFileUpload({
          file,
          mimeType: mimeOf(file),
          signPayload: { targetType: 'activity', activityId, docType: def.key }
        });
        await api.post(`/activities/${activityId}/documents`, { docType: def.key, ...prepared });
      } catch (e) { setErr(apiError(e, 'Upload failed.')); }
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
    onChanged();
  };
  const remove = async (d) => {
    try { await api.delete(`/activities/${activityId}/documents/${d.id}`); onChanged(); } catch (e) { setErr(apiError(e)); }
  };

  return (
    <div className={`rounded-xl border p-4 ${files.length ? 'border-emerald-200 bg-emerald-50/30' : def.required ? 'border-amber-200 bg-amber-50/30' : 'border-brand-border'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-700">{def.key}
          <span className={`ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded ${def.required ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{def.required ? 'Required' : 'Optional'}</span>
        </p>
        {files.length > 0 && <Check className="w-4 h-4 text-emerald-600" />}
      </div>
      <p className="text-[11px] text-brand-muted mt-0.5">{def.hint}{def.multiple ? ` · up to ${def.max || 10} files` : ''}</p>

      {files.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {files.map((d) => (
            <li key={d.id} className="flex items-center gap-2 text-xs bg-white border border-brand-border rounded-lg px-3 py-2">
              {d.mimeType.startsWith('image/') ? <ImageIcon className="w-4 h-4 text-brand-cyan flex-shrink-0" /> : <FileText className="w-4 h-4 text-brand-cyan flex-shrink-0" />}
              <span className="truncate flex-1 text-slate-700">{d.fileName}</span>
              <span className="text-brand-muted flex-shrink-0">{formatBytes(d.sizeBytes)}</span>
              {!locked && <button type="button" onClick={() => remove(d)} className="p-1 text-slate-300 hover:text-rose-600" aria-label={`Remove ${d.fileName}`}><Trash2 className="w-3.5 h-3.5" /></button>}
            </li>
          ))}
        </ul>
      )}

      {!locked && !full && (
        <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
          className={`mt-3 flex items-center justify-center gap-2 px-3 py-3 border-2 border-dashed rounded-lg text-xs cursor-pointer transition-colors ${drag ? 'border-brand-cyan bg-cyan-50' : 'border-slate-200 hover:border-brand-cyan/60 hover:bg-cyan-50/40'} ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
          <UploadCloud className="w-4 h-4 text-brand-cyan" />
          <span className="text-slate-600 font-medium">{busy ? 'Uploading…' : files.length && !def.multiple ? 'Replace file' : 'Choose file or drop here'}</span>
          <input ref={inputRef} type="file" className="sr-only" accept={accept} multiple={def.multiple} onChange={(e) => e.target.files.length && upload(e.target.files)} />
        </label>
      )}
      {err && <p className="mt-2 text-[11px] text-rose-600" role="alert">{err}</p>}
    </div>
  );
};

const ActivityForm = () => {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [meta, setMeta] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [activityId, setActivityId] = useState(id ? Number(id) : null);
  const [detail, setDetail] = useState(null); // { activity, completeness, permissions }
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState({ tone: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const createdHere = useRef(false);

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
    setBanner((b) => (b.tone === 'error' ? { tone: '', text: '' } : b));
  };

  const refresh = async (aid = activityId) => {
    if (!aid) return null;
    const res = await api.get(`/activities/${aid}`);
    setDetail(res.data);
    return res.data;
  };

  // initial load
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const m = (await api.get('/activities/meta')).data;
        if (!alive) return;
        setMeta(m);
        if (id) {
          if (createdHere.current) { setLoading(false); return; }
          const d = await refresh(Number(id));
          if (!alive) return;
          if (!d.permissions.canEdit) { navigate(`/faculty/activities/${id}`, { replace: true }); return; }
          setForm({ ...toForm(d.activity), academicYearId: d.activity.academicYearId });
          setMaxStep(4);
        } else {
          const base = { ...EMPTY, academicYearId: m.activeAcademicYear?.id || '', coordinatorName: user?.fullName || '', coordinatorEmail: user?.email || '', coordinatorPhone: user?.contactNumber || '' };
          const asg = m.myAssignments.find((a) => String(a.id) === sp.get('assignment'));
          if (asg) {
            Object.assign(base, { assignmentId: asg.id, criterionId: asg.criterionId, keyIndicatorId: asg.keyIndicatorId || '', metricId: asg.metricId || '', academicYearId: asg.academicYearId, title: asg.activityTitle || '' });
          }
          setForm(base);
        }
      } catch (e) {
        setBanner({ tone: 'error', text: apiError(e, 'Could not load the form.') });
      }
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [id]);

  const payload = () => ({ ...form, assignmentId: form.assignmentId || null });

  const save = async (quiet = false) => {
    if (blank(form.title)) { setErrors({ title: 'Enter a title before saving a draft.' }); setStep(0); return false; }
    setSaving(true);
    try {
      if (!activityId) {
        const res = await api.post('/activities', payload());
        const newId = res.data.activity.id;
        createdHere.current = true;
        setActivityId(newId);
        await refresh(newId);
        navigate(`/faculty/activities/${newId}/edit`, { replace: true });
      } else {
        await api.put(`/activities/${activityId}`, payload());
        await refresh();
      }
      if (!quiet) setBanner({ tone: 'success', text: 'Draft saved.' });
      setSaving(false);
      return true;
    } catch (e) {
      setBanner({ tone: 'error', text: apiError(e) });
      setSaving(false);
      return false;
    }
  };

  const goNext = async () => {
    const errs = validate(step, form);
    setErrors(errs);
    if (Object.keys(errs).length) { setBanner({ tone: 'error', text: 'Please fix the highlighted fields to continue.' }); return; }
    setBanner({ tone: '', text: '' });
    if (await save(true)) { setStep(step + 1); setMaxStep(Math.max(maxStep, step + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  const submit = async () => {
    setSaving(true);
    try {
      await api.post(`/activities/${activityId}/submit`);
      window.dispatchEvent(new Event('accredo:refresh-counts'));
      navigate(`/faculty/activities/${activityId}`, { replace: true, state: { flash: 'Submitted to your HOD for approval. You can follow its progress under Track Approval Status.' } });
    } catch (e) {
      setConfirmSubmit(false);
      setBanner({ tone: 'error', text: apiError(e) });
      await refresh();
      setSaving(false);
    }
  };

  if (loading || !meta) return banner.text ? <Alert>{banner.text}</Alert> : <Spinner />;

  const criterion = meta.criteria.find((c) => c.id === Number(form.criterionId));
  const kis = criterion?.keyIndicators || [];
  const metrics = kis.find((k) => k.id === Number(form.keyIndicatorId))?.metrics || [];
  const openAssignments = meta.myAssignments.filter((a) => a.status !== 'Completed' || a.id === Number(form.assignmentId));
  const docs = detail?.activity.documents || [];
  const returned = detail?.activity.status === 'Returned';
  const completeness = detail?.completeness;

  const onAssignment = (e) => {
    const a = meta.myAssignments.find((x) => String(x.id) === e.target.value);
    setForm((f) => a
      ? { ...f, assignmentId: a.id, criterionId: a.criterionId, keyIndicatorId: a.keyIndicatorId || '', metricId: a.metricId || '', academicYearId: a.academicYearId }
      : { ...f, assignmentId: '' });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
      <div className="xl:col-span-3 space-y-4">
        {returned && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl px-5 py-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 uppercase tracking-wide"><Undo2 className="w-3.5 h-3.5" /> Returned. Fix this, then resubmit</p>
            <p className="mt-1 text-sm text-rose-900">{detail.activity.returnRemarks}</p>
          </div>
        )}

        {/* Stepper */}
        <nav aria-label="Form steps" className="bg-white rounded-xl border border-brand-border shadow-sm px-4 py-4 overflow-x-auto">
          <ol className="flex items-center min-w-[560px]">
            {STEPS.map((label, i) => {
              const reachable = (i <= maxStep && activityId !== null) || i === step;
              return (
                <li key={label} className="flex items-center flex-1 last:flex-none">
                  <button type="button" disabled={!reachable} onClick={() => reachable && setStep(i)} aria-current={i === step ? 'step' : undefined}
                    className="flex items-center gap-2 disabled:cursor-not-allowed">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${i === step ? 'bg-brand-cyan text-white ring-4 ring-cyan-100' : i < step ? 'bg-brand-cyan text-white' : 'bg-slate-100 text-slate-400'}`}>
                      {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
                    </span>
                    <span className={`text-xs font-semibold whitespace-nowrap ${i === step ? 'text-slate-700' : 'text-slate-400'}`}>{label}</span>
                  </button>
                  {i < STEPS.length - 1 && <span className={`flex-1 h-0.5 mx-3 ${i < step ? 'bg-brand-cyan' : 'bg-slate-100'}`} />}
                </li>
              );
            })}
          </ol>
        </nav>

        {banner.text && <Alert tone={banner.tone || 'info'} onClose={() => setBanner({ tone: '', text: '' })}>{banner.text}</Alert>}

        <div className="bg-white rounded-xl border border-brand-border shadow-sm p-6">
          {step === 0 && (
            <div className="space-y-5">
              <h3 className="text-sm font-semibold text-slate-700">Basic Details</h3>
              {openAssignments.length > 0 && (
                <SelectField label="Link to an assigned NAAC responsibility" hint="Optional. Pre-fills the NAAC mapping and keeps the assignment status in sync." value={form.assignmentId} onChange={onAssignment}>
                  <option value="">Not linked</option>
                  {openAssignments.map((a) => <option key={a.id} value={a.id}>{a.metric ? `Metric ${a.metric.metricNumber}` : `Criterion ${a.criterion?.criterionNumber}`} · {a.activityTitle || a.metric?.name || a.criterion?.title}</option>)}
                </SelectField>
              )}
              <TextField label="Activity title" required value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Workshop on Full-Stack Web Development" maxLength={200} />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SelectField label="Activity type" required value={form.activityType} onChange={set('activityType')} error={errors.activityType}>
                  <option value="">Select type</option>{meta.options.activityTypes.map((t) => <option key={t}>{t}</option>)}
                </SelectField>
                <SelectField label="Mode" required value={form.mode} onChange={set('mode')} error={errors.mode}>
                  <option value="">Select mode</option>{meta.options.modes.map((t) => <option key={t}>{t}</option>)}
                </SelectField>
                <SelectField label="Academic year" required value={form.academicYearId} onChange={set('academicYearId')}>
                  {meta.academicYears.map((y) => <option key={y.id} value={y.id}>{y.yearName}{y.isActive ? ' (active)' : ''}</option>)}
                </SelectField>
              </div>
              <TextField label="Venue / platform" required value={form.venue} onChange={set('venue')} error={errors.venue} placeholder="Seminar Hall, or Microsoft Teams" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Start date" required type="date" value={form.startDate} onChange={set('startDate')} error={errors.startDate} />
                <TextField label="End date" required type="date" min={form.startDate || undefined} value={form.endDate} onChange={set('endDate')} error={errors.endDate} />
              </div>
              <fieldset className="rounded-xl border border-brand-border p-4 bg-slate-50/50">
                <legend className="px-2 text-xs font-semibold text-slate-600">NAAC mapping</legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <SelectField label="Criterion" required value={form.criterionId} error={errors.criterionId}
                    onChange={(e) => { setForm((f) => ({ ...f, criterionId: e.target.value, keyIndicatorId: '', metricId: '', assignmentId: '' })); setErrors((x) => ({ ...x, criterionId: undefined })); }}>
                    <option value="">Select criterion</option>{meta.criteria.map((c) => <option key={c.id} value={c.id}>{c.criterionNumber}. {c.title}</option>)}
                  </SelectField>
                  <SelectField label="Key indicator" value={form.keyIndicatorId} disabled={!kis.length}
                    onChange={(e) => setForm((f) => ({ ...f, keyIndicatorId: e.target.value, metricId: '' }))}>
                    <option value="">{kis.length ? 'Select key indicator' : 'None available'}</option>{kis.map((k) => <option key={k.id} value={k.id}>{k.indicatorNumber} {k.title}</option>)}
                  </SelectField>
                  <SelectField label="Metric" value={form.metricId} disabled={!metrics.length} onChange={set('metricId')}>
                    <option value="">{metrics.length ? 'Select metric' : 'None available'}</option>{metrics.map((m) => <option key={m.id} value={m.id}>{m.metricNumber} {m.name}</option>)}
                  </SelectField>
                </div>
              </fieldset>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <h3 className="text-sm font-semibold text-slate-700">Coordinator Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Coordinator name" required value={form.coordinatorName} onChange={set('coordinatorName')} error={errors.coordinatorName} />
                <TextField label="Designation" value={form.coordinatorDesignation} onChange={set('coordinatorDesignation')} placeholder="Assistant Professor" />
                <TextField label="Email" type="email" value={form.coordinatorEmail} onChange={set('coordinatorEmail')} error={errors.coordinatorEmail} />
                <TextField label="Phone" value={form.coordinatorPhone} onChange={set('coordinatorPhone')} />
              </div>
              <TextAreaField label="Co-coordinators" rows={2} value={form.coCoordinators} onChange={set('coCoordinators')} hint="Names, one per line" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Resource person / guest" value={form.resourcePerson} onChange={set('resourcePerson')} />
                <TextField label="Resource person's organisation" value={form.resourcePersonOrg} onChange={set('resourcePersonOrg')} />
              </div>
              <TextField label="Collaborating agency" value={form.collaboratingAgency} onChange={set('collaboratingAgency')} hint="Industry partner, NGO or institution, if any" />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h3 className="text-sm font-semibold text-slate-700">Activity Details</h3>
              <TextAreaField label="Objectives" required value={form.objectives} onChange={set('objectives')} error={errors.objectives} rows={3} />
              <TextAreaField label="Description" required value={form.description} onChange={set('description')} error={errors.description} rows={4} hint="What happened, who delivered it, how it was conducted" />
              <TextAreaField label="Outcomes / impact" value={form.outcomes} onChange={set('outcomes')} rows={3} hint="What participants gained. Specific numbers help the reviewers" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <TextField label="Duration (hours)" type="number" min="0" step="0.5" value={form.durationHours} onChange={set('durationHours')} />
                <SelectField label="Funding source" value={form.fundingSource} onChange={set('fundingSource')}>
                  <option value="">Select</option>{meta.options.fundingSources.map((t) => <option key={t}>{t}</option>)}
                </SelectField>
                <TextField label="Budget (₹)" type="number" min="0" value={form.budgetAmount} onChange={set('budgetAmount')} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h3 className="text-sm font-semibold text-slate-700">Student Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectField label="Programme" required value={form.programme} onChange={set('programme')} error={errors.programme}>
                  <option value="">Select programme</option>{meta.options.programmes.map((t) => <option key={t}>{t}</option>)}
                </SelectField>
                <SelectField label="Class" required value={form.classYear} onChange={set('classYear')} error={errors.classYear}>
                  <option value="">Select class</option>{meta.options.classYears.map((t) => <option key={t}>{t}</option>)}
                </SelectField>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <TextField label="Total participants" required type="number" min="0" value={form.totalParticipants} onChange={set('totalParticipants')} error={errors.totalParticipants} />
                <TextField label="Male" type="number" min="0" value={form.maleParticipants} onChange={set('maleParticipants')} error={errors.maleParticipants} />
                <TextField label="Female" type="number" min="0" value={form.femaleParticipants} onChange={set('femaleParticipants')} />
                <TextField label="External" type="number" min="0" value={form.externalParticipants} onChange={set('externalParticipants')} />
              </div>
              <TextAreaField label="Student coordinators" rows={2} value={form.studentCoordinators} onChange={set('studentCoordinators')} hint="Names, comma separated" />
              <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                <input type="checkbox" checked={form.feedbackCollected} onChange={set('feedbackCollected')} className="w-4 h-4 rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan" />
                Participant feedback was collected
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-700">Supporting Documents</h3>
                <p className="text-xs text-brand-muted mt-0.5">Upload the evidence your HOD and IQAC will verify. Files are saved the moment they upload.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {meta.options.documentTypes.map((def) => (
                  <DocSlot key={def.key} def={def} files={docs.filter((d) => d.docType === def.key)} activityId={activityId} maxBytes={meta.options.maxUploadBytes} locked={false} onChanged={() => refresh()} />
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 pt-5 border-t border-brand-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {step > 0 ? <SecondaryButton onClick={() => { setStep(step - 1); setBanner({ tone: '', text: '' }); }}><ArrowLeft className="w-4 h-4" /> Back</SecondaryButton>
                : <Link to="/faculty/activities"><SecondaryButton>Cancel</SecondaryButton></Link>}
            </div>
            <div className="flex gap-2">
              <SecondaryButton onClick={() => save()} disabled={saving}><Save className="w-4 h-4" /> Save draft</SecondaryButton>
              {step < STEPS.length - 1 ? (
                <PrimaryButton onClick={goNext} disabled={saving}>Save & continue <ArrowRight className="w-4 h-4" /></PrimaryButton>
              ) : (
                <PrimaryButton onClick={() => setConfirmSubmit(true)} disabled={saving || !completeness?.complete}><Send className="w-4 h-4" /> {returned ? 'Resubmit to HOD' : 'Submit to HOD'}</PrimaryButton>
              )}
            </div>
          </div>
        </div>
      </div>

      <aside className="xl:col-span-1">
        <div className="xl:sticky xl:top-24 space-y-4">
          <SectionCard title="Submission checklist" subtitle="Everything below must be complete to submit">
            {completeness ? <CompletenessChecklist completeness={completeness} /> : (
              <p className="text-xs text-brand-muted">Your draft is saved when you press <b>Save & continue</b>. The checklist appears after that.</p>
            )}
          </SectionCard>
          {detail && <p className="text-[11px] text-brand-muted px-1">{detail.activity.activityCode} · Draft saved automatically between steps.</p>}
        </div>
      </aside>

      <ConfirmDialog isOpen={confirmSubmit} onClose={() => setConfirmSubmit(false)} onConfirm={submit} isLoading={saving}
        title={returned ? 'Resubmit to HOD?' : 'Submit to HOD?'}
        message={<>Your HOD will review <b>{form.title}</b>. You won't be able to edit it while it's under review unless it's returned to you.</>}
        confirmText={returned ? 'Resubmit' : 'Submit for approval'} />
    </div>
  );
};

export default ActivityForm;
