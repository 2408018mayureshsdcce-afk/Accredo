import { formatDate } from '../../services/activityApi';

const esc = (v) =>
  String(v ?? '—').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Opens a clean, printable activity report. The browser's print dialog can save it as PDF.
export const openPrintableReport = (a, completeness) => {
  const row = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  const docs = (a.documents || []).map((d) => `<li>${esc(d.docType)} — ${esc(d.fileName)}</li>`).join('') || '<li>None</li>';
  const trail = (a.reviews || [])
    .map((r) => `<li><b>${esc(r.action)}</b> by ${esc(r.actor?.fullName)} (${esc(r.actorRole)}) on ${esc(formatDate(r.createdAt))}${r.remarks ? ` — “${esc(r.remarks)}”` : ''}</li>`)
    .join('') || '<li>Not submitted yet</li>';

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(a.activityCode)} – ${esc(a.title)}</title>
<style>
  body{font-family:Inter,Segoe UI,Arial,sans-serif;color:#1e293b;margin:32px;font-size:12px;line-height:1.5}
  h1{font-size:20px;margin:0 0 4px} h2{font-size:13px;margin:22px 0 6px;padding-bottom:4px;border-bottom:2px solid #0891b2;color:#0e7490}
  .meta{color:#64748b;margin-bottom:8px} table{width:100%;border-collapse:collapse}
  th{text-align:left;width:30%;color:#64748b;font-weight:500;padding:4px 8px 4px 0;vertical-align:top}
  td{padding:4px 0;white-space:pre-line} ul{margin:0;padding-left:18px}
  .status{display:inline-block;padding:2px 10px;border:1px solid #0891b2;border-radius:999px;color:#0e7490;font-weight:600}
  @media print{body{margin:14mm}}
</style></head><body>
<div class="meta">ACCREDO · NAAC Activity Report · ${esc(a.academicYear?.yearName)}</div>
<h1>${esc(a.title)}</h1>
<div class="meta">${esc(a.activityCode)} · ${esc(a.department?.name)} · <span class="status">${esc(a.status)}</span></div>
<h2>Basic Details</h2><table>
${row('Type', a.activityType)}${row('Mode / Venue', `${a.mode || '—'} · ${a.venue || '—'}`)}
${row('Date', a.startDate ? `${formatDate(a.startDate)} to ${formatDate(a.endDate)}` : null)}
${row('NAAC mapping', [a.criterion && `Criterion ${a.criterion.criterionNumber}`, a.keyIndicator && a.keyIndicator.indicatorNumber, a.metric && a.metric.metricNumber].filter(Boolean).join(' › '))}
</table>
<h2>Coordinator Details</h2><table>
${row('Coordinator', `${a.coordinatorName || '—'}${a.coordinatorDesignation ? `, ${a.coordinatorDesignation}` : ''}`)}
${row('Contact', [a.coordinatorEmail, a.coordinatorPhone].filter(Boolean).join(' · '))}
${row('Resource person', [a.resourcePerson, a.resourcePersonOrg].filter(Boolean).join(', '))}${row('Co-coordinators', a.coCoordinators)}${row('Collaborating agency', a.collaboratingAgency)}
</table>
<h2>Activity Details</h2><table>
${row('Objectives', a.objectives)}${row('Description', a.description)}${row('Outcomes', a.outcomes)}
${row('Duration', a.durationHours ? `${a.durationHours} hours` : null)}${row('Funding', `${a.fundingSource || '—'}${a.budgetAmount ? ` · ₹${Number(a.budgetAmount).toLocaleString('en-IN')}` : ''}`)}
</table>
<h2>Student Details</h2><table>
${row('Programme / Class', `${a.programme || '—'} · ${a.classYear || '—'}`)}
${row('Participants', `${a.totalParticipants ?? '—'} total (${a.maleParticipants ?? 0} male, ${a.femaleParticipants ?? 0} female), ${a.externalParticipants ?? 0} external`)}
${row('Student coordinators', a.studentCoordinators)}${row('Feedback collected', a.feedbackCollected ? 'Yes' : 'No')}
</table>
<h2>Supporting Documents</h2><ul>${docs}</ul>
<h2>Approval History</h2><ul>${trail}</ul>
${completeness ? `<h2>Completeness</h2><p>${completeness.percent}% complete${completeness.missing.length ? ` — missing: ${esc(completeness.missing.join('; '))}` : ''}</p>` : ''}
<script>window.onload=function(){setTimeout(function(){window.print()},250)}</script>
</body></html>`;

  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  return true;
};
