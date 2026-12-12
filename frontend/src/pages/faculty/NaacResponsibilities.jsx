import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Target, Upload, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react';
import api from '../../services/api';
import { kmiApi } from '../../services/kmiApi';
import { apiError, formatDate } from '../../services/activityApi';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';

const NaacResponsibilities = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([api.get('/activities/meta'), api.get('/activities/mine', { params: { limit: 100 } }), kmiApi.mine({ limit: 100 })])
      .then(([m, a, k]) => setData({ assignments: m.data.myAssignments, activities: a.data.activities, kmis: k.data.submissions }))
      .catch((e) => setError(apiError(e)));
  }, []);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;

  const today = new Date().toISOString().split('T')[0];
  const rows = data.assignments.map((a) => ({ ...a, shown: a.status !== 'Completed' && a.submissionDeadline < today ? 'Overdue' : a.status, linked: data.activities.filter((x) => x.assignmentId === a.id), kmis: data.kmis.filter((x) => x.assignmentId === a.id), isKmi: a.responsibilityType === 'Key Metric Indicator' }));
  if (rows.length === 0) return <div className="bg-white rounded-xl border border-brand-border"><EmptyState icon={Target} title="No NAAC responsibilities assigned" description="When the administrator or IQAC assigns you a metric, it will show up here with its deadline." /></div>;

  return (
    <div className="space-y-4">
      <Alert tone="info"><b>Activity Report</b> responsibilities open the activity form pre-filled with that NAAC mapping. <b>Key Metric Indicator</b> responsibilities are submitted as data and evidence to the IQAC Sub-Incharge for verification. Status updates automatically as your submission is approved.</Alert>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rows.map((a) => (
          <article key={a.id} className="bg-white rounded-xl border border-brand-border shadow-sm p-5 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-brand-cyan uppercase tracking-wider">
                  {a.isKmi ? 'KMI · ' : ''}Criterion {a.criterion?.criterionNumber}{a.keyIndicator ? ` › KI ${a.keyIndicator.indicatorNumber}` : ''}{a.metric ? ` › ${a.metric.metricNumber}` : ''}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-slate-700">{a.activityTitle || a.metric?.name || a.criterion?.title}</h3>
              </div>
              <Badge variant={a.shown}>{a.shown}</Badge>
            </div>
            {a.instructions && <p className="mt-2 text-xs text-slate-500">{a.instructions}</p>}
            <div className="mt-3 flex items-center gap-4 text-[11px] text-brand-muted">
              <span className="flex items-center gap-1"><CalendarClock className="w-3.5 h-3.5" /> Due {formatDate(a.submissionDeadline)}</span>
              <span>{a.academicYear?.yearName}</span>
            </div>
            {a.linked.length > 0 && (
              <ul className="mt-3 space-y-1">
                {a.linked.map((x) => (
                  <li key={x.id} className="text-xs flex items-center gap-1.5 text-slate-600">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${x.status === 'Approved' ? 'text-emerald-500' : 'text-slate-300'}`} />
                    <Link to={`/faculty/activities/${x.id}`} className="hover:text-brand-cyan truncate">{x.title}</Link>
                    <span className="text-brand-muted">· {x.status}</span>
                  </li>
                ))}
              </ul>
            )}
            {a.kmis.length > 0 && (
              <ul className="mt-3 space-y-1">
                {a.kmis.map((x) => (
                  <li key={x.id} className="text-xs flex items-center gap-1.5 text-slate-600">
                    <ClipboardList className={`w-3.5 h-3.5 ${x.status === 'Verified' || x.status === 'Compiled' ? 'text-emerald-500' : x.status === 'Needs Correction' ? 'text-rose-500' : 'text-slate-300'}`} />
                    <Link to={`/faculty/kmi/${x.id}`} className="hover:text-brand-cyan truncate">{x.subMetricNumber}: {x.submissionTitle}</Link>
                    <span className="text-brand-muted">· {x.status}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 pt-4 border-t border-slate-100 mt-auto">
              {a.status === 'Completed' ? (
                <p className="text-xs font-medium text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Completed</p>
              ) : a.isKmi ? (
                <Link to={`/faculty/kmi/new?assignment=${a.id}`} className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg">
                  <Upload className="w-3.5 h-3.5" /> Submit KMI data
                </Link>
              ) : (
                <Link to={`/faculty/activities/new?assignment=${a.id}`} className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg">
                  <Upload className="w-3.5 h-3.5" /> Upload data
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default NaacResponsibilities;
