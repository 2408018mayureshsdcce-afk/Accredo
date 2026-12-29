import React from 'react';

// One badge for the whole app. Accepts a semantic `variant` ('success', 'warning', ...) or a raw
// status string ('Verified', 'Needs Correction', 'Finalized', ...), via `variant` or `status`.
const GREEN = 'bg-emerald-50 text-emerald-800 border-emerald-200';
const AMBER = 'bg-amber-50 text-amber-800 border-amber-200';
const ROSE = 'bg-rose-50 text-rose-800 border-rose-200';
const NAVY = 'bg-brand-cyanLight text-brand-cyan border-brand-border';
const SKY = 'bg-sky-50 text-sky-800 border-sky-200';
const INDIGO = 'bg-indigo-50 text-indigo-800 border-indigo-200';
const PURPLE = 'bg-purple-50 text-purple-800 border-purple-200';
const SLATE = 'bg-slate-100 text-slate-700 border-slate-300';

const STYLES = {
  success: GREEN, Completed: GREEN, Active: GREEN, Verified: GREEN, Finalized: GREEN, Approved: GREEN, Accepted: GREEN, Documented: GREEN,
  warning: AMBER, 'In Progress': AMBER, 'KMI Received': AMBER, Received: AMBER,
  danger: ROSE, Overdue: ROSE, Inactive: ROSE, Returned: ROSE, 'Needs Correction': ROSE, 'Pending Evidence': ROSE,
  info: NAVY, Assigned: NAVY, Pending: NAVY, Submitted: NAVY, 'Submitted to Coordinator': NAVY, Mapped: NAVY,
  accent: SKY, Verifying: SKY, 'Under Evaluation': SKY, 'Under Review': SKY, 'Quantitative (QnM)': SKY, QnM: SKY,
  Compiled: INDIGO,
  'Qualitative (QlM)': PURPLE, QlM: PURPLE
};

const Badge = ({ variant, status, children, className = '' }) => {
  const resolved = variant || status || 'default';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${STYLES[resolved] || SLATE} ${className}`}
    >
      {children ?? resolved}
    </span>
  );
};

export default Badge;
