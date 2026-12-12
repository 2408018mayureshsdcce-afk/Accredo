import React from 'react';
import { Link } from 'react-router-dom';
import { Undo2, Pencil, CheckCircle2 } from 'lucide-react';
import { useList } from '../../services/useList';
import { formatDateTime, STAGE_LABEL } from '../../services/activityApi';
import { Alert, Spinner, PrimaryButton } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';

const ReturnedActivities = () => {
  const { rows, loading, error } = useList('/activities/mine', { group: 'returned', limit: 50 });
  if (loading) return <Spinner />;
  return (
    <div className="space-y-4 max-w-4xl">
      {error && <Alert>{error}</Alert>}
      {rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-brand-border"><EmptyState icon={CheckCircle2} title="Nothing to correct" description="When your HOD sends an activity back with remarks, it will appear here." /></div>
      ) : (
        <>
          <Alert tone="info">Read the reviewer's remarks, update the activity or its documents, then resubmit it to your HOD.</Alert>
          {rows.map((a) => (
            <article key={a.id} className="bg-white rounded-xl border border-rose-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/faculty/activities/${a.id}`} className="text-sm font-semibold text-slate-700 hover:text-brand-cyan">{a.title}</Link>
                  <p className="text-[11px] text-brand-muted mt-0.5">{a.activityCode} · returned by {STAGE_LABEL[a.returnedFromStage] || 'reviewer'} · {formatDateTime(a.updatedAt)}</p>
                </div>
                <Link to={`/faculty/activities/${a.id}/edit`}><PrimaryButton><Pencil className="w-3.5 h-3.5" /> Edit & resubmit</PrimaryButton></Link>
              </div>
              <div className="px-5 pb-4">
                <div className="bg-rose-50 border border-rose-100 rounded-lg px-4 py-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 uppercase tracking-wide"><Undo2 className="w-3.5 h-3.5" /> Reviewer remarks</p>
                  <p className="mt-1 text-sm text-rose-900">{a.returnRemarks}</p>
                </div>
              </div>
            </article>
          ))}
        </>
      )}
    </div>
  );
};

export default ReturnedActivities;
