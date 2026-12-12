import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileDown, Printer, Download } from 'lucide-react';
import api from '../../services/api';
import { apiError, downloadDocument, formatDate } from '../../services/activityApi';
import { useList } from '../../services/useList';
import { openPrintableReport } from '../../components/activity/printReport';
import StatusBadge from '../../components/activity/StatusBadge';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';

const DownloadReports = () => {
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(null);
  const { rows, loading, error, totalCount, totalPages } = useList('/activities/mine', { group: 'submitted', page, limit: 10 });

  const withDetail = async (a, fn) => {
    setBusy(a.id); setMsg('');
    try { const { data } = await api.get(`/activities/${a.id}`); await fn(data); }
    catch (e) { setMsg(apiError(e, 'Could not prepare the report.')); }
    setBusy(null);
  };
  const printReport = (a) => withDetail(a, (d) => { if (!openPrintableReport(d.activity, d.completeness)) setMsg('Your browser blocked the report window. Please allow pop-ups for this site.'); });
  const getFile = (a) => withDetail(a, async (d) => {
    const rep = d.activity.documents.find((x) => x.docType === 'Activity Report');
    if (!rep) throw new Error('none');
    await downloadDocument(a.id, rep);
  });

  return (
    <div className="space-y-4">
      <Alert tone="info">Download the report file you uploaded, or open a formatted summary of the whole activity. Use your browser's <b>Save as PDF</b> option in the print dialog to keep a copy.</Alert>
      {(msg || error) && <Alert>{msg || error}</Alert>}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm">
        {loading ? <Spinner /> : rows.length === 0 ? (
          <EmptyState icon={FileDown} title="No submitted reports" description="Reports appear here once you have submitted an activity." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((a) => (
              <li key={a.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/faculty/activities/${a.id}`} className="text-sm font-medium text-slate-700 hover:text-brand-cyan">{a.title}</Link>
                  <p className="text-[11px] text-brand-muted mt-0.5">{a.activityCode} · {formatDate(a.startDate)} · {a.documentCount} file{a.documentCount === 1 ? '' : 's'}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={a.status} />
                  <button disabled={busy === a.id} onClick={() => getFile(a)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 border border-brand-border rounded-lg hover:bg-slate-50 disabled:opacity-50"><Download className="w-3.5 h-3.5" /> Report file</button>
                  <button disabled={busy === a.id} onClick={() => printReport(a)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg disabled:opacity-50"><Printer className="w-3.5 h-3.5" /> Summary / PDF</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pagination currentPage={page} totalPages={totalPages} totalItems={totalCount} pageSize={10} onPageChange={setPage} />
      </div>
    </div>
  );
};

export default DownloadReports;
