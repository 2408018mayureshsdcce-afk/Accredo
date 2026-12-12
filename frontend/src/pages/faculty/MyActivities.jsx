import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Pencil, Trash2, Eye, FilePlus2, FolderOpen } from 'lucide-react';
import api from '../../services/api';
import { apiError } from '../../services/activityApi';
import { useList, useDebounced } from '../../services/useList';
import ActivityTable from '../../components/activity/ActivityTable';
import { Alert, Spinner, PrimaryButton } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const STATUSES = ['Draft', 'Pending HOD Approval', 'Returned', 'Pending IQAC Sub-Incharge', 'Pending IQAC Coordinator', 'Pending Principal Approval', 'Approved'];
const GROUP_LABEL = { pending_hod: 'Pending HOD approval', past_hod: 'Approved by HOD', in_iqac: 'Pending IQAC verification', approved: 'Approved', draft: 'Drafts' };

const MyActivities = () => {
  const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const q = useDebounced(search);
  const group = sp.get('group') || '';
  const status = sp.get('status') || '';

  const { rows, loading, error, totalCount, totalPages, reload } = useList('/activities/mine', { search: q || undefined, group: group || undefined, status: status || undefined, page, limit: 10 });
  const setFilter = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k === 'status') n.delete('group'); setSp(n); setPage(1); };

  const confirmDelete = async () => {
    setBusy(true);
    try { await api.delete(`/activities/${toDelete.id}`); setMsg({ type: 'success', text: 'Draft deleted.' }); setToDelete(null); reload(); }
    catch (e) { setMsg({ type: 'error', text: apiError(e) }); setToDelete(null); }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      {msg.text && <Alert tone={msg.type === 'error' ? 'error' : 'success'} onClose={() => setMsg({ type: '', text: '' })}>{msg.text}</Alert>}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm">
        <div className="p-4 flex flex-wrap items-center gap-3 border-b border-brand-border">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by title, code or type…" aria-label="Search activities"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan" />
          </div>
          <select value={status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status" className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {group && (
            <button onClick={() => setFilter('group', '')} className="text-[11px] font-semibold text-brand-cyan bg-cyan-50 border border-cyan-100 rounded-full px-3 py-1.5">
              {GROUP_LABEL[group] || group} ✕
            </button>
          )}
          <Link to="/faculty/activities/new"><PrimaryButton><FilePlus2 className="w-4 h-4" /> New Activity</PrimaryButton></Link>
        </div>
        {error && <div className="p-4"><Alert>{error}</Alert></div>}
        {loading ? <Spinner /> : rows.length === 0 ? (
          <EmptyState icon={FolderOpen} title="No activities found" description={q || group || status ? 'No activity matches these filters.' : 'Create your first activity to get started.'} />
        ) : (
          <ActivityTable rows={rows} getLink={(a) => `/faculty/activities/${a.id}`}
            actions={(a) => (
              <div className="inline-flex items-center gap-1">
                <Link to={`/faculty/activities/${a.id}`} title="View" className="p-1.5 rounded-md text-slate-400 hover:text-brand-cyan hover:bg-cyan-50"><Eye className="w-4 h-4" /></Link>
                {a.stage === 'faculty' && <Link to={`/faculty/activities/${a.id}/edit`} title={a.status === 'Returned' ? 'Fix & resubmit' : 'Edit'} className="p-1.5 rounded-md text-slate-400 hover:text-brand-cyan hover:bg-cyan-50"><Pencil className="w-4 h-4" /></Link>}
                {a.status === 'Draft' && <button onClick={() => setToDelete(a)} title="Delete draft" className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>}
              </div>
            )} />
        )}
        <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
      </div>
      <ConfirmDialog isOpen={!!toDelete} onClose={() => setToDelete(null)} onConfirm={confirmDelete} isLoading={busy} isDanger
        title="Delete draft?" message={<>“{toDelete?.title}” and its uploaded files will be permanently removed.</>} confirmText="Delete draft" />
    </div>
  );
};

export default MyActivities;
