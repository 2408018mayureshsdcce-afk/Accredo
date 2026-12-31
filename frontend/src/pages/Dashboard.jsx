import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  ShieldCheck,
  Layers,
  UserCheck,
  Calendar,
  Clock,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  FileText,
  Activity,
  Plus
} from 'lucide-react';
import api from '../services/api';
import Badge from '../components/common/Badge';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/overview');
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
      setError('Failed to fetch institutional dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96" role="status" aria-live="polite">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-[3px] border-brand-cyan border-t-transparent rounded-full animate-spin" aria-hidden="true" />
          <p className="text-xs font-medium text-brand-muted">Aggregating institutional indicators…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={fetchDashboard}
          className="px-3 py-1.5 text-xs font-semibold bg-white border border-rose-300 text-rose-700 rounded-lg hover:bg-rose-100 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const {
    summary = {},
    recentlyAddedUsers = [],
    recentActivities = [],
    currentAcademicYearStatus = {},
    upcomingDeadlines = [],
    naacFrameworkProgress = {}
  } = data || {};

  const summaryCards = [
    {
      title: 'Total Users',
      value: summary.totalUsers ?? 0,
      icon: Users,
      link: '/users',
      subtext: 'Faculty & Administrative Staff'
    },
    {
      title: 'Total Departments',
      value: summary.totalDepartments ?? 0,
      icon: Building2,
      link: '/users',
      subtext: 'Academic & Sciences Branches'
    },
    {
      title: 'Total Roles',
      value: summary.totalRoles ?? 0,
      icon: ShieldCheck,
      link: '/roles',
      subtext: 'Predefined & Custom RBAC'
    },
    {
      title: 'NAAC Criteria Configured',
      value: `${summary.naacCriteriaConfigured ?? 0} / 10`,
      icon: Layers,
      link: '/naac-framework',
      subtext: `${naacFrameworkProgress.totalKeyIndicators || 0} Key Indicators Defined`
    },
    {
      title: 'Assigned Faculty',
      value: summary.assignedFaculty ?? 0,
      icon: UserCheck,
      link: '/assign-responsibilities',
      subtext: 'Active Working on Metrics'
    },
    {
      title: 'Current Academic Year',
      value: summary.currentAcademicYear?.yearName || 'None Active',
      icon: Calendar,
      link: '/academic-year',
      subtext: summary.currentAcademicYear?.isActive ? 'Active Accreditation Cycle' : 'Setup Required'
    }
  ];

  const yearStats = currentAcademicYearStatus.stats || {};

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white p-4 rounded-xl border border-brand-border shadow-sm hover:shadow transition-shadow flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-brand-muted uppercase tracking-wider truncate">
                  {card.title}
                </span>
                <div className="w-8 h-8 rounded-lg bg-cyan-50 text-brand-cyan flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-xl font-semibold text-slate-700 tracking-tight">
                  {card.value}
                </p>
                <p className="text-[10px] text-brand-muted mt-0.5 truncate">
                  {card.subtext}
                </p>
              </div>
              <Link
                to={card.link}
                className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-brand-cyan hover:text-brand-cyanHover group"
              >
                <span>Manage</span>
                <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
            </div>
          );
        })}
      </div>

      {/* Row 2: NAAC Progress & Current Academic Year Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* NAAC Framework Configuration Progress */}
        <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-brand-border">
            <div>
              <h2 className="text-sm font-semibold text-slate-700">
                NAAC Framework Configuration Progress
              </h2>
              <p className="text-xs text-brand-muted">
                Status of Criteria 1–10, Key Indicators, and Weightage allocation
              </p>
            </div>
            <Link
              to="/naac-framework"
              className="text-xs font-semibold text-brand-cyan hover:underline flex items-center space-x-1"
            >
              <span>Setup Framework</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-700">Criteria Configured</span>
                <span className="text-brand-cyan">
                  {naacFrameworkProgress.criteriaCount || 0} of {naacFrameworkProgress.maxCriteria || 10} Criteria ({naacFrameworkProgress.percentageConfigured || 0}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-cyan rounded-full transition-all duration-500"
                  style={{ width: `${naacFrameworkProgress.percentageConfigured || 0}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-center">
                <span className="block text-lg font-semibold text-slate-700">
                  {naacFrameworkProgress.totalKeyIndicators || 0}
                </span>
                <span className="text-[10px] text-brand-muted uppercase font-medium">
                  Key Indicators
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-center">
                <span className="block text-lg font-semibold text-slate-700">
                  {naacFrameworkProgress.totalMetrics || 0}
                </span>
                <span className="text-[10px] text-brand-muted uppercase font-medium">
                  Metrics / Parameters
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-center">
                <span className="block text-lg font-bold text-brand-cyan">
                  {naacFrameworkProgress.totalWeightageConfigured || 0}
                </span>
                <span className="text-[10px] text-brand-muted uppercase font-medium">
                  Total Weightage
                </span>
              </div>
            </div>

            {/* Quick Criteria breakdown list */}
            <div className="pt-2">
              <span className="text-xs font-semibold text-slate-700 block mb-2">
                Configured Criteria Breakdown
              </span>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {(naacFrameworkProgress.criteriaList || []).map((c) => (
                  <div
                    key={c.criterionNumber}
                    className="flex items-center justify-between p-2 rounded bg-slate-50/70 hover:bg-slate-100 text-xs transition-colors"
                  >
                    <span className="text-slate-800 truncate font-medium">
                      Criterion {c.criterionNumber}: {c.title}
                    </span>
                    <span className="text-brand-muted text-[11px] font-semibold whitespace-nowrap ml-2">
                      Weightage: {c.weightage}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Current Academic Year Status */}
        <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-brand-border">
              <div>
                <h2 className="text-sm font-semibold text-slate-700">
                  Current Academic Year Status
                </h2>
                <p className="text-xs text-brand-muted">
                  Active institutional accreditation cycle and faculty submission performance
                </p>
              </div>
              <Badge variant="Active">
                {summary.currentAcademicYear?.yearName || 'No Active Cycle'}
              </Badge>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-700">Responsibility Completion Rate</span>
                  <span className="text-emerald-600 font-bold">
                    {yearStats.completionRate || 0}% Completed
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${yearStats.completionRate || 0}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2">
                <div className="p-3 bg-cyan-50/60 rounded-lg text-center">
                  <span className="block text-base font-bold text-cyan-800">
                    {yearStats.assigned || 0}
                  </span>
                  <span className="text-[10px] text-cyan-700 font-semibold uppercase">
                    Assigned
                  </span>
                </div>
                <div className="p-3 bg-amber-50/60 rounded-lg text-center">
                  <span className="block text-base font-bold text-amber-800">
                    {yearStats.inProgress || 0}
                  </span>
                  <span className="text-[10px] text-amber-700 font-semibold uppercase">
                    In Progress
                  </span>
                </div>
                <div className="p-3 bg-emerald-50/60 rounded-lg text-center">
                  <span className="block text-base font-bold text-emerald-800">
                    {yearStats.completed || 0}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold uppercase">
                    Completed
                  </span>
                </div>
                <div className="p-3 bg-rose-50/60 rounded-lg text-center">
                  <span className="block text-base font-bold text-rose-800">
                    {yearStats.overdue || 0}
                  </span>
                  <span className="text-[10px] text-rose-700 font-semibold uppercase">
                    Overdue
                  </span>
                </div>
              </div>

              {/* Cycle date info */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs flex items-center justify-between text-slate-700">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-brand-cyan" />
                  <span>
                    Cycle Term: {summary.currentAcademicYear?.startDate || '—'} to{' '}
                    {summary.currentAcademicYear?.endDate || '—'}
                  </span>
                </div>
                <Link
                  to="/academic-year"
                  className="font-semibold text-brand-cyan hover:underline text-[11px]"
                >
                  Configure Milestones
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-brand-border flex justify-end">
            <Link
              to="/assign-responsibilities"
              className="px-3 py-1.5 bg-brand-cyan hover:bg-brand-cyanHover text-white rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assign New Responsibility</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Row 3: Recently Added Users & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Added Users */}
        <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-brand-border">
            <div>
              <h2 className="text-sm font-semibold text-slate-700">
                Recently Added Users
              </h2>
              <p className="text-xs text-brand-muted">
                Latest institutional faculty and staff accounts created
              </p>
            </div>
            <Link
              to="/users"
              className="text-xs font-semibold text-brand-cyan hover:underline flex items-center space-x-1"
            >
              <span>View All Users</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] text-brand-muted font-bold uppercase tracking-wider">
                  <th className="pb-2">User</th>
                  <th className="pb-2">Department</th>
                  <th className="pb-2">Role</th>
                  <th className="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentlyAddedUsers.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-4 text-center text-slate-400">
                      No recently added users
                    </td>
                  </tr>
                ) : (
                  recentlyAddedUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5">
                        <p className="font-medium text-slate-700">{u.fullName}</p>
                        <p className="text-[10px] text-brand-muted">{u.email}</p>
                      </td>
                      <td className="py-2.5 text-slate-600 font-medium">
                        {u.department?.name || '—'}
                      </td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {u.role?.name || 'Unassigned'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <Badge variant={u.isActive ? 'Active' : 'Inactive'}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-brand-border">
            <div>
              <h2 className="text-sm font-semibold text-slate-700">
                Upcoming Institutional Deadlines
              </h2>
              <p className="text-xs text-brand-muted">
                Critical accreditation submission dates and audit milestones
              </p>
            </div>
            <Link
              to="/academic-year"
              className="text-xs font-semibold text-brand-cyan hover:underline flex items-center space-x-1"
            >
              <span>Manage Milestones</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-center py-6 text-slate-400">
                No upcoming deadlines registered for active cycle.
              </p>
            ) : (
              upcomingDeadlines.map((d) => (
                <div
                  key={d.id}
                  className="flex items-start justify-between p-3 rounded-lg bg-slate-50/80 hover:bg-slate-100 border border-slate-100 text-xs transition-colors"
                >
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-100/70 text-brand-cyan flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-700">{d.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{d.description || 'Milestone submission'}</p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <span className="block font-bold text-slate-800 text-xs">
                      {d.dueDate}
                    </span>
                    <Badge variant={d.status === 'Completed' ? 'Completed' : 'warning'} className="mt-1">
                      {d.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Recent Administrative Activities Audit Trail */}
      <div className="bg-white p-6 rounded-xl border border-brand-border shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-brand-border">
          <div>
            <h2 className="text-sm font-semibold text-slate-700">
              Recent Administrative Activities
            </h2>
            <p className="text-xs text-brand-muted">
              Live audit trail of system configurations, user updates, and assignment delegations
            </p>
          </div>
          <div className="flex items-center space-x-1.5 text-xs text-brand-cyan font-semibold">
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>Audit Trail Active</span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[10px] text-brand-muted font-bold uppercase tracking-wider">
                <th className="pb-2">Action / Module</th>
                <th className="pb-2">Administrator</th>
                <th className="pb-2">Details</th>
                <th className="pb-2 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentActivities.length === 0 ? (
                <tr>
                  <td colSpan="4" className="py-4 text-center text-slate-400">
                    No activity logs recorded
                  </td>
                </tr>
              ) : (
                recentActivities.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="py-2.5">
                      <span className="font-medium text-slate-700">{log.action}</span>
                      <span className="block text-[10px] text-brand-muted">{log.module || 'System'}</span>
                    </td>
                    <td className="py-2.5 font-medium text-slate-700">
                      {log.user ? log.user.fullName : 'System Core'}
                    </td>
                    <td className="py-2.5 text-slate-600 max-w-md truncate" title={log.details}>
                      {log.details}
                    </td>
                    <td className="py-2.5 text-right text-brand-muted whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
