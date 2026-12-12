import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, ClipboardCheck } from 'lucide-react';
import api from '../../services/api';
import { useList, useDebounced } from '../../services/useList';
import ActivityTable from '../../components/activity/ActivityTable';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';

const ReviewQueue = () => {
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [faculty, setFaculty] = useState([]);
  const [page, setPage] = useState(1);
  const [flash, setFlash] = useState(location.state?.flash || '');
  const q = useDebounced(search);
  useEffect(() => { api.get('/hod/faculty').then((r) => setFaculty(r.data.faculty)).catch(() => {}); }, []);
  const { rows, loading, error, totalCount, totalPages } = useList('/hod/queue', { search: q || undefined, facultyId: facultyId || undefined, page, limit: 10 });

  return (
    <div className="space-y-4">
      {flash && <Alert tone="success" onClose={() => setFlash('')}>{flash}</Alert>}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm">
        <div className="p-4 flex flex-wrap items-center gap-3 border-b border-brand-border">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by title, code or type…" aria-label="Search review queue"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan" />
          </div>
          <select value={facultyId} onChange={(e) => { setFacultyId(e.target.value); setPage(1); }} aria-label="Filter by faculty" className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20">
            <option value="">All faculty</option>{faculty.map((f) => <option key={f.id} value={f.id}>{f.fullName}</option>)}
          </select>
        </div>
        {error && <div className="p-4"><Alert>{error}</Alert></div>}
        {loading ? <Spinner /> : rows.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title={q || facultyId ? 'No matching submissions' : "You're all caught up"} description={q || facultyId ? 'Try clearing the filters.' : 'Nothing is waiting for your approval right now.'} />
        ) : (
          <ActivityTable rows={rows} showFaculty showWaiting showReturnNote getLink={(a) => `/hod/reviews/${a.id}`}
            actions={(a) => <Link to={`/hod/reviews/${a.id}`} className="inline-flex px-3 py-1.5 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg">Review</Link>} />
        )}
        <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
      </div>
    </div>
  );
};

export default ReviewQueue;
