import React from 'react';

const base =
  'w-full px-3 py-2 text-sm rounded-lg border bg-white text-slate-700 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-colors disabled:bg-slate-50 disabled:text-slate-400';

export const FieldShell = ({ label, required, hint, error, children, className = '' }) => (
  <div className={className}>
    <label className="block text-xs font-medium text-slate-600 mb-1">
      {label} {required && <span className="text-rose-500" aria-hidden="true">*</span>}
    </label>
    {children}
    {error ? <p className="mt-1 text-[11px] text-rose-600" role="alert">{error}</p> : hint ? <p className="mt-1 text-[11px] text-brand-muted">{hint}</p> : null}
  </div>
);

export const TextField = ({ label, required, hint, error, className, ...props }) => (
  <FieldShell label={label} required={required} hint={hint} error={error} className={className}>
    <input {...props} className={`${base} ${error ? 'border-rose-300' : 'border-brand-border'}`} />
  </FieldShell>
);

export const TextAreaField = ({ label, required, hint, error, className, rows = 3, ...props }) => (
  <FieldShell label={label} required={required} hint={hint} error={error} className={className}>
    <textarea rows={rows} {...props} className={`${base} resize-y ${error ? 'border-rose-300' : 'border-brand-border'}`} />
  </FieldShell>
);

export const SelectField = ({ label, required, hint, error, className, children, ...props }) => (
  <FieldShell label={label} required={required} hint={hint} error={error} className={className}>
    <select {...props} className={`${base} ${error ? 'border-rose-300' : 'border-brand-border'}`}>
      {children}
    </select>
  </FieldShell>
);

export const Alert = ({ tone = 'error', children, onClose }) => {
  const tones = {
    error: 'bg-rose-50 border-rose-200 text-rose-700',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    warn: 'bg-amber-50 border-amber-200 text-amber-800',
    info: 'bg-cyan-50 border-cyan-200 text-cyan-800'
  };
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${tones[tone]}`}>
      <div>{children}</div>
      {onClose && <button onClick={onClose} className="font-semibold opacity-60 hover:opacity-100" aria-label="Dismiss">✕</button>}
    </div>
  );
};

export const PrimaryButton = ({ children, className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
  >
    {children}
  </button>
);

export const SecondaryButton = ({ children, className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-brand-border rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
  >
    {children}
  </button>
);

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center py-16" role="status">
    <div className="w-8 h-8 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin" />
    <span className="sr-only">{label}</span>
  </div>
);
