import React from 'react';

// One badge for the whole app. Accepts a semantic `variant` ('success', 'warning', ...) or a raw
// status string ('Verified', 'Needs Correction', 'Finalized', ...), via `variant` or `status`.
const GREEN = 'bg-emerald-50 text-emerald-700 border-emerald-200';
const AMBER = 'bg-amber-50 text-amber-700 border-amber-200';
const ROSE = 'bg-rose-50 text-rose-700 border-rose-200';
const CYAN = 'bg-cyan-50 text-cyan-800 border-cyan-200';
const SKY = 'bg-sky-50 text-sky-700 border-sky-200';
const INDIGO = 'bg-indigo-50 text-indigo-700 border-indigo-200';
const PURPLE = 'bg-purple-50 text-purple-700 border-purple-200';
const SLATE = 'bg-slate-100 text-slate-500 border-slate-200';

const STYLES = {
  success: GREEN, Completed: GREEN, Active: GREEN, Verified: GREEN, Finalized: GREEN, Approved: GREEN, Accepted: GREEN, Documented: GREEN,
  warning: AMBER, 'In Progress': AMBER, 'KMI Received': AMBER, Received: AMBER,
  danger: ROSE, Overdue: ROSE, Inactive: ROSE, Returned: ROSE, 'Needs Correction': ROSE, 'Pending Evidence': ROSE,
  info: CYAN, Assigned: CYAN, Pending: CYAN, Submitted: CYAN, 'Submitted to Coordinator': CYAN, Mapped: CYAN,
  accent: SKY, Verifying: SKY, 'Under Evaluation': SKY, 'Under Review': SKY, 'Quantitative (QnM)': SKY, QnM: SKY,
  Compiled: INDIGO,
  'Qualitative (QlM)': PURPLE, QlM: PURPLE
};

const Badge = ({ variant, status, children, className = '' }) => {
  const resolved = variant || status || 'default';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STYLES[resolved] || SLATE} ${className}`}
    >
      {children ?? resolved}
    </span>
  );
};

export default Badge;
