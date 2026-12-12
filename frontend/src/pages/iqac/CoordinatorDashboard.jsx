import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, FileSpreadsheet, Archive, Gauge, Hourglass, Inbox, CheckCircle2 } from 'lucide-react';
import { iqacDataService } from '../../services/iqacDataService';
import { apiError } from '../../services/activityApi';
import StatCard from '../../components/activity/StatCard';
import { SectionCard } from '../../components/activity/ActivityView';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';

const CoordinatorDashboard = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    iqacDataService.getDashboard().then((r) => setData(r)).catch((e) => setError(apiError(e, 'Could not load the dashboard.')));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const { kpis, criterionProgress, queue, metricReportsAwaiting } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Activities to Review" value={kpis.awaitingMyReview} subtext="Verified by the Sub-Incharge" icon={ClipboardCheck} tone="amber" to="/iqac/activities" emphasise={kpis.awaitingMyReview > 0} />
        <StatCard title="Metric Reports to Evaluate" value={kpis.pendingMetricReports} subtext={`${kpis.returnedMetricReports} returned for revision`} icon={FileSpreadsheet} tone="violet" to="/iqac/metrics" />
        <StatCard title="Repository Entries" value={kpis.totalRepositoryEntries} subtext={`${kpis.repositoryActivities} activities · ${kpis.repositoryMetricReports} metric reports`} icon={Archive} tone="cyan" to="/iqac/repository" />
        <StatCard title="Evidence Coverage" value={`${kpis.coveredMetrics} / ${kpis.totalMetrics}`} subtext={`${kpis.overallReadiness}% of NAAC metrics have approved evidence`} icon={Gauge} tone="emerald" to="/iqac/reports" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="With IQAC Sub-Incharge" value={kpis.atSubIncharge} subtext="Activities being verified" icon={Hourglass} tone="slate" />
        <StatCard title="With the Principal" value={kpis.atPrincipal} subtext="Approved by IQAC, awaiting final approval" icon={Inbox} tone="slate" />
        <StatCard title="Published" value={kpis.publishedActivities} subtext="Final approval complete" icon={CheckCircle2} tone="emerald" />
        <StatCard title="KMI Data in Verification" value={kpis.pendingKmis} subtext="Handled by the Sub-Incharge" icon={Inbox} tone="slate" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 space-y-5">
          <SectionCard title="Activities Awaiting Your Approval" subtitle="Oldest first"
            action={<Link to="/iqac/activities" className="text-xs font-semibold text-brand-cyan hover:underline">View all</Link>}>
            {queue.length === 0 ? (
              <EmptyState icon={ClipboardCheck} title="You're all caught up" description="No activities are waiting for the IQAC Coordinator." />
            ) : (
              <ul className="divide-y divide-slate-100 -my-2">
                {queue.map((a) => (
                  <li key={a.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/iqac/activities/${a.id}`} className="text-sm font-medium text-slate-700 hover:text-brand-cyan line-clamp-1">{a.title}</Link>
                      <p className="text-[11px] text-brand-muted">{a.activityCode} · {a.department?.name} · {a.faculty?.fullName}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[11px] text-brand-muted">{a.metric ? `Metric ${a.metric.metricNumber}` : 'Not mapped yet'}</p>
                      <p className={`text-[11px] ${a.daysWaiting >= 5 ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>{a.daysWaiting === 0 ? 'Today' : `${a.daysWaiting}d waiting`}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Metric Reports Awaiting Evaluation"
            action={<Link to="/iqac/metrics" className="text-xs font-semibold text-brand-cyan hover:underline">View all</Link>}>
            {metricReportsAwaiting.length === 0 ? (
              <EmptyState icon={FileSpreadsheet} title="Nothing to evaluate" description="Compiled reports appear here once the Sub-Incharge submits them." />
            ) : (
              <ul className="divide-y divide-slate-100 -my-2">
                {metricReportsAwaiting.map((r) => (
                  <li key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/iqac/metrics?reportId=${r.id}`} className="text-sm font-medium text-slate-700 hover:text-brand-cyan line-clamp-1">{r.title}</Link>
                      <p className="text-[11px] text-brand-muted">Metric {r.metric?.metricNumber} · v{r.version} · by {r.subIncharge?.fullName}</p>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 flex-shrink-0">{r.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <SectionCard title="NAAC Evidence Coverage" subtitle="Metrics with at least one approved record">
          <ul className="space-y-3">
            {criterionProgress.map((c) => (
              <li key={c.criterionId}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-700 truncate pr-2">C{c.criterionNumber} · {c.title}</span>
                  <span className="text-brand-muted flex-shrink-0">{c.coveredMetrics}/{c.totalMetrics}</span>
                </div>
                <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden" role="progressbar" aria-valuenow={c.readinessPct} aria-valuemin={0} aria-valuemax={100} aria-label={`Criterion ${c.criterionNumber} coverage`}>
                  <div className="h-full bg-brand-cyan rounded-full" style={{ width: `${c.readinessPct}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
};

export default CoordinatorDashboard;
