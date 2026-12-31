import React, { useEffect, useState } from 'react';
import { FileText, Image as ImageIcon, Download, CheckCircle2, Circle, ArrowRight, Undo2, Send, BadgeCheck, RotateCcw } from 'lucide-react';
import api from '../../services/api';
import { downloadDocument, fetchImageUrl, formatBytes, formatDate, formatDateTime, STAGE_LABEL, apiError } from '../../services/activityApi';

export const Field = ({ label, children, wide = false }) => (
  <div className={wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">{label}</dt>
    <dd className="mt-1 text-xs text-slate-800 whitespace-pre-line break-words leading-relaxed">
      {children === null || children === undefined || children === '' ? '—' : children}
    </dd>
  </div>
);

export const SectionCard = ({ title, subtitle, action, children, className = '' }) => (
  <section className={`bg-white rounded-xl border border-brand-border shadow-academic ${className}`}>
    <header className="px-5 py-4 border-b border-brand-border flex items-start justify-between gap-3 bg-slate-50/50 rounded-t-xl">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-brand-muted mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </header>
    <div className="p-5">{children}</div>
  </section>
);

const Thumb = ({ activityId, doc }) => {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let url;
    let alive = true;
    fetchImageUrl(activityId, doc)
      .then((u) => { url = u; if (alive) setSrc(u); })
      .catch(() => {});
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [activityId, doc.id]);
  return src ? (
    <img src={src} alt={doc.fileName} className="w-full h-full object-cover" />
  ) : (
    <ImageIcon className="w-5 h-5 text-slate-300" />
  );
};

export const DocumentList = ({ activityId, documents = [], onError }) => {
  const [busy, setBusy] = useState(null);
  const grab = async (doc) => {
    setBusy(doc.id);
    try { await downloadDocument(activityId, doc); } catch (e) { onError?.(apiError(e, 'Could not download the file.')); }
    setBusy(null);
  };
  if (documents.length === 0) {
    return <p className="text-xs text-brand-muted">No supporting documents uploaded.</p>;
  }
  const groups = documents.reduce((m, d) => ((m[d.docType] = [...(m[d.docType] || []), d]), m), {});
  return (
    <div className="space-y-4">
      {Object.entries(groups).map(([type, docs]) => (
        <div key={type}>
          <p className="text-[11px] font-semibold text-slate-500 mb-1.5">{type}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {docs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => grab(d)}
                disabled={busy === d.id}
                className="flex items-center gap-3 p-2 text-left rounded-lg border border-brand-border hover:border-brand-cyan/50 hover:bg-cyan-50/40 transition-colors group disabled:opacity-60"
              >
                <span className="w-12 h-12 rounded-md bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center flex-shrink-0">
                  {d.mimeType.startsWith('image/') ? <Thumb activityId={activityId} doc={d} /> : <FileText className="w-5 h-5 text-brand-cyan" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-700 truncate">{d.fileName}</span>
                  <span className="block text-[10px] text-brand-muted">{formatBytes(d.sizeBytes)}</span>
                </span>
                <Download className="w-4 h-4 text-slate-300 group-hover:text-brand-cyan flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export const CompletenessChecklist = ({ completeness }) => {
  if (!completeness) return null;
  const groups = completeness.items.reduce((m, i) => ((m[i.group] = [...(m[i.group] || []), i]), m), {});
  return (
    <div>
      <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
        <span className="text-slate-700">{completeness.complete ? 'Ready for review' : 'Incomplete'}</span>
        <span className={completeness.complete ? 'text-emerald-600' : 'text-amber-600'}>{completeness.percent}%</span>
      </div>
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
        <div
          className={`h-full rounded-full transition-all ${completeness.complete ? 'bg-emerald-500' : 'bg-amber-500'}`}
          style={{ width: `${completeness.percent}%` }}
        />
      </div>
      <div className="space-y-3">
        {Object.entries(groups).map(([group, items]) => (
          <div key={group}>
            <p className="text-[11px] font-semibold text-slate-500 mb-1">{group}</p>
            <ul className="space-y-1">
              {items.map((i) => (
                <li key={i.key} className="flex items-start gap-2 text-xs">
                  {i.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" /> : <Circle className="w-4 h-4 text-amber-400 flex-shrink-0" />}
                  <span className={i.ok ? 'text-slate-600' : 'text-slate-800 font-medium'}>{i.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

const ACTION_STYLE = {
  Submitted: { icon: Send, dot: 'bg-emerald-500' },
  Resubmitted: { icon: RotateCcw, dot: 'bg-emerald-500' },
  Forwarded: { icon: ArrowRight, dot: 'bg-cyan-600' },
  Returned: { icon: Undo2, dot: 'bg-rose-500' },
  Approved: { icon: BadgeCheck, dot: 'bg-emerald-600' }
};

export const ReviewTimeline = ({ reviews = [] }) => {
  if (reviews.length === 0) return <p className="text-xs text-brand-muted">Not submitted yet. History appears here once it is.</p>;
  return (
    <ol className="relative border-l border-slate-200 ml-3 space-y-5">
      {reviews.map((r) => {
        const s = ACTION_STYLE[r.action] || ACTION_STYLE.Forwarded;
        const Icon = s.icon;
        return (
          <li key={r.id} className="ml-5">
            <span className={`absolute -left-3 w-6 h-6 rounded-full ${s.dot} text-white flex items-center justify-center ring-4 ring-white`}>
              <Icon className="w-3 h-3" />
            </span>
            <p className="text-xs font-semibold text-slate-700">
              {r.action}
              <span className="font-normal text-slate-500">
                {' '}by {r.actor?.fullName || 'System'} ({r.actorRole || '—'})
              </span>
            </p>
            <p className="text-[11px] text-brand-muted">
              {STAGE_LABEL[r.fromStage]} → {STAGE_LABEL[r.toStage]} · {formatDateTime(r.createdAt)}
            </p>
            {r.remarks && (
              <p className={`mt-1.5 text-xs rounded-lg px-3 py-2 border ${r.action === 'Returned' ? 'bg-rose-50 border-rose-100 text-rose-800' : 'bg-slate-50 border-slate-100 text-slate-600'}`}>
                {r.remarks}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
};

// Read-only rendering of the four form sections.
export const ActivityDetails = ({ a }) => (
  <div className="space-y-5">
    <SectionCard title="Basic Details">
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Field label="Activity code">{a.activityCode}</Field>
        <Field label="Type">{a.activityType}</Field>
        <Field label="Mode">{a.mode}</Field>
        <Field label="Venue">{a.venue}</Field>
        <Field label="Date">{a.startDate ? `${formatDate(a.startDate)}${a.endDate && a.endDate !== a.startDate ? ` to ${formatDate(a.endDate)}` : ''}` : null}</Field>
        <Field label="Academic year">{a.academicYear?.yearName}</Field>
        <Field label="NAAC criterion">{a.criterion ? `${a.criterion.criterionNumber}. ${a.criterion.title}` : null}</Field>
        <Field label="Key indicator">{a.keyIndicator ? `${a.keyIndicator.indicatorNumber} ${a.keyIndicator.title}` : null}</Field>
        <Field label="Metric">{a.metric ? `${a.metric.metricNumber} ${a.metric.name}` : null}</Field>
      </dl>
    </SectionCard>
    <SectionCard title="Coordinator Details">
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Field label="Coordinator">{a.coordinatorName}</Field>
        <Field label="Designation">{a.coordinatorDesignation}</Field>
        <Field label="Contact">{[a.coordinatorEmail, a.coordinatorPhone].filter(Boolean).join(' · ')}</Field>
        <Field label="Co-coordinators">{a.coCoordinators}</Field>
        <Field label="Resource person">{[a.resourcePerson, a.resourcePersonOrg].filter(Boolean).join(', ')}</Field>
        <Field label="Collaborating agency">{a.collaboratingAgency}</Field>
      </dl>
    </SectionCard>
    <SectionCard title="Activity Details">
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Field label="Duration">{a.durationHours ? `${a.durationHours} hours` : null}</Field>
        <Field label="Funding">{a.fundingSource}</Field>
        <Field label="Budget">{a.budgetAmount ? `₹${Number(a.budgetAmount).toLocaleString('en-IN')}` : null}</Field>
        <Field label="Objectives" wide>{a.objectives}</Field>
        <Field label="Description" wide>{a.description}</Field>
        <Field label="Outcomes" wide>{a.outcomes}</Field>
      </dl>
    </SectionCard>
    <SectionCard title="Student Details">
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Field label="Programme">{a.programme}</Field>
        <Field label="Class">{a.classYear}</Field>
        <Field label="Participants">
          {a.totalParticipants != null ? `${a.totalParticipants} total (${a.maleParticipants ?? 0} male, ${a.femaleParticipants ?? 0} female)` : null}
        </Field>
        <Field label="External participants">{a.externalParticipants}</Field>
        <Field label="Student coordinators">{a.studentCoordinators}</Field>
        <Field label="Feedback collected">{a.feedbackCollected ? 'Yes' : 'No'}</Field>
      </dl>
    </SectionCard>
  </div>
);

// Fetch helper shared by the detail pages.
export const useActivity = (id) => {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const reload = async () => {
    try {
      const res = await api.get(`/activities/${id}`);
      setState({ loading: false, error: '', data: res.data });
    } catch (e) {
      setState({ loading: false, error: apiError(e, 'Could not load this activity.'), data: null });
    }
  };
  useEffect(() => { setState((s) => ({ ...s, loading: true })); reload(); }, [id]);
  return { ...state, reload };
};
