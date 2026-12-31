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
    <table className="min-w-full divide-y divide-brand-border">
      <thead className="bg-slate-50 border-b border-brand-border">
        <tr className="text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
          <th scope="col" className="px-5 py-3">Activity</th>
          {showFaculty && <th scope="col" className="px-3 py-3">Faculty</th>}
          <th scope="col" className="px-3 py-3">NAAC</th>
          <th scope="col" className="px-3 py-3">Date</th>
          <th scope="col" className="px-3 py-3">Status</th>
          {showWaiting && <th scope="col" className="px-3 py-3">Waiting</th>}
          {actions && <th scope="col" className="px-5 py-3 text-right">Actions</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 bg-white">
        {rows.map((a) => (
          <tr key={a.id} className="hover:bg-brand-cyanLight/40 transition-colors align-top">
            <td className="px-5 py-3.5 max-w-xs">
              {getLink ? (
                <Link to={getLink(a)} className="text-sm font-semibold text-slate-900 hover:text-brand-cyan line-clamp-2">
                  {a.title}
                </Link>
              ) : (
                <span className="text-sm font-semibold text-slate-900 line-clamp-2">{a.title}</span>
              )}
              <p className="text-[11px] text-brand-muted mt-0.5 tabular-nums">
                {a.activityCode} · {a.activityType || 'Type not set'}
              </p>
              {showReturnNote && a.returnedFromStage && (
                <div className="mt-1.5 space-y-0.5">
                  <span className="inline-block text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5">
                    Returned from {STAGE_LABEL[a.returnedFromStage] || 'a later stage'}
                  </span>
                  {a.returnRemarks && (
                    <p className="text-[11px] text-rose-800 line-clamp-2" title={a.returnRemarks}>
                      {a.returnRemarks}
                    </p>
                  )}
                </div>
              )}
            </td>
            {showFaculty && <td className="px-3 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">{a.faculty?.fullName}</td>}
            <td className="px-3 py-3.5 text-xs text-slate-700 whitespace-nowrap tabular-nums">
              {a.metric ? `Metric ${a.metric.metricNumber}` : a.keyIndicator ? `KI ${a.keyIndicator.indicatorNumber}` : a.criterion ? `Criterion ${a.criterion.criterionNumber}` : '—'}
            </td>
            <td className="px-3 py-3.5 text-xs text-slate-700 whitespace-nowrap tabular-nums">{formatDate(a.startDate)}</td>
            <td className="px-3 py-3.5"><StatusBadge status={a.status} /></td>
            {showWaiting && (
              <td className="px-3 py-3.5 text-xs whitespace-nowrap tabular-nums">
                <span className={a.daysWaiting >= 5 ? 'text-rose-700 font-semibold' : a.daysWaiting >= 3 ? 'text-amber-700 font-semibold' : 'text-slate-600'}>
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
