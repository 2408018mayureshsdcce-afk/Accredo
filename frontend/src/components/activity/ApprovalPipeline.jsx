import React from 'react';
import { Check, Undo2 } from 'lucide-react';

// Node colours follow the role colours in the workflow diagram
// (faculty green, HOD orange, IQAC sub-incharge purple, coordinator blue, principal pink).
const NODES = [
  { key: 'faculty', label: 'Faculty', hue: { dot: 'bg-emerald-500', ring: 'ring-emerald-200', text: 'text-emerald-700', soft: 'bg-emerald-50' } },
  { key: 'hod', label: 'HOD', hue: { dot: 'bg-orange-500', ring: 'ring-orange-200', text: 'text-orange-700', soft: 'bg-orange-50' } },
  { key: 'iqac_sub', label: 'IQAC Sub-Incharge', hue: { dot: 'bg-violet-500', ring: 'ring-violet-200', text: 'text-violet-700', soft: 'bg-violet-50' } },
  { key: 'iqac_coord', label: 'IQAC Coordinator', hue: { dot: 'bg-sky-500', ring: 'ring-sky-200', text: 'text-sky-700', soft: 'bg-sky-50' } },
  { key: 'principal', label: 'Principal', hue: { dot: 'bg-pink-500', ring: 'ring-pink-200', text: 'text-pink-700', soft: 'bg-pink-50' } },
  { key: 'published', label: 'Published', hue: { dot: 'bg-cyan-600', ring: 'ring-cyan-200', text: 'text-cyan-700', soft: 'bg-cyan-50' } }
];

/**
 * Shows where an activity is in the approval chain. A return always moves exactly one
 * step back, so the node that is "current" tells the whole story:
 *  - faculty + Draft      → still being written
 *  - faculty + Returned   → sent back by the HOD
 *  - hod + returnedFrom   → an IQAC reviewer sent it back to the HOD
 */
const ApprovalPipeline = ({ stage, status, returnedFromStage, compact = false }) => {
  const currentIdx = Math.max(0, NODES.findIndex((n) => n.key === stage));
  const isReturned = status === 'Returned' || Boolean(returnedFromStage);
  const published = stage === 'published';

  const caption = (node, i) => {
    if (i < currentIdx) return 'Done';
    if (i === currentIdx) {
      if (published) return 'Approved & locked';
      if (node.key === 'faculty') return status === 'Draft' ? 'Drafting' : 'Needs correction';
      return isReturned && returnedFromStage ? 'Re-check requested' : 'Reviewing';
    }
    return 'Waiting';
  };

  return (
    <div className="overflow-x-auto">
      <ol className={`flex items-start min-w-[540px] ${compact ? 'gap-0' : 'gap-0'}`}>
        {NODES.map((node, i) => {
          const done = i < currentIdx || published;
          const current = i === currentIdx && !published;
          const flagged = current && isReturned;
          return (
            <li key={node.key} className="flex-1 flex flex-col items-center relative text-center">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-3.5 right-1/2 w-full h-0.5 ${
                    i <= currentIdx || published ? 'bg-cyan-500' : 'bg-slate-200'
                  }`}
                />
              )}
              <span
                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-white ring-4 ${
                  done || (published && i === NODES.length - 1)
                    ? `${node.hue.dot} ring-white`
                    : current
                    ? `${flagged ? 'bg-rose-500 ring-rose-100' : `${node.hue.dot} ${node.hue.ring}`}`
                    : 'bg-slate-200 ring-white'
                }`}
              >
                {flagged ? <Undo2 className="w-3.5 h-3.5" /> : done ? <Check className="w-3.5 h-3.5" /> : current ? <span className="w-2 h-2 rounded-full bg-white" /> : null}
              </span>
              <span className={`mt-2 text-[11px] font-semibold leading-tight ${current || done ? 'text-slate-700' : 'text-slate-400'}`}>
                {node.label}
              </span>
              {!compact && (
                <span
                  className={`mt-0.5 text-[10px] font-medium ${
                    flagged ? 'text-rose-600' : current ? node.hue.text : done ? 'text-slate-400' : 'text-slate-300'
                  }`}
                >
                  {caption(node, i)}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default ApprovalPipeline;
