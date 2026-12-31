import React from 'react';
import { Link } from 'react-router-dom';

const TONES = {
  cyan: 'bg-brand-cyanLight text-brand-cyan border-brand-border',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  violet: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200'
};

// Consistent academic KPI card (label, icon chip, tabular value, subtext).
const StatCard = ({ title, value, subtext, icon: Icon, to, tone = 'cyan', emphasise = false }) => {
  const body = (
    <div
      className={`bg-white p-4 rounded-xl border shadow-academic hover:shadow-academic-md transition-all flex flex-col justify-between h-full ${
        emphasise ? 'border-rose-300 ring-1 ring-rose-100' : 'border-brand-border'
      }`}
    >
      <div className="flex items-start justify-between mb-3 gap-2">
        <span className="text-[11px] font-semibold text-brand-muted uppercase tracking-wider leading-snug">
          {title}
        </span>
        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${TONES[tone] || TONES.cyan}`}>
          {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 tracking-tight tabular-nums">{value}</p>
        {subtext && <p className="text-[11px] text-brand-muted mt-1 leading-snug">{subtext}</p>}
      </div>
    </div>
  );
  return to ? (
    <Link to={to} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan rounded-xl h-full">
      {body}
    </Link>
  ) : (
    body
  );
};

export default StatCard;
