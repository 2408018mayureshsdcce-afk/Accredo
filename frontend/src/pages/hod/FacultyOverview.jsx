import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UsersRound, Mail } from 'lucide-react';
import api from '../../services/api';
import { apiError, formatDate } from '../../services/activityApi';
import { Alert, Spinner } from '../../components/activity/formFields';
import EmptyState from '../../components/common/EmptyState';

const Pill = ({ n, tone, to }) => {
  const cls = n ? tone : 'text-slate-300';
  return n && to ? <Link to={to} className={`font-semibold hover:underline ${cls}`}>{n}</Link> : <span className={`font-semibold ${cls}`}>{n}</span>;
};

const FacultyOverview = () => {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/hod/faculty').then((r) => setRows(r.data.faculty)).catch((e) => setError(apiError(e))); }, []);
  if (error) return <Alert>{error}</Alert>;
  if (!rows) return <Spinner />;
  if (rows.length === 0) return <div className="bg-white rounded-xl border border-brand-border"><EmptyState icon={UsersRound} title="No faculty in your department" description="Ask the administrator to assign faculty to your department." /></div>;
  const f = (id, extra) => `/hod/activities?facultyId=${id}${extra}`;
  return (
    <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100">
        <thead className="bg-slate-50/70"><tr className="text-[11px] font-semibold text-brand-muted uppercase tracking-wider">
          <th className="px-5 py-3 text-left">Faculty</th><th className="px-3 text-center">Submitted</th><th className="px-3 text-center">Awaiting me</th><th className="px-3 text-center">Returned</th>
          <th className="px-3 text-center">In IQAC</th><th className="px-3 text-center">Approved</th><th className="px-3 text-center">Drafts</th><th className="px-3 text-center">NAAC tasks</th><th className="px-5 text-right">Last activity</th></tr></thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50/60">
              <td className="px-5 py-3.5"><Link to={f(r.id, '')} className="text-sm font-medium text-slate-700 hover:text-brand-cyan">{r.fullName}</Link>
                <p className="text-[11px] text-brand-muted flex items-center gap-1"><Mail className="w-3 h-3" />{r.email}</p></td>
              <td className="text-center text-slate-700 font-semibold">{r.submittedTotal}</td>
              <td className="text-center"><Pill n={r.awaitingMe} tone="text-amber-600" to="/hod/reviews" /></td>
              <td className="text-center"><Pill n={r.returned} tone="text-rose-600" to={f(r.id, '&status=Returned')} /></td>
              <td className="text-center"><Pill n={r.inIqac} tone="text-violet-600" to={f(r.id, '&group=in_iqac')} /></td>
              <td className="text-center"><Pill n={r.approved} tone="text-emerald-600" to={f(r.id, '&group=approved')} /></td>
              <td className="text-center text-slate-400" title="Drafts are private to the faculty member">{r.drafts}</td>
              <td className="text-center">{r.assignmentsOverdue ? <span className="text-rose-600 font-semibold">{r.assignmentsOpen} open · {r.assignmentsOverdue} overdue</span> : <span className="text-slate-600">{r.assignmentsOpen} open</span>}</td>
              <td className="px-5 text-right text-slate-500">{formatDate(r.lastActivity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default FacultyOverview;
