import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ListChecks, Eye } from 'lucide-react';
import api from '../../services/api';
import { useList, useDebounced } from '../../services/useList';
import ActivityTable from '../../components/activity/ActivityTable';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';

const STATUSES = ['Pending HOD Approval', 'Returned', 'Pending IQAC Sub-Incharge', 'Pending IQAC Coordinator', 'Pending Principal Approval', 'Approved'];
const GROUP_LABEL = { past_hod: 'Cleared HOD stage', approved: 'Approved', in_iqac: 'In IQAC / Principal review', pending_hod: 'Pending HOD' };

const DepartmentActivities = () => {
  const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [faculty, setFaculty] = useState([]);
  const q = useDebounced(search);
  const status = sp.get('status') || '', group = sp.get('group') || '', facultyId = sp.get('facultyId') || '';
  useEffect(() => { api.get('/hod/faculty').then((r) => setFaculty(r.data.faculty)).catch(() => {}); }, []);
  const { rows, loading, error, totalCount, totalPages } = useList('/hod/activities', { search: q || undefined, status: status || undefined, group: group || undefined, facultyId: facultyId || undefined, page, limit: 10 });
  const setFilter = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k === 'status') n.delete('group'); setSp(n); setPage(1); };

  return (
    <div className="bg-white rounded-xl border border-brand-border shadow-sm">
      <div className="p-4 flex flex-wrap items-center gap-3 border-b border-brand-border">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by title, code or type…" aria-label="Search department activities"
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan" />
        </div>
        <select value={facultyId} onChange={(e) => setFilter('facultyId', e.target.value)} aria-label="Filter by faculty" className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20">
          <option value="">All faculty</option>{faculty.map((f) => <option key={f.id} value={f.id}>{f.fullName}</option>)}
        </select>
        <select value={status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status" className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20">
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        {group && <button onClick={() => setFilter('group', '')} className="text-[11px] font-semibold text-brand-cyan bg-cyan-50 border border-cyan-100 rounded-full px-3 py-1.5">{GROUP_LABEL[group] || group} ✕</button>}
      </div>
      {error && <div className="p-4"><Alert>{error}</Alert></div>}
      {loading ? <Spinner /> : rows.length === 0 ? (
        <EmptyState icon={ListChecks} title="No activities found" description="No submitted activity matches these filters." />
      ) : (
        <ActivityTable rows={rows} showFaculty showWaiting={false} getLink={(a) => a.stage === 'hod' ? `/hod/reviews/${a.id}` : `/hod/activities/${a.id}`}
          actions={(a) => <Link to={a.stage === 'hod' ? `/hod/reviews/${a.id}` : `/hod/activities/${a.id}`} title={a.stage === 'hod' ? 'Review' : 'View'} className="p-1.5 inline-flex rounded-md text-slate-400 hover:text-brand-cyan hover:bg-cyan-50"><Eye className="w-4 h-4" /></Link>} />
      )}
      <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
    </div>
  );
};

export default DepartmentActivities;
