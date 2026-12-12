import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ClipboardList, AlertTriangle } from 'lucide-react';
import { useList } from '../../services/useList';
import { formatDateTime } from '../../services/activityApi';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';
import Pagination from '../../components/common/Pagination';

const STATUSES = ['', 'KMI Received', 'Verifying', 'Needs Correction', 'Verified', 'Compiled'];

// Faculty: KMI data sent to the IQAC Sub-Incharge, with its verification status.
const KmiSubmissions = () => {
  const location = useLocation();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [flash, setFlash] = useState(location.state?.flash || '');
  const { rows, loading, error, totalCount, totalPages } = useList('/kmi/mine', { status: status || undefined, page, limit: 10 }, 'submissions');
  const needs = rows.filter((r) => r.status === 'Needs Correction').length;

  return (
    <div className="space-y-4">
      {flash && <Alert tone="success" onClose={() => setFlash('')}>{flash}</Alert>}
      {needs > 0 && status !== 'Needs Correction' && (
        <Alert tone="warn"><AlertTriangle className="inline w-3.5 h-3.5 mr-1" /> {needs} submission{needs > 1 ? 's' : ''} on this page need correction. Open them to see what the IQAC Sub-Incharge asked for.</Alert>
      )}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm">
        <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-brand-border">
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status"
            className="px-3 py-2 text-xs rounded-lg border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20">
            {STATUSES.map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}
          </select>
          <Link to="/faculty/responsibilities" className="text-xs font-semibold text-brand-cyan hover:underline">Submit new KMI data →</Link>
        </div>
        {error && <div className="p-4"><Alert>{error}</Alert></div>}
        {loading ? <Spinner /> : rows.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No KMI submissions yet" description="Open a Key Metric Indicator responsibility in NAAC Responsibilities and choose Submit KMI data." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50/70">
                <tr className="text-left text-[11px] font-semibold text-brand-muted uppercase tracking-wider">
                  <th className="px-5 py-3">Submission</th><th className="px-3 py-3">Metric</th><th className="px-3 py-3">Value</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/60 align-top">
                    <td className="px-5 py-3.5 max-w-xs"><Link to={`/faculty/kmi/${k.id}`} className="text-sm font-medium text-slate-700 hover:text-brand-cyan line-clamp-2">{k.submissionTitle}</Link>
                      <p className="text-[11px] text-brand-muted mt-0.5">{k.evidenceFiles?.length || 0} evidence file(s)</p></td>
                    <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">{k.subMetricNumber}</td>
                    <td className="px-3 py-3.5 text-xs text-slate-600">{k.quantitativeValue ?? '—'}</td>
                    <td className="px-3 py-3.5"><Badge variant={k.status}>{k.status}</Badge></td>
                    <td className="px-3 py-3.5 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(k.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
      </div>
    </div>
  );
};

export default KmiSubmissions;
