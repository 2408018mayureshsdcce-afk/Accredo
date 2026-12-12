import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useList, useDebounced } from '../../services/useList';
import ActivityTable from '../../components/activity/ActivityTable';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';

const TABS = [
  { key: 'queue', label: 'Awaiting my review' },
  { key: 'reviewed', label: 'My decisions' },
  { key: 'all', label: 'All IQAC activities' }
];

/** Activity queue shared by the IQAC Sub-Incharge and the IQAC Coordinator (each sees their own stage). */
const ActivityQueue = () => {
  const { user } = useAuth();
  const location = useLocation();
  const base = user?.role?.name === 'IQAC Coordinator' ? '/iqac' : '/subincharge';
  const [scope, setScope] = useState('queue');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [flash, setFlash] = useState(location.state?.flash || '');
  const q = useDebounced(search);
  const { rows, loading, error, totalCount, totalPages } = useList('/iqac/activities', { scope, search: q || undefined, page, limit: 10 });

  return (
    <div className="space-y-4">
      {flash && <Alert tone="success" onClose={() => setFlash('')}>{flash}</Alert>}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm">
        <div className="px-4 pt-3 flex flex-wrap gap-1 border-b border-brand-border" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={scope === t.key} onClick={() => { setScope(t.key); setPage(1); }}
              className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors ${scope === t.key ? 'border-brand-cyan text-brand-cyan' : 'border-transparent text-brand-muted hover:text-slate-700'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="p-4 border-b border-brand-border">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by title, code or type…" aria-label="Search activities"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan" />
          </div>
        </div>
        {error && <div className="p-4"><Alert>{error}</Alert></div>}
        {loading ? <Spinner /> : rows.length === 0 ? (
          <EmptyState icon={ClipboardCheck}
            title={q ? 'No matching activities' : scope === 'queue' ? "You're all caught up" : 'Nothing here yet'}
            description={q ? 'Try clearing the search.' : scope === 'queue' ? 'No activities are waiting for your review.' : 'Activities you have acted on will appear here.'} />
        ) : (
          <ActivityTable rows={rows} showFaculty showWaiting={scope === 'queue'} showReturnNote getLink={(a) => `${base}/activities/${a.id}`}
            actions={(a) => <Link to={`${base}/activities/${a.id}`} className="inline-flex px-3 py-1.5 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg">{scope === 'queue' ? 'Review' : 'Open'}</Link>} />
        )}
        <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
      </div>
    </div>
  );
};

export default ActivityQueue;
