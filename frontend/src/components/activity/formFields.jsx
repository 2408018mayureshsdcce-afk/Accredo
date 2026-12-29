import React, { useId } from 'react';
import { AlertCircle, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const base =
  'w-full px-3 py-2 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

export const FieldShell = ({ id, label, required, hint, error, children, className = '' }) => {
  const errId = id ? `${id}-error` : undefined;
  const hintId = id ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}{' '}
        {required && (
          <span className="text-rose-600" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={errId} className="mt-1.5 text-xs text-rose-700 flex items-center gap-1" role="alert">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1 text-xs text-brand-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export const TextField = ({ label, required, hint, error, className, id: propId, ...props }) => {
  const autoId = useId();
  const id = propId || autoId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} required={required} hint={hint} error={error} className={className}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        required={required}
        {...props}
        className={`${base} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200' : 'border-brand-border'}`}
      />
    </FieldShell>
  );
};

export const TextAreaField = ({ label, required, hint, error, className, rows = 3, id: propId, ...props }) => {
  const autoId = useId();
  const id = propId || autoId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} required={required} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        required={required}
        {...props}
        className={`${base} resize-y ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200' : 'border-brand-border'}`}
      />
    </FieldShell>
  );
};

export const SelectField = ({ label, required, hint, error, className, children, id: propId, ...props }) => {
  const autoId = useId();
  const id = propId || autoId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} required={required} hint={hint} error={error} className={className}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        required={required}
        {...props}
        className={`${base} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200' : 'border-brand-border'}`}
      >
        {children}
      </select>
    </FieldShell>
  );
};

export const Alert = ({ tone = 'error', children, onClose }) => {
  const styles = {
    error: { box: 'bg-rose-50 border-rose-200 text-rose-800', Icon: AlertCircle, iconColor: 'text-rose-600' },
    success: { box: 'bg-emerald-50 border-emerald-200 text-emerald-800', Icon: CheckCircle2, iconColor: 'text-emerald-600' },
    warn: { box: 'bg-amber-50 border-amber-200 text-amber-900', Icon: AlertTriangle, iconColor: 'text-amber-700' },
    info: { box: 'bg-brand-cyanLight border-brand-border text-brand-cyan', Icon: Info, iconColor: 'text-brand-cyan' }
  };
  const { box, Icon, iconColor } = styles[tone] || styles.info;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${box}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
        <div className="leading-relaxed">{children}</div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded opacity-70 hover:opacity-100 transition-opacity flex-shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

export const PrimaryButton = ({ children, className = '', type = 'button', ...props }) => (
  <button
    type={type}
    {...props}
    className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
  >
    {children}
  </button>
);

export const SecondaryButton = ({ children, className = '', type = 'button', ...props }) => (
  <button
    type={type}
    {...props}
    className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-brand-border rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
  >
    {children}
  </button>
);

export const Spinner = ({ label = 'Loading records…' }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3" role="status" aria-live="polite">
    <div className="w-8 h-8 border-[3px] border-brand-cyan border-t-transparent rounded-full animate-spin" aria-hidden="true" />
    <span className="text-xs font-medium text-brand-muted">{label}</span>
  </div>
);
