import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Route } from 'lucide-react';
import { useList } from '../../services/useList';
import { useActivity, ReviewTimeline } from '../../components/activity/ActivityView';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import StatusBadge from '../../components/activity/StatusBadge';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import { formatDate } from '../../services/activityApi';

const Detail = ({ id }) => {
  const { loading, data, error } = useActivity(id);
  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const a = data.activity;
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-700">{a.title}</h3>
            <p className="text-[11px] text-brand-muted">{a.activityCode}</p>
          </div>
          <StatusBadge status={a.status} />
        </div>
        {a.status === 'Returned' && (
          <div className="mt-3 bg-rose-50 border border-rose-100 rounded-lg px-4 py-3 text-xs text-rose-800">
            <b>Returned:</b> {a.returnRemarks} <Link to={`/faculty/activities/${a.id}/edit`} className="font-semibold text-brand-cyan ml-1 hover:underline">Fix & resubmit</Link>
          </div>
        )}
      </div>
      <ApprovalPipeline stage={a.stage} status={a.status} returnedFromStage={a.returnedFromStage} />
      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">History</h4>
        <ReviewTimeline reviews={a.reviews} />
      </div>
      <Link to={`/faculty/activities/${a.id}`} className="inline-block text-xs font-semibold text-brand-cyan hover:underline">Open full activity</Link>
    </div>
  );
};

const TrackStatus = () => {
  const { rows, loading, error } = useList('/activities/mine', { group: 'submitted', limit: 50 });
  const [selected, setSelected] = useState(null);
  useEffect(() => { if (!selected && rows.length) setSelected(rows[0].id); }, [rows]);
  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  if (rows.length === 0) return <div className="bg-white rounded-xl border border-brand-border"><EmptyState icon={Route} title="Nothing to track yet" description="Once you submit an activity you can follow it through every approval stage here." /></div>;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-2 bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden self-start">
        <div className="flex justify-between px-4 py-2.5 bg-slate-50/70 text-[11px] font-semibold text-brand-muted uppercase tracking-wider">
          <span>Activity</span><span>Status</span>
        </div>
        <ul className="divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
          {rows.map((a) => (
            <li key={a.id}>
              <button onClick={() => setSelected(a.id)} aria-current={selected === a.id}
                className={`w-full flex gap-3 px-4 py-3 text-left items-center justify-between transition-colors ${selected === a.id ? 'bg-brand-cyanLight border-l-4 border-brand-cyan' : 'hover:bg-slate-50 border-l-4 border-transparent'}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-700 truncate">{a.title}</span>
                  <span className="block text-[10px] text-brand-muted">{formatDate(a.updatedAt)}</span>
                </span>
                <span className="flex-shrink-0"><StatusBadge status={a.status} /></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="lg:col-span-3 bg-white rounded-xl border border-brand-border shadow-sm p-5">
        {selected && <Detail key={selected} id={selected} />}
      </div>
    </div>
  );
};

export default TrackStatus;
