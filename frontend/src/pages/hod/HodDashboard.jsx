import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Send, Undo2, BadgeCheck, FileStack, UsersRound, ArrowRight, Timer } from 'lucide-react';
import api from '../../services/api';
import { apiError, formatDateTime } from '../../services/activityApi';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/activity/StatCard';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import { SectionCard } from '../../components/activity/ActivityView';
import { Alert, Spinner, PrimaryButton } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';

const ACTION_TONE = { Forwarded: 'text-cyan-700 bg-cyan-50', Returned: 'text-rose-700 bg-rose-50', Approved: 'text-emerald-700 bg-emerald-50', Submitted: 'text-slate-600 bg-slate-100', Resubmitted: 'text-slate-600 bg-slate-100' };

const HodDashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/hod/dashboard').then((r) => setData(r.data)).catch((e) => setError(apiError(e))); }, []);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const { stats, queue, facultyOverview, criteriaCoverage, recentDecisions } = data;

  const cards = [
    { title: 'Awaiting My Review', value: stats.awaitingReview, icon: ClipboardCheck, tone: 'amber', to: '/hod/reviews', emphasise: stats.awaitingReview > 0, subtext: stats.awaitingReview ? `Oldest waiting ${stats.oldestWaitingDays} day${stats.oldestWaitingDays === 1 ? '' : 's'}` : 'Queue is clear' },
    { title: 'Forwarded to IQAC', value: stats.forwarded, icon: Send, tone: 'violet', to: '/hod/activities?group=past_hod', subtext: 'Cleared the HOD stage' },
    { title: 'Returned to Faculty', value: stats.returned, icon: Undo2, tone: 'rose', to: '/hod/activities?status=Returned', subtext: 'Awaiting corrections' },
    { title: 'Approved & Published', value: stats.approved, icon: BadgeCheck, tone: 'emerald', to: '/hod/activities?group=approved', subtext: 'Final approval received' },
    { title: 'Submitted Activities', value: stats.totalSubmitted, icon: FileStack, to: '/hod/activities', subtext: 'Across the department' },
    { title: 'Department Faculty', value: stats.facultyCount, icon: UsersRound, tone: 'slate', to: '/hod/faculty', subtext: user?.department?.name }
  ];
  const maxCov = Math.max(1, ...criteriaCoverage.map((c) => c.total));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-700">{user?.department?.name || 'Department'} · Review Overview</h2>
          <p className="text-xs text-brand-muted">Welcome, {user?.fullName}. {stats.awaitingReview ? `${stats.awaitingReview} activit${stats.awaitingReview === 1 ? 'y needs' : 'ies need'} your decision.` : 'Nothing is waiting on you.'}</p>
        </div>
        {stats.awaitingReview > 0 && <Link to="/hod/reviews"><PrimaryButton>Open review queue <ArrowRight className="w-4 h-4" /></PrimaryButton></Link>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">{cards.map((c) => <StatCard key={c.title} {...c} />)}</div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard className="xl:col-span-2" title="Needs your review" subtitle="Longest waiting first" action={<Link to="/hod/reviews" className="text-xs font-semibold text-brand-cyan hover:underline">View all</Link>}>
          {queue.length === 0 ? <EmptyState icon={ClipboardCheck} title="You're all caught up" description="New submissions from your faculty will appear here." /> : (
            <ul className="divide-y divide-slate-100 -my-2">
              {queue.map((a) => (
                <li key={a.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{a.title}</p>
                    <p className="text-[11px] text-brand-muted mt-0.5">
                      {a.faculty?.fullName} · {a.criterion ? `Criterion ${a.criterion.criterionNumber}` : 'No mapping'} ·{' '}
                      <span className={a.daysWaiting >= 5 ? 'text-rose-600 font-semibold' : a.daysWaiting >= 3 ? 'text-amber-600 font-medium' : ''}>{a.daysWaiting === 0 ? 'submitted today' : `waiting ${a.daysWaiting}d`}</span>
                    </p>
                    {a.returnedFromStage === 'iqac_sub' && <span className="inline-block mt-1 text-[10px] font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded px-1.5 py-0.5">Returned from IQAC Sub-Incharge</span>}
                  </div>
                  <Link to={`/hod/reviews/${a.id}`} className="px-3 py-1.5 text-xs font-semibold text-brand-cyan border border-cyan-200 hover:bg-cyan-50 rounded-lg">Review</Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="NAAC coverage" subtitle="Dark = approved, light = still in progress">
          {criteriaCoverage.length === 0 ? <p className="text-xs text-brand-muted">No mapped activities yet.</p> : (
            <ul className="space-y-3">
              {criteriaCoverage.map((c) => (
                <li key={c.id}>
                  <div className="flex justify-between text-xs mb-1"><span className="font-medium text-slate-600 truncate pr-2">Criterion {c.criterionNumber}</span><span className="text-brand-muted flex-shrink-0">{c.approved}/{c.total} approved</span></div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden" role="img" aria-label={`Criterion ${c.criterionNumber}: ${c.approved} of ${c.total} approved`}>
                    <div className="h-full bg-cyan-200 rounded-full relative" style={{ width: `${(c.total / maxCov) * 100}%` }}>
                      <div className="absolute inset-y-0 left-0 bg-brand-cyan rounded-full" style={{ width: `${c.total ? (c.approved / c.total) * 100 : 0}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard className="xl:col-span-2" title="Faculty progress" action={<Link to="/hod/faculty" className="text-xs font-semibold text-brand-cyan hover:underline">Details</Link>}>
          <div className="overflow-x-auto -mx-5 -mb-5">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50/70 text-[11px] font-semibold text-brand-muted uppercase tracking-wider"><tr>
                <th className="px-5 py-2.5 text-left">Faculty</th><th className="px-3 text-center">Awaiting me</th><th className="px-3 text-center">Returned</th><th className="px-3 text-center">In IQAC</th><th className="px-3 text-center">Approved</th><th className="px-3 text-center">Open tasks</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {facultyOverview.map((f) => (
                  <tr key={f.id}><td className="px-5 py-3 font-medium text-slate-700">{f.fullName}</td>
                    <td className="text-center"><b className={f.awaitingMe ? 'text-amber-600' : 'text-slate-400'}>{f.awaitingMe}</b></td>
                    <td className="text-center"><b className={f.returned ? 'text-rose-600' : 'text-slate-400'}>{f.returned}</b></td>
                    <td className="text-center text-slate-600">{f.inIqac}</td><td className="text-center text-emerald-600 font-semibold">{f.approved}</td>
                    <td className="text-center">{f.assignmentsOverdue ? <span className="text-rose-600 font-semibold">{f.assignmentsOpen} ({f.assignmentsOverdue} overdue)</span> : <span className="text-slate-600">{f.assignmentsOpen}</span>}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Your recent decisions">
          {recentDecisions.length === 0 ? <p className="text-xs text-brand-muted">No decisions yet.</p> : (
            <ul className="space-y-3">
              {recentDecisions.map((d) => (
                <li key={d.id} className="text-xs">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${ACTION_TONE[d.action] || ACTION_TONE.Submitted}`}>{d.action}</span>
                  <Link to={`/hod/activities/${d.activityId}`} className="block mt-1 font-medium text-slate-700 hover:text-brand-cyan truncate">{d.activity?.title}</Link>
                  <span className="text-[11px] text-brand-muted">{formatDateTime(d.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
};

export default HodDashboard;
