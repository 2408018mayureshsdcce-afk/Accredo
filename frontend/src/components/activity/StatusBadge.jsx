import React from 'react';

const STYLES = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-300',
  'Pending HOD Approval': 'bg-amber-50 text-amber-800 border-amber-200',
  Returned: 'bg-rose-50 text-rose-800 border-rose-200',
  'Pending IQAC Sub-Incharge': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Pending IQAC Coordinator': 'bg-brand-cyanLight text-brand-cyan border-brand-border',
  'Pending Principal Approval': 'bg-purple-50 text-purple-800 border-purple-200',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200'
};

const StatusBadge = ({ status, className = '' }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
      STYLES[status] || STYLES.Draft
    } ${className}`}
  >
    {status}
  </span>
);

export default StatusBadge;
