import React from 'react';

const STYLES = {
  Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  'Pending HOD Approval': 'bg-amber-50 text-amber-700 border-amber-200',
  Returned: 'bg-rose-50 text-rose-700 border-rose-200',
  'Pending IQAC Sub-Incharge': 'bg-violet-50 text-violet-700 border-violet-200',
  'Pending IQAC Coordinator': 'bg-sky-50 text-sky-700 border-sky-200',
  'Pending Principal Approval': 'bg-pink-50 text-pink-700 border-pink-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

const StatusBadge = ({ status, className = '' }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
      STYLES[status] || STYLES.Draft
    } ${className}`}
  >
    {status}
  </span>
);

export default StatusBadge;
