import React from 'react';
import { Link } from 'react-router-dom';

const TONES = {
  cyan: 'bg-cyan-50 text-brand-cyan',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  violet: 'bg-violet-50 text-violet-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  slate: 'bg-slate-100 text-slate-500'
};

// Same card anatomy as the admin dashboard (label, icon chip, value, subtext).
const StatCard = ({ title, value, subtext, icon: Icon, to, tone = 'cyan', emphasise = false }) => {
  const body = (
    <div
      className={`bg-white p-4 rounded-xl border shadow-sm hover:shadow transition-shadow flex flex-col justify-between h-full ${
        emphasise ? 'border-rose-200 ring-1 ring-rose-100' : 'border-brand-border'
      }`}
    >
      <div className="flex items-start justify-between mb-2 gap-1">
        <span className="text-[11px] font-semibold text-brand-muted uppercase tracking-wider leading-snug pr-2">{title}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${TONES[tone]}`}>
          {Icon && <Icon className="w-4 h-4" />}
        </div>
      </div>
      <div>
        <p className="text-2xl font-semibold text-slate-700 tracking-tight">{value}</p>
        {subtext && <p className="text-[11px] text-brand-muted mt-0.5">{subtext}</p>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan rounded-xl">{body}</Link> : body;
};

export default StatCard;
