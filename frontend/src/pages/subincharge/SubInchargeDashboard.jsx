import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Inbox,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  RotateCcw,
  Send,
  Layers,
  ArrowUpRight,
  TrendingUp,
  FileCheck2,
  Calendar,
  AlertTriangle,
  Building2,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';

const SubInchargeDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await subInchargeDataService.getDashboard();
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error('Failed to load sub incharge dashboard:', err);
      setError('Failed to fetch Sub-Incharge dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-brand-muted font-medium">Aggregating KMI submissions and verification dossiers...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm font-medium">
        {error}
      </div>
    );
  }

  const {
    kpis = {},
    criterionProgress = [],
    recentReturned = []
  } = data || {};

  const kpiCards = [
    {
      title: 'Activities to Verify',
      value: kpis.pendingActivities || 0,
      subtext: 'Forwarded by HODs for IQAC review',
      icon: FileSpreadsheet,
      link: '/subincharge/activities',
      color: 'text-sky-700',
      bg: 'bg-sky-50'
    },
    {
      title: 'KMI Received',
      value: kpis.receivedKmis || 0,
      subtext: 'Fresh Faculty Submissions',
      icon: Inbox,
      link: '/subincharge/kmis?status=KMI Received',
      color: 'text-brand-cyan',
      bg: 'bg-cyan-50'
    },
    {
      title: 'In Verification',
      value: kpis.verifyingKmis || 0,
      subtext: 'Audits Currently in Progress',
      icon: Clock,
      link: '/subincharge/kmis?status=Verifying',
      color: 'text-amber-600',
      bg: 'bg-amber-50'
    },
    {
      title: 'Verified Sub-metrics',
      value: kpis.verifiedKmis || 0,
      subtext: 'Ready for Report Bundling',
      icon: CheckCircle2,
      link: '/subincharge/verify-compile',
      color: 'text-emerald-600',
      bg: 'bg-emerald-50'
    },
    {
      title: 'Needs Correction',
      value: kpis.needsCorrectionKmis || 0,
      subtext: 'Returned to Faculty for Revision',
      icon: AlertCircle,
      link: '/subincharge/kmis?status=Needs Correction',
      color: 'text-rose-600',
      bg: 'bg-rose-50'
    },
    {
      title: 'Metric Reports',
      value: kpis.totalMetricReports || 0,
      subtext: `${kpis.compiledKmis || 0} Sub-metrics Compiled`,
      icon: FileSpreadsheet,
      link: '/subincharge/report-builder',
      color: 'text-indigo-600',
      bg: 'bg-indigo-50'
    },
    {
      title: 'Submitted to Coordinator',
      value: (kpis.submittedReports || 0) + (kpis.finalizedReports || 0),
      subtext: `${kpis.finalizedReports || 0} Finalized & Archived`,
      icon: Send,
      link: '/subincharge/my-reports',
      color: 'text-cyan-700',
      bg: 'bg-cyan-50'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Institutional Header Banner */}
      <div className="bg-brand-navy rounded-xl p-6 text-white shadow-academic-md border border-slate-800/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/10 text-amber-200 text-[11px] font-semibold border border-white/15 uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ACCREDO NAAC Quality Assurance System</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-white">
              IQAC Sub-Incharge Portal
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Workflow Steps 6–9: Review consolidated KMI data submitted by faculty in-charges, verify evidentiary authenticity, compile comprehensive metric reports, and transmit to the IQAC Coordinator.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/subincharge/verify-compile"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shadow-sm transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Verify Sub-Metrics</span>
            </Link>
            <Link
              to="/subincharge/report-builder"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Prepare Metric Report</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Returned Reports Urgent Alert Banner (Step 12A) */}
      {recentReturned.length > 0 && (
        <div role="alert" className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-100 flex items-center justify-center flex-shrink-0 text-rose-700 mt-0.5">
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-rose-900">
                Action Required: {recentReturned.length} Metric Report(s) Returned by IQAC Coordinator
              </h3>
              <p className="text-xs text-rose-700 mt-0.5">
                {recentReturned[0]?.coordinatorSuggestions
                  ? `Latest IQAC feedback (Metric ${recentReturned[0]?.metric?.metricNumber || ''}): "${recentReturned[0].coordinatorSuggestions}"`
                  : 'The IQAC Coordinator returned reports with directives for improvement. Review the mistake description, forward to Faculty if needed, and resubmit.'}
              </p>
            </div>
          </div>
          <Link
            to="/subincharge/returned-reports"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm whitespace-nowrap self-start sm:self-auto"
          >
            <span>Review & Resubmit</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* 6 KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-4">
        {kpiCards.map((kpi, index) => {
          const Icon = kpi.icon;
          return (
            <div
              key={index}
              className="bg-white p-4 rounded-xl border border-brand-border shadow-sm hover:shadow transition-shadow flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-brand-muted uppercase tracking-wider leading-tight min-h-[28px] flex items-center">
                  {kpi.title}
                </span>
                <div className={`w-8 h-8 rounded-lg ${kpi.bg} ${kpi.color} flex items-center justify-center flex-shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <span className="text-2xl font-black text-brand-dark block tracking-tight">
                  {kpi.value}
                </span>
                <span className="text-[11px] text-brand-muted block mt-0.5">
                  {kpi.subtext}
                </span>
              </div>
              <Link
                to={kpi.link}
                className="mt-3 pt-2 border-t border-brand-border flex items-center justify-between text-[11px] font-semibold text-brand-cyan hover:underline"
              >
                <span>Manage</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          );
        })}
      </div>

      {/* Main Content Grid: NAAC Progress & Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (8 cols): Criteria 1-10 Progress Tracker */}
        <div className="lg:col-span-8 bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-brand-border">
            <div>
              <h2 className="text-sm font-bold text-brand-dark flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-cyan" />
                <span>NAAC Criteria 1–10 Verification & Compilation Progress</span>
              </h2>
              <p className="text-xs text-brand-muted mt-0.5">
                Current status of faculty KMI contributions verified under each primary NAAC Criterion
              </p>
            </div>
            <Link
              to="/subincharge/verify-compile"
              className="text-xs font-semibold text-brand-cyan hover:underline flex items-center gap-1"
            >
              <span>View Tree</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3.5">
            {criterionProgress.map((crit) => {
              const pct = crit.totalKmis > 0
                ? Math.round((crit.verifiedKmis / crit.totalKmis) * 100)
                : 0;

              return (
                <div key={crit.criterionId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-brand-dark">
                      Criterion {crit.criterionNumber}: <span className="font-normal text-brand-muted">{crit.title}</span>
                    </span>
                    <span className="font-bold text-brand-dark">
                      {crit.verifiedKmis} / {crit.totalKmis} Verified ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        pct === 100
                          ? 'bg-emerald-500'
                          : pct > 50
                          ? 'bg-brand-cyan'
                          : pct > 0
                          ? 'bg-amber-500'
                          : 'bg-gray-200'
                      }`}
                      style={{ width: `${Math.max(pct, crit.totalKmis > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right (4 cols): Milestones & Upcoming Deadlines */}
        <div className="lg:col-span-4 space-y-6">
          {/* Quick Shortcuts */}
          <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-muted">
              Sub Incharge Actions
            </h3>
            <div className="space-y-2">
              <Link
                to="/subincharge/kmis"
                className="flex items-center justify-between p-3 rounded-lg border border-brand-border hover:bg-cyan-50/50 hover:border-cyan-200 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-cyan-50 text-brand-cyan flex items-center justify-center font-bold text-xs">
                    <Inbox className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-brand-dark block group-hover:text-brand-cyan">
                      KMI Submissions Inbox
                    </span>
                    <span className="text-[10px] text-brand-muted">
                      Audit all faculty uploads
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-brand-muted group-hover:text-brand-cyan" />
              </Link>

              <Link
                to="/subincharge/verify-compile"
                className="flex items-center justify-between p-3 rounded-lg border border-brand-border hover:bg-emerald-50/50 hover:border-emerald-200 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-brand-dark block group-hover:text-emerald-700">
                      Verify & Compile Tree
                    </span>
                    <span className="text-[10px] text-brand-muted">
                      Audit sub-metrics (e.g. 3.2.1)
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-brand-muted group-hover:text-emerald-700" />
              </Link>

              <Link
                to="/subincharge/report-builder"
                className="flex items-center justify-between p-3 rounded-lg border border-brand-border hover:bg-indigo-50/50 hover:border-indigo-200 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-brand-dark block group-hover:text-indigo-700">
                      Metric Report Builder
                    </span>
                    <span className="text-[10px] text-brand-muted">
                      Transmit dossiers to Coordinator
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-brand-muted group-hover:text-indigo-700" />
              </Link>

              <Link
                to="/subincharge/export"
                className="flex items-center justify-between p-3 rounded-lg border border-brand-border hover:bg-gray-50 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-gray-100 text-gray-700 flex items-center justify-center font-bold text-xs">
                    <FileCheck2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-brand-dark block">
                      Export Metric Summaries
                    </span>
                    <span className="text-[10px] text-brand-muted">
                      PDF dossier & CSV reports
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-brand-muted" />
              </Link>
            </div>
          </div>

          {/* Upcoming Milestones */}
          <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-muted flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-cyan" />
              <span>Upcoming NAAC Quality Deadlines</span>
            </h3>

            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3 p-2.5 bg-gray-50 rounded-lg">
                <div className="text-center px-2 py-1 bg-white border border-brand-border rounded font-bold text-[11px] text-brand-dark">
                  <span className="block text-[9px] text-rose-600 uppercase">DEC</span>
                  15
                </div>
                <div className="text-xs">
                  <span className="font-bold text-brand-dark block">Criterion 3 Metric Dossiers Due</span>
                  <span className="text-brand-muted text-[11px]">Submission deadline for Research & Extension</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 bg-gray-50 rounded-lg">
                <div className="text-center px-2 py-1 bg-white border border-brand-border rounded font-bold text-[11px] text-brand-dark">
                  <span className="block text-[9px] text-brand-cyan uppercase">JAN</span>
                  10
                </div>
                <div className="text-xs">
                  <span className="font-bold text-brand-dark block">AQAR Compilation Phase</span>
                  <span className="text-brand-muted text-[11px]">Finalization of all annual quality reports</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubInchargeDashboard;
