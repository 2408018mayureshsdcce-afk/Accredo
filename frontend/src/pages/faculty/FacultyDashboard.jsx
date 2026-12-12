import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, Hourglass, ShieldCheck, Landmark, BadgeCheck, Undo2, FilePlus2, AlertTriangle, ArrowRight, Target } from 'lucide-react';
import api from '../../services/api';
import { apiError, formatDate } from '../../services/activityApi';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/activity/StatCard';
import StatusBadge from '../../components/activity/StatusBadge';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import { SectionCard } from '../../components/activity/ActivityView';
import { Alert, Spinner, PrimaryButton } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';

const FacultyDashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/activities/dashboard').then((r) => setData(r.data)).catch((e) => setError(apiError(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const { stats, recentActivities, returnedActivities, assignments } = data;

  const cards = [
    { title: 'Total Activities', value: stats.total, icon: FolderOpen, to: '/faculty/activities', subtext: stats.drafts ? `${stats.drafts} still in draft` : 'All activities you created' },
    { title: 'Pending HOD Approval', value: stats.pendingHod, icon: Hourglass, tone: 'amber', to: '/faculty/activities?group=pending_hod', subtext: 'Waiting for your HOD' },
    { title: 'Approved by HOD', value: stats.approvedByHod, icon: ShieldCheck, tone: 'violet', to: '/faculty/activities?group=past_hod', subtext: 'Cleared the HOD stage' },
    { title: 'Pending IQAC Verification', value: stats.pendingIqac, icon: Landmark, tone: 'slate', to: '/faculty/activities?group=in_iqac', subtext: 'With IQAC or Principal' },
    { title: 'Approved Activities', value: stats.approved, icon: BadgeCheck, tone: 'emerald', to: '/faculty/activities?group=approved', subtext: 'Published and locked' },
    { title: 'Returned for Correction', value: stats.returned, icon: Undo2, tone: 'rose', to: '/faculty/returned', subtext: stats.returned ? 'Needs your action' : 'Nothing to fix', emphasise: stats.returned > 0 }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-700">Welcome back, {user?.fullName?.split(' ').slice(0, 2).join(' ')}</h2>
          <p className="text-xs text-brand-muted">{user?.department?.name} · {assignments.open} open NAAC responsibilit{assignments.open === 1 ? 'y' : 'ies'}{assignments.overdue ? `, ${assignments.overdue} overdue` : ''}</p>
        </div>
        <Link to="/faculty/activities/new"><PrimaryButton><FilePlus2 className="w-4 h-4" /> Create New Activity</PrimaryButton></Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((c) => <StatCard key={c.title} {...c} />)}
      </div>

      {returnedActivities.length > 0 && (
        <section className="bg-rose-50/60 border border-rose-200 rounded-xl p-5">
          <div className="flex items-center gap-2 text-rose-700 text-sm font-semibold">
            <AlertTriangle className="w-4 h-4" /> {returnedActivities.length} activit{returnedActivities.length === 1 ? 'y was' : 'ies were'} returned and {returnedActivities.length === 1 ? 'needs' : 'need'} your attention
          </div>
          <ul className="mt-3 space-y-2">
            {returnedActivities.map((a) => (
              <li key={a.id} className="bg-white border border-rose-100 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-700 truncate">{a.title}</p>
                  <p className="text-xs text-rose-700 mt-0.5 line-clamp-1">“{a.returnRemarks}”</p>
                </div>
                <Link to={`/faculty/activities/${a.id}/edit`} className="text-xs font-semibold text-brand-cyan hover:underline flex items-center gap-1">Fix & resubmit <ArrowRight className="w-3.5 h-3.5" /></Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard className="xl:col-span-2" title="Recent Activity" subtitle="Where your latest activities sit in the approval chain"
          action={<Link to="/faculty/activities" className="text-xs font-semibold text-brand-cyan hover:underline">View all</Link>}>
          {recentActivities.length === 0 ? (
            <EmptyState title="No activities yet" description="Create your first activity to start building NAAC evidence." />
          ) : (
            <ul className="divide-y divide-slate-100 -my-2">
              {recentActivities.map((a) => (
                <li key={a.id} className="py-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <Link to={`/faculty/activities/${a.id}`} className="text-sm font-medium text-slate-700 hover:text-brand-cyan">{a.title}</Link>
                      <p className="text-[11px] text-brand-muted">{a.activityCode} · {a.criterion ? `Criterion ${a.criterion.criterionNumber}` : 'No NAAC mapping'}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                  <ApprovalPipeline stage={a.stage} status={a.status} returnedFromStage={a.returnedFromStage} compact />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="My NAAC Responsibilities" subtitle="Metrics assigned to you by the administrator"
          action={<Link to="/faculty/responsibilities" className="text-xs font-semibold text-brand-cyan hover:underline">Open</Link>}>
          {assignments.upcoming.length === 0 ? (
            <EmptyState icon={Target} title="Nothing assigned" description="Assigned metrics will appear here with their deadlines." />
          ) : (
            <ul className="space-y-3">
              {assignments.upcoming.map((a) => (
                <li key={a.id} className="border border-brand-border rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-700">{a.metric ? `Metric ${a.metric.metricNumber}` : `Criterion ${a.criterion?.criterionNumber}`}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{a.activityTitle || a.metric?.name}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className={`text-[11px] font-medium ${a.calculatedStatus === 'Overdue' ? 'text-rose-600' : 'text-slate-500'}`}>
                      {a.calculatedStatus === 'Overdue' ? 'Overdue · ' : 'Due '}{formatDate(a.submissionDeadline)}
                    </span>
                    <Link to={`/faculty/activities/new?assignment=${a.id}`} className="text-[11px] font-semibold text-brand-cyan hover:underline">Upload data</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
};

export default FacultyDashboard;
