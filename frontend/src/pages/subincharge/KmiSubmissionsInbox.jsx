import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Inbox,
  Search,
  Filter,
  CheckSquare,
  Eye,
  Building2,
  User as UserIcon,
  FileText,
  Clock,
  ArrowUpRight
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/iqac/Pagination';

const KmiSubmissionsInbox = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [submissions, setSubmissions] = useState([]);
  const [hierarchy, setHierarchy] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [criterionFilter, setCriterionFilter] = useState('');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchHierarchyAndDepts = async () => {
    try {
      const [hierRes, deptRes] = await Promise.all([
        subInchargeDataService.getNaacHierarchy(),
        subInchargeDataService.getDepartments()
      ]);
      if (hierRes.success) setHierarchy(hierRes.hierarchy || []);
      if (deptRes.success) setDepartments(deptRes.departments || []);
    } catch (err) {
      console.error('Failed to load filter metadata:', err);
    }
  };

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const res = await subInchargeDataService.getKmiSubmissions({
        status: statusFilter,
        departmentId: departmentFilter,
        criterionId: criterionFilter,
        search,
        page: currentPage,
        limit: 10
      });
      if (res.success) {
        setSubmissions(res.submissions || []);
        setTotalPages(res.totalPages || 1);
        setTotalCount(res.total || 0);
      }
    } catch (err) {
      console.error('Failed to fetch KMI submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHierarchyAndDepts();
  }, []);

  useEffect(() => {
    const paramStatus = searchParams.get('status') || '';
    if (paramStatus !== statusFilter) {
      setStatusFilter(paramStatus);
      setCurrentPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchSubmissions();
  }, [statusFilter, departmentFilter, criterionFilter, search, currentPage]);

  const statusTabs = [
    { label: 'All Submissions', value: '' },
    { label: 'KMI Received', value: 'KMI Received' },
    { label: 'Verifying', value: 'Verifying' },
    { label: 'Verified', value: 'Verified' },
    { label: 'Needs Correction', value: 'Needs Correction' },
    { label: 'Compiled', value: 'Compiled' }
  ];

  return (
    <div className="space-y-6">
      {/* Header & Status Tabs */}
      <div className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center space-x-2">
              <Inbox className="w-5 h-5 text-brand-cyan" />
              <span>Consolidated KMI Submissions Inbox</span>
            </h2>
            <p className="text-xs text-brand-muted">
              Step 6: Raw qualitative and quantitative metric data forwarded by Faculty KMI In-Charges
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
            Total Submissions: <strong className="text-brand-cyan font-bold">{totalCount}</strong>
          </span>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setCurrentPage(1);
                if (tab.value) {
                  setSearchParams({ status: tab.value });
                } else {
                  setSearchParams({});
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === tab.value
                  ? 'bg-brand-cyan text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by metric or title..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
            />
          </div>

          {/* Department Filter */}
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs rounded-xl border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>

          {/* Criterion Filter */}
          <select
            value={criterionFilter}
            onChange={(e) => {
              setCriterionFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs rounded-xl border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
          >
            <option value="">All NAAC Criteria (1–10)</option>
            {hierarchy.map((c) => (
              <option key={c.id} value={c.id}>
                Criterion {c.criterionNumber}: {c.title}
              </option>
            ))}
          </select>

          {/* Reset Filters */}
          {(statusFilter || departmentFilter || criterionFilter || search) && (
            <button
              onClick={() => {
                setStatusFilter('');
                setDepartmentFilter('');
                setCriterionFilter('');
                setSearch('');
                setCurrentPage(1);
              }}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 py-2 text-center hover:underline"
            >
              Clear All Filters
            </button>
          )}
        </div>
      </div>

      {/* Submissions Table List */}
      <div className="bg-white rounded-2xl border border-brand-border shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-brand-muted">Loading KMI submissions from departmental repositories...</p>
          </div>
        ) : submissions.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No KMI Submissions Found"
            description="No submissions match the current status filter or search parameters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-brand-border font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-5 py-3.5">Sub-Metric</th>
                  <th className="px-4 py-3.5">Submission & Department</th>
                  <th className="px-4 py-3.5">Faculty In-Charge</th>
                  <th className="px-3 py-3.5 text-center">Value / Proofs</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => {
                  const filesCount = Array.isArray(sub.evidenceFiles) ? sub.evidenceFiles.length : 0;
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-800 block text-xs">
                          {sub.subMetricNumber}
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {sub.metric?.metricType ? (sub.metric.metricType.includes('Qual') ? 'QlM' : 'QnM') : 'Metric'}
                        </span>
                      </td>

                      <td className="px-4 py-4 max-w-md">
                        <p className="font-bold text-slate-800 line-clamp-1 text-xs" title={sub.submissionTitle}>
                          {sub.submissionTitle}
                        </p>
                        <p className="text-[11px] text-brand-muted mt-0.5 flex items-center space-x-1">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          <span>{sub.department?.name || 'Department'}</span>
                        </p>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-700 block">
                          {sub.facultyIncharge?.fullName || 'Faculty In-Charge'}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {sub.facultyIncharge?.email}
                        </span>
                      </td>

                      <td className="px-3 py-4 text-center whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-800 block">
                          {sub.quantitativeValue !== null && sub.quantitativeValue !== undefined
                            ? Number(sub.quantitativeValue).toLocaleString()
                            : '—'}
                        </span>
                        <span className="text-[10px] text-brand-cyan font-medium block mt-0.5">
                          {filesCount} Evidence {filesCount === 1 ? 'Doc' : 'Docs'}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-center whitespace-nowrap">
                        <Badge variant={sub.status}>{sub.status}</Badge>
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap space-x-2">
                        <Link
                          to={`/subincharge/kmis/${sub.id}`}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-brand-cyan hover:border-brand-cyan/40 bg-white font-semibold transition-all"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detail</span>
                        </Link>
                        <Link
                          to={`/subincharge/verify-compile?metricId=${sub.metric?.parentMetricId || sub.metricId}`}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-brand-cyan text-white hover:bg-brand-cyanHover font-semibold shadow-sm transition-all"
                          title="Verify and Compile"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default KmiSubmissionsInbox;
