import React from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { formatDate, STAGE_LABEL } from '../../services/activityApi';

/**
 * Shared activity list. `getLink(a)` makes the title a link; `actions(a)` renders the
 * right-hand cell. Optional columns keep one table usable for faculty and HOD screens.
 */
const ActivityTable = ({ rows, getLink, actions, showFaculty = false, showWaiting = false, showReturnNote = false }) => (
  <div className="overflow-x-auto">
    <table className="min-w-full divide-y divide-slate-100">
      <thead className="bg-slate-50/70">
        <tr className="text-left text-[11px] font-semibold text-brand-muted uppercase tracking-wider">
          <th className="px-5 py-3">Activity</th>
          {showFaculty && <th className="px-3 py-3">Faculty</th>}
          <th className="px-3 py-3">NAAC</th>
          <th className="px-3 py-3">Date</th>
          <th className="px-3 py-3">Status</th>
          {showWaiting && <th className="px-3 py-3">Waiting</th>}
          {actions && <th className="px-5 py-3 text-right">Actions</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 bg-white">
        {rows.map((a) => (
          <tr key={a.id} className="hover:bg-slate-50/60 transition-colors align-top">
            <td className="px-5 py-3.5 max-w-xs">
              {getLink ? (
                <Link to={getLink(a)} className="text-sm font-medium text-slate-700 hover:text-brand-cyan line-clamp-2">{a.title}</Link>
              ) : (
                <span className="text-sm font-medium text-slate-700 line-clamp-2">{a.title}</span>
              )}
              <p className="text-[11px] text-brand-muted mt-0.5">{a.activityCode} · {a.activityType || 'Type not set'}</p>
              {showReturnNote && a.returnedFromStage && (
                <span className="inline-block mt-1 text-[10px] font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded px-1.5 py-0.5">
                  Returned from {STAGE_LABEL[a.returnedFromStage] || 'a later stage'}
                </span>
              )}
            </td>
            {showFaculty && <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">{a.faculty?.fullName}</td>}
            <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">
              {a.metric ? `Metric ${a.metric.metricNumber}` : a.keyIndicator ? `KI ${a.keyIndicator.indicatorNumber}` : a.criterion ? `Criterion ${a.criterion.criterionNumber}` : '—'}
            </td>
            <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">{formatDate(a.startDate)}</td>
            <td className="px-3 py-3.5"><StatusBadge status={a.status} /></td>
            {showWaiting && (
              <td className="px-3 py-3.5 text-xs whitespace-nowrap">
                <span className={a.daysWaiting >= 5 ? 'text-rose-600 font-semibold' : a.daysWaiting >= 3 ? 'text-amber-600 font-medium' : 'text-slate-500'}>
                  {a.daysWaiting === 0 ? 'Today' : `${a.daysWaiting} day${a.daysWaiting > 1 ? 's' : ''}`}
                </span>
              </td>
            )}
            {actions && <td className="px-5 py-3.5 text-right whitespace-nowrap">{actions(a)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default ActivityTable;
