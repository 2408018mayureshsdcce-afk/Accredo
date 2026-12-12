import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import { useList } from '../../services/useList';
import { formatDateTime, STAGE_LABEL } from '../../services/activityApi';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';

const TONE = { Forwarded: 'text-cyan-700 bg-cyan-50 border-cyan-100', Returned: 'text-rose-700 bg-rose-50 border-rose-100', Approved: 'text-emerald-700 bg-emerald-50 border-emerald-100' };

const ReviewHistory = () => {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const { rows, loading, error, totalCount, totalPages } = useList('/hod/history', { action: action || undefined, page, limit: 10 }, 'history');
  return (
    <div className="bg-white rounded-xl border border-brand-border shadow-sm">
      <div className="p-4 border-b border-brand-border flex items-center gap-3">
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Filter by decision" className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20">
          <option value="">All decisions</option><option value="Forwarded">Forwarded</option><option value="Returned">Returned</option>
        </select>
      </div>
      {error && <div className="p-4"><Alert>{error}</Alert></div>}
      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState icon={History} title="No decisions yet" description="Activities you forward or return will be listed here." /> : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="px-5 py-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 max-w-2xl">
                <Link to={`/hod/activities/${r.activityId}`} className="text-sm font-medium text-slate-700 hover:text-brand-cyan">{r.activity?.title}</Link>
                <p className="text-[11px] text-brand-muted mt-0.5">{r.activity?.faculty?.fullName} · {STAGE_LABEL[r.fromStage]} → {STAGE_LABEL[r.toStage]}</p>
                {r.remarks && <p className="mt-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">{r.remarks}</p>}
              </div>
              <div className="text-right">
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${TONE[r.action] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>{r.action}</span>
                <p className="text-[11px] text-brand-muted mt-1">{formatDateTime(r.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
    </div>
  );
};

export default ReviewHistory;
