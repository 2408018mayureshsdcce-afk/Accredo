const { DOCUMENT_TYPES } = require('../config/constants');

// Fields a client is allowed to set. Anything else in the request body is ignored,
// so ownership / workflow columns can never be tampered with through a form post.
const TEXT_FIELDS = [
  'title', 'activityType', 'mode', 'venue',
  'coordinatorName', 'coordinatorDesignation', 'coordinatorEmail', 'coordinatorPhone',
  'coCoordinators', 'resourcePerson', 'resourcePersonOrg', 'collaboratingAgency',
  'objectives', 'description', 'outcomes', 'fundingSource',
  'programme', 'classYear', 'studentCoordinators'
];
const DATE_FIELDS = ['startDate', 'endDate'];
const FLOAT_FIELDS = ['durationHours', 'budgetAmount'];
const INT_FIELDS = ['totalParticipants', 'maleParticipants', 'femaleParticipants', 'externalParticipants'];
const ID_FIELDS = ['academicYearId', 'criterionId', 'keyIndicatorId', 'metricId', 'assignmentId'];

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

const normalizeActivityInput = (body = {}) => {
  const out = {};
  for (const f of TEXT_FIELDS) {
    if (body[f] !== undefined) out[f] = isBlank(body[f]) ? null : String(body[f]).trim();
  }
  for (const f of DATE_FIELDS) {
    if (body[f] !== undefined) out[f] = isBlank(body[f]) ? null : String(body[f]).slice(0, 10);
  }
  for (const f of FLOAT_FIELDS) {
    if (body[f] !== undefined) {
      const n = parseFloat(body[f]);
      out[f] = isBlank(body[f]) || Number.isNaN(n) ? null : Math.max(0, n);
    }
  }
  for (const f of INT_FIELDS) {
    if (body[f] !== undefined) {
      const n = parseInt(body[f], 10);
      out[f] = isBlank(body[f]) || Number.isNaN(n) ? null : Math.max(0, n);
    }
  }
  for (const f of ID_FIELDS) {
    if (body[f] !== undefined) {
      const n = parseInt(body[f], 10);
      out[f] = isBlank(body[f]) || Number.isNaN(n) ? null : n;
    }
  }
  if (body.feedbackCollected !== undefined) out.feedbackCollected = Boolean(body.feedbackCollected);
  return out;
};

/**
 * Completeness checklist. The faculty sees it before submitting; the HOD sees the same
 * list while reviewing ("check the completeness" in the notes). The server also uses it
 * to refuse incomplete submissions.
 */
const getCompleteness = (activity, documents = []) => {
  const a = activity.toJSON ? activity.toJSON() : activity;
  const has = (v) => !isBlank(v);
  const docCount = (type) => documents.filter((d) => d.docType === type).length;

  const items = [
    { key: 'basic', group: 'Basic Details', label: 'Title, type, mode, venue and dates',
      ok: has(a.title) && has(a.activityType) && has(a.mode) && has(a.venue) && has(a.startDate) && has(a.endDate) },
    { key: 'dates', group: 'Basic Details', label: 'End date is not before start date',
      ok: has(a.startDate) && has(a.endDate) && a.endDate >= a.startDate },
    { key: 'naac', group: 'Basic Details', label: 'Mapped to a NAAC criterion',
      ok: Boolean(a.criterionId) },
    { key: 'coordinator', group: 'Coordinator Details', label: 'Coordinator name and contact',
      ok: has(a.coordinatorName) && (has(a.coordinatorEmail) || has(a.coordinatorPhone)) },
    { key: 'activity', group: 'Activity Details', label: 'Objectives and description',
      ok: has(a.objectives) && has(a.description) },
    { key: 'students', group: 'Student Details', label: 'Programme, class and participant count',
      ok: has(a.programme) && has(a.classYear) && Number(a.totalParticipants) > 0 },
    { key: 'headcount', group: 'Student Details', label: 'Male + female participants do not exceed total',
      ok: (Number(a.maleParticipants) || 0) + (Number(a.femaleParticipants) || 0) <= (Number(a.totalParticipants) || 0) }
  ];

  for (const t of DOCUMENT_TYPES.filter((d) => d.required)) {
    items.push({
      key: `doc:${t.key}`,
      group: 'Supporting Documents',
      label: t.multiple ? `${t.key} (at least one)` : t.key,
      ok: docCount(t.key) >= 1
    });
  }

  const done = items.filter((i) => i.ok).length;
  return {
    items,
    complete: done === items.length,
    percent: Math.round((done / items.length) * 100),
    missing: items.filter((i) => !i.ok).map((i) => i.label)
  };
};

module.exports = { normalizeActivityInput, getCompleteness, isBlank };
