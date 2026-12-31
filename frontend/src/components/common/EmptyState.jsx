import React from 'react';
import { FolderOpen } from 'lucide-react';

const EmptyState = ({
  icon: Icon = FolderOpen,
  title = 'No records found',
  description = 'Try adjusting your search criteria or filters, or create a new entry.',
  action
}) => {
  return (
    <div className="text-center py-12 px-6">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-cyanLight border border-brand-border text-brand-cyan mb-3.5">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-xs text-brand-muted max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
};

export default EmptyState;
