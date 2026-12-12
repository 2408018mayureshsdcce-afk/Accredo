import React from 'react';
import { Clock, User, CheckCircle2, AlertCircle, Send, ArrowRight } from 'lucide-react';
import Badge from '../common/Badge';

// Audit trail of KMI submissions and metric reports (IqacReviewHistory rows).
const iconFor = (action = '') => {
  if (/Verified|Accepted|Finalized/.test(action)) return <CheckCircle2 className="w-3 h-3" />;
  if (/Correction|Returned/.test(action)) return <AlertCircle className="w-3 h-3" />;
  if (/Submitted|Resubmitted/.test(action)) return <Send className="w-3 h-3" />;
  return <Clock className="w-3 h-3" />;
};

const StatusTimeline = ({ history = [] }) => {
  if (!history || history.length === 0) {
    return (
      <div className="p-4 text-center text-xs text-brand-muted bg-slate-50 rounded-xl border border-dashed border-slate-200">
        No status changes recorded yet.
      </div>
    );
  }
  return (
    <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
      {history.map((item, index) => {
        const isLatest = index === history.length - 1;
        const when = item.timestamp || item.createdAt;
        return (
          <div key={item.id || index} className="relative">
            <div
              className={`absolute -left-6 top-1 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                isLatest ? 'bg-brand-cyan border-white ring-4 ring-cyan-100 text-white' : 'bg-white border-slate-300 text-slate-400'
              }`}
            >
              {iconFor(item.action)}
            </div>
            <div className="bg-slate-50/70 p-3.5 rounded-xl border border-brand-border space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800">{item.action || 'Status updated'}</span>
                <span className="text-[10px] text-brand-muted flex items-center space-x-1">
                  <Clock className="w-3 h-3" />
                  <span>{when ? new Date(when).toLocaleString() : 'Just now'}</span>
                </span>
              </div>
              {item.newStatus && (
                <div className="flex items-center space-x-2 text-xs">
                  {item.previousStatus && item.previousStatus !== item.newStatus && (
                    <>
                      <Badge variant={item.previousStatus}>{item.previousStatus}</Badge>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </>
                  )}
                  <Badge variant={item.newStatus}>{item.newStatus}</Badge>
                </div>
              )}
              {item.remarks && (
                <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <p className="italic">“{item.remarks}”</p>
                </div>
              )}
              <div className="flex items-center space-x-1.5 text-[11px] text-slate-500">
                <User className="w-3 h-3 text-slate-400" />
                <span>By <strong className="text-slate-700">{item.performedBy?.fullName || 'System'}</strong></span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default StatusTimeline;
