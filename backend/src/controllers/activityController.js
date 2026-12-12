const fs = require('fs');
const { Op, fn, col } = require('sequelize');
const {
  Activity,
  ActivityDocument,
  ActivityReview,
  ActivityLog,
  User,
  Role,
  Department,
  AcademicYear,
  NaacCriterion,
  NaacKeyIndicator,
  NaacMetric,
  ResponsibilityAssignment,
  Notification
} = require('../models');
const {
  STAGES,
  STAGE_META,
  ACTIVITY_STATUSES,
  ACTIVITY_TYPES,
  ACTIVITY_MODES,
  FUNDING_SOURCES,
  PROGRAMMES,
  CLASS_YEARS,
  DOCUMENT_TYPES,
  MAX_UPLOAD_BYTES
} = require('../config/constants');
const { normalizeActivityInput, getCompleteness } = require('../services/activityValidation');
const { saveBase64File, resolveStoredPath, removeStoredFile, removeActivityFolder } = require('../services/fileStorage');
const workflow = require('../services/workflowService');

// ───────────────────────── helpers ─────────────────────────

const LIST_INCLUDE = [
  { model: User, as: 'faculty', attributes: ['id', 'fullName', 'email'] },
  { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
  { model: AcademicYear, as: 'academicYear', attributes: ['id', 'yearName', 'isActive'] },
  { model: NaacCriterion, as: 'criterion', attributes: ['id', 'criterionNumber', 'title'] },
  { model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['id', 'indicatorNumber', 'title'] },
  { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name'] }
];

const roleOf = (user) => (user.role?.name || '').toLowerCase();

const REVIEWER_ROLES = ['iqac sub-incharge', 'iqac coordinator', 'principal'];

const canView = (activity, user) => {
  if (activity.facultyId === user.id) return true;
  const role = roleOf(user);
  if (activity.status === ACTIVITY_STATUSES.DRAFT) return false; // drafts stay private
  if (role === 'hod') return activity.departmentId === user.departmentId;
  return role === 'admin' || REVIEWER_ROLES.includes(role);
};

const isEditable = (activity, user) =>
  activity.facultyId === user.id && activity.stage === STAGES.FACULTY;

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const loadActivity = async (id, include = []) => {
  const n = parseInt(id, 10);
  if (Number.isNaN(n)) return null;
  return Activity.findByPk(n, { include });
};

// Group filters used by the faculty/HOD dashboards and list screens.
const GROUP_WHERE = {
  draft: { status: ACTIVITY_STATUSES.DRAFT },
  pending_hod: { stage: STAGES.HOD },
  in_iqac: { stage: { [Op.in]: [STAGES.IQAC_SUB, STAGES.IQAC_COORD, STAGES.PRINCIPAL] } },
  past_hod: { stage: { [Op.in]: [STAGES.IQAC_SUB, STAGES.IQAC_COORD, STAGES.PRINCIPAL, STAGES.PUBLISHED] } },
  approved: { stage: STAGES.PUBLISHED },
  returned: { status: ACTIVITY_STATUSES.RETURNED },
  submitted: { status: { [Op.ne]: ACTIVITY_STATUSES.DRAFT } }
};

const applyListFilters = (where, q) => {
  if (q.group && GROUP_WHERE[q.group]) Object.assign(where, GROUP_WHERE[q.group]);
  if (q.status) where.status = q.status;
  if (q.academicYearId) where.academicYearId = q.academicYearId;
  if (q.criterionId) where.criterionId = q.criterionId;
  if (q.facultyId) where.facultyId = q.facultyId;
  if (q.search) {
    const like = `%${q.search}%`;
    where[Op.and] = [
      ...(where[Op.and] || []),
      { [Op.or]: [{ title: { [Op.like]: like } }, { activityCode: { [Op.like]: like } }, { activityType: { [Op.like]: like } }] }
    ];
  }
  return where;
};

const paginate = (q, defaultLimit = 10) => {
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || defaultLimit, 1), 100);
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  return { limit, page, offset: (page - 1) * limit };
};

// Validate that the NAAC selection is a consistent Criterion → Key Indicator → Metric chain
// and that a linked responsibility really belongs to this faculty member.
const resolveNaacLinks = async (input, user) => {
  if (input.assignmentId) {
    const assignment = await ResponsibilityAssignment.findByPk(input.assignmentId);
    if (!assignment || assignment.facultyId !== user.id) {
      return { error: 'The selected NAAC responsibility is not assigned to you.' };
    }
    if (!input.criterionId) input.criterionId = assignment.criterionId;
    if (!input.keyIndicatorId && assignment.keyIndicatorId) input.keyIndicatorId = assignment.keyIndicatorId;
    if (!input.metricId && assignment.metricId) input.metricId = assignment.metricId;
  }
  if (input.metricId) {
    const metric = await NaacMetric.findByPk(input.metricId);
    if (!metric) return { error: 'Selected NAAC metric does not exist.' };
    if (input.keyIndicatorId && metric.keyIndicatorId !== input.keyIndicatorId) {
      return { error: 'Selected metric does not belong to the selected key indicator.' };
    }
    input.keyIndicatorId = metric.keyIndicatorId;
  }
  if (input.keyIndicatorId) {
    const ki = await NaacKeyIndicator.findByPk(input.keyIndicatorId);
    if (!ki) return { error: 'Selected key indicator does not exist.' };
    if (input.criterionId && ki.criterionId !== input.criterionId) {
      return { error: 'Selected key indicator does not belong to the selected criterion.' };
    }
    input.criterionId = ki.criterionId;
  }
  if (input.criterionId && !(await NaacCriterion.findByPk(input.criterionId))) {
    return { error: 'Selected NAAC criterion does not exist.' };
  }
  return { input };
};

const stats = async (where) => {
  const rows = await Activity.findAll({
    where,
    attributes: ['stage', 'status', [fn('COUNT', col('id')), 'n']],
    group: ['stage', 'status'],
    raw: true
  });
  const s = { total: 0, drafts: 0, pendingHod: 0, approvedByHod: 0, pendingIqac: 0, approved: 0, returned: 0 };
  for (const r of rows) {
    const n = Number(r.n);
    s.total += n;
    if (r.status === ACTIVITY_STATUSES.DRAFT) s.drafts += n;
    if (r.status === ACTIVITY_STATUSES.RETURNED) s.returned += n;
    if (r.stage === STAGES.HOD) s.pendingHod += n;
    if ([STAGES.IQAC_SUB, STAGES.IQAC_COORD, STAGES.PRINCIPAL].includes(r.stage)) s.pendingIqac += n;
    if ([STAGES.IQAC_SUB, STAGES.IQAC_COORD, STAGES.PRINCIPAL, STAGES.PUBLISHED].includes(r.stage)) s.approvedByHod += n;
    if (r.stage === STAGES.PUBLISHED) s.approved += n;
  }
  return s;
};

const withDaysWaiting = (a) => {
  const j = a.toJSON ? a.toJSON() : a;
  const since = j.submittedAt ? new Date(j.submittedAt) : new Date(j.updatedAt);
  j.daysWaiting = Math.max(0, Math.floor((Date.now() - since.getTime()) / 86400000));
  return j;
};

// ───────────────────────── reference data ─────────────────────────

const getMeta = async (req, res, next) => {
  try {
    const [academicYears, criteria] = await Promise.all([
      AcademicYear.findAll({ order: [['startDate', 'DESC']] }),
      NaacCriterion.findAll({
        order: [['criterionNumber', 'ASC']],
        attributes: ['id', 'criterionNumber', 'title'],
        include: [
          {
            model: NaacKeyIndicator,
            as: 'keyIndicators',
            attributes: ['id', 'criterionId', 'indicatorNumber', 'title'],
            include: [{ model: NaacMetric, as: 'metrics', attributes: ['id', 'keyIndicatorId', 'metricNumber', 'name', 'metricType'] }]
          }
        ]
      })
    ]);

    const myAssignments = await ResponsibilityAssignment.findAll({
      where: { facultyId: req.user.id },
      include: [
        { model: NaacCriterion, as: 'criterion', attributes: ['id', 'criterionNumber', 'title'] },
        { model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['id', 'indicatorNumber', 'title'] },
        { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name'] },
        { model: AcademicYear, as: 'academicYear', attributes: ['id', 'yearName'] }
      ],
      order: [['submissionDeadline', 'ASC']]
    });

    return res.json({
      success: true,
      options: {
        activityTypes: ACTIVITY_TYPES,
        modes: ACTIVITY_MODES,
        fundingSources: FUNDING_SOURCES,
        programmes: PROGRAMMES,
        classYears: CLASS_YEARS,
        documentTypes: DOCUMENT_TYPES,
        maxUploadBytes: MAX_UPLOAD_BYTES,
        stages: Object.entries(STAGE_META).map(([key, m]) => ({ key, label: m.label }))
      },
      academicYears,
      activeAcademicYear: academicYears.find((y) => y.isActive) || null,
      criteria,
      myAssignments
    });
  } catch (error) {
    next(error);
  }
};

// ───────────────────────── faculty: dashboard & lists ─────────────────────────

const getFacultyDashboard = async (req, res, next) => {
  try {
    const where = { facultyId: req.user.id };
    const [summary, recent, returned, assignments, unread] = await Promise.all([
      stats(where),
      Activity.findAll({ where, include: LIST_INCLUDE, order: [['updatedAt', 'DESC']], limit: 6 }),
      Activity.findAll({ where: { ...where, status: ACTIVITY_STATUSES.RETURNED }, include: LIST_INCLUDE, order: [['updatedAt', 'DESC']], limit: 5 }),
      ResponsibilityAssignment.findAll({
        where: { facultyId: req.user.id },
        include: [
          { model: NaacCriterion, as: 'criterion', attributes: ['criterionNumber', 'title'] },
          { model: NaacMetric, as: 'metric', attributes: ['metricNumber', 'name'] }
        ],
        order: [['submissionDeadline', 'ASC']]
      }),
      Notification.count({ where: { userId: req.user.id, isRead: false } })
    ]);

    const today = new Date().toISOString().split('T')[0];
    const assignmentList = assignments.map((a) => {
      const j = a.toJSON();
      j.calculatedStatus = j.status !== 'Completed' && j.submissionDeadline < today ? 'Overdue' : j.status;
      return j;
    });

    return res.json({
      success: true,
      stats: summary,
      unreadNotifications: unread,
      recentActivities: recent,
      returnedActivities: returned,
      assignments: {
        total: assignmentList.length,
        open: assignmentList.filter((a) => a.calculatedStatus !== 'Completed').length,
        overdue: assignmentList.filter((a) => a.calculatedStatus === 'Overdue').length,
        upcoming: assignmentList.filter((a) => a.calculatedStatus !== 'Completed').slice(0, 4)
      }
    });
  } catch (error) {
    next(error);
  }
};

const getMyActivities = async (req, res, next) => {
  try {
    const where = applyListFilters({ facultyId: req.user.id }, req.query);
    const { limit, page, offset } = paginate(req.query);
    const { count, rows } = await Activity.findAndCountAll({
      where,
      include: LIST_INCLUDE,
      order: [['updatedAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });

    const ids = rows.map((r) => r.id);
    const docRows = ids.length
      ? await ActivityDocument.findAll({ where: { activityId: ids }, attributes: ['activityId', 'docType'], raw: true })
      : [];
    const docCounts = docRows.reduce((m, d) => ((m[d.activityId] = (m[d.activityId] || 0) + 1), m), {});

    return res.json({
      success: true,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      activities: rows.map((r) => ({ ...r.toJSON(), documentCount: docCounts[r.id] || 0 }))
    });
  } catch (error) {
    next(error);
  }
};

// ───────────────────────── create / read / update / delete ─────────────────────────

const createActivity = async (req, res, next) => {
  try {
    if (!req.user.departmentId) {
      return fail(res, 400, 'Your account has no department. Please ask the administrator to assign one.');
    }
    const parsed = normalizeActivityInput(req.body);
    if (!parsed.title) return fail(res, 400, 'Activity title is required to save a draft.');

    if (!parsed.academicYearId) {
      const active = await AcademicYear.findOne({ where: { isActive: true } });
      if (!active) return fail(res, 400, 'No active academic year is configured. Please contact the administrator.');
      parsed.academicYearId = active.id;
    } else if (!(await AcademicYear.findByPk(parsed.academicYearId))) {
      return fail(res, 400, 'Selected academic year does not exist.');
    }

    const linked = await resolveNaacLinks(parsed, req.user);
    if (linked.error) return fail(res, 400, linked.error);

    const activity = await Activity.create({
      ...linked.input,
      departmentId: req.user.departmentId,
      facultyId: req.user.id,
      stage: STAGES.FACULTY,
      status: ACTIVITY_STATUSES.DRAFT
    });

    const year = (await AcademicYear.findByPk(activity.academicYearId))?.yearName?.slice(0, 4) || new Date().getFullYear();
    activity.activityCode = `ACT-${year}-${String(activity.id).padStart(4, '0')}`;
    await activity.save();

    await ActivityLog.create({
      userId: req.user.id,
      action: 'Activity Draft Created',
      module: 'Activity Workflow',
      details: `${req.user.fullName} created draft ${activity.activityCode}: ${activity.title}.`
    });

    return res.status(201).json({ success: true, message: 'Draft saved.', activity });
  } catch (error) {
    next(error);
  }
};

const getActivity = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id, [
      ...LIST_INCLUDE,
      { model: ActivityDocument, as: 'documents', attributes: { exclude: ['storagePath'] } },
      {
        model: ActivityReview,
        as: 'reviews',
        include: [{ model: User, as: 'actor', attributes: ['id', 'fullName'] }]
      }
    ]);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (!canView(activity, req.user)) return fail(res, 403, 'You do not have access to this activity.');

    const json = activity.toJSON();
    json.reviews = (json.reviews || []).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    json.documents = (json.documents || []).sort((a, b) => a.id - b.id);

    return res.json({
      success: true,
      activity: json,
      completeness: getCompleteness(activity, json.documents),
      permissions: {
        canEdit: isEditable(activity, req.user),
        canDelete: isEditable(activity, req.user) && activity.status === ACTIVITY_STATUSES.DRAFT && json.reviews.length === 0,
        canSubmit: isEditable(activity, req.user),
        canReview: workflow.canReview(activity, req.user)
      }
    });
  } catch (error) {
    next(error);
  }
};

const updateActivity = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (activity.facultyId !== req.user.id) return fail(res, 403, 'You can only edit your own activities.');
    if (!isEditable(activity, req.user)) {
      return fail(res, 409, 'This activity is under review and can no longer be edited.');
    }

    const parsed = normalizeActivityInput(req.body);
    if (parsed.title === null) return fail(res, 400, 'Activity title cannot be empty.');
    if (parsed.academicYearId === null) delete parsed.academicYearId;
    if (parsed.academicYearId && !(await AcademicYear.findByPk(parsed.academicYearId))) {
      return fail(res, 400, 'Selected academic year does not exist.');
    }

    // Resolve NAAC links against the merged state so partial updates stay consistent.
    const merged = {
      criterionId: parsed.criterionId !== undefined ? parsed.criterionId : activity.criterionId,
      keyIndicatorId: parsed.keyIndicatorId !== undefined ? parsed.keyIndicatorId : activity.keyIndicatorId,
      metricId: parsed.metricId !== undefined ? parsed.metricId : activity.metricId,
      assignmentId: parsed.assignmentId !== undefined ? parsed.assignmentId : activity.assignmentId
    };
    const linked = await resolveNaacLinks(merged, req.user);
    if (linked.error) return fail(res, 400, linked.error);
    Object.assign(parsed, linked.input);

    await activity.update(parsed);
    return res.json({ success: true, message: 'Changes saved.', activity });
  } catch (error) {
    next(error);
  }
};

const deleteActivity = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (activity.facultyId !== req.user.id) return fail(res, 403, 'You can only delete your own activities.');
    const reviewCount = await ActivityReview.count({ where: { activityId: activity.id } });
    if (activity.status !== ACTIVITY_STATUSES.DRAFT || reviewCount > 0) {
      return fail(res, 409, 'Only drafts that were never submitted can be deleted.');
    }
    await ActivityDocument.destroy({ where: { activityId: activity.id } });
    removeActivityFolder(activity.id);
    await activity.destroy();
    await ActivityLog.create({
      userId: req.user.id,
      action: 'Activity Draft Deleted',
      module: 'Activity Workflow',
      details: `${req.user.fullName} deleted draft ${activity.activityCode || `#${activity.id}`}: ${activity.title}.`
    });
    return res.json({ success: true, message: 'Draft deleted.' });
  } catch (error) {
    next(error);
  }
};

// ───────────────────────── documents ─────────────────────────

const uploadDocument = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (!isEditable(activity, req.user)) {
      return fail(res, 403, 'Documents can only be changed while the activity is a draft or has been returned.');
    }
    const { docType, fileName, mimeType, data } = req.body || {};
    const def = DOCUMENT_TYPES.find((d) => d.key === docType);
    if (!def) return fail(res, 400, 'Unknown document type.');

    const existing = await ActivityDocument.findAll({ where: { activityId: activity.id, docType } });
    if (def.multiple && existing.length >= (def.max || 10)) {
      return fail(res, 400, `You can upload at most ${def.max || 10} files for ${docType}.`);
    }

    const meta = saveBase64File({ activityId: activity.id, docType, fileName, mimeType, data });

    // Single-file types replace the previous upload.
    if (!def.multiple) {
      for (const old of existing) {
        removeStoredFile(old.storagePath);
        await old.destroy();
      }
    }
    const doc = await ActivityDocument.create({ ...meta, activityId: activity.id, uploadedById: req.user.id });
    const { storagePath, ...safe } = doc.toJSON();
    return res.status(201).json({ success: true, message: `${docType} uploaded.`, document: safe });
  } catch (error) {
    next(error);
  }
};

const deleteDocument = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (!isEditable(activity, req.user)) {
      return fail(res, 403, 'Documents can only be changed while the activity is a draft or has been returned.');
    }
    const doc = await ActivityDocument.findOne({ where: { id: req.params.docId, activityId: activity.id } });
    if (!doc) return fail(res, 404, 'Document not found.');
    removeStoredFile(doc.storagePath);
    await doc.destroy();
    return res.json({ success: true, message: 'Document removed.' });
  } catch (error) {
    next(error);
  }
};

const downloadDocument = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (!canView(activity, req.user)) return fail(res, 403, 'You do not have access to this activity.');
    const doc = await ActivityDocument.findOne({ where: { id: req.params.docId, activityId: activity.id } });
    if (!doc) return fail(res, 404, 'Document not found.');

    const full = resolveStoredPath(doc.storagePath);
    if (!full || !fs.existsSync(full)) return fail(res, 404, 'The stored file is missing.');

    const inline = req.query.inline === '1' && doc.mimeType.startsWith('image/');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`
    );
    return fs.createReadStream(full).pipe(res);
  } catch (error) {
    next(error);
  }
};

// ───────────────────────── workflow actions ─────────────────────────

const submitActivity = async (req, res, next) => {
  try {
    const activity = await loadActivity(req.params.id, [{ model: ActivityDocument, as: 'documents' }]);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (activity.facultyId !== req.user.id) return fail(res, 403, 'You can only submit your own activities.');
    if (!isEditable(activity, req.user)) return fail(res, 409, 'This activity has already been submitted.');

    const check = getCompleteness(activity, activity.documents);
    if (!check.complete) {
      return res.status(400).json({
        success: false,
        message: `Please complete the following before submitting: ${check.missing.join('; ')}.`,
        missing: check.missing
      });
    }
    await workflow.submitActivity(activity, req.user);
    return res.json({ success: true, message: 'Submitted to your HOD for approval.', activity });
  } catch (error) {
    next(error);
  }
};

// Generic reviewer action. Used by the HOD today; the IQAC / Principal screens reuse it.
const reviewActivity = async (req, res, next) => {
  try {
    const { action, remarks } = req.body || {};
    const activity = await loadActivity(req.params.id, [{ model: ActivityDocument, as: 'documents' }]);
    if (!activity) return fail(res, 404, 'Activity not found.');
    if (!workflow.canReview(activity, req.user)) {
      return fail(res, 403, 'This activity is not waiting for your review.');
    }
    if (action === 'forward') {
      const check = getCompleteness(activity, activity.documents);
      if (!check.complete) {
        return fail(res, 400, `This activity is incomplete (${check.missing.join('; ')}). Return it to the faculty instead.`);
      }
    }
    await workflow.reviewActivity(activity, req.user, action, remarks);
    const message =
      action === 'forward'
        ? activity.stage === STAGES.PUBLISHED
          ? 'Activity approved and published.'
          : `Forwarded to ${STAGE_META[activity.stage].label}.`
        : `Returned to ${STAGE_META[activity.stage].label} with your remarks.`;
    return res.json({ success: true, message, activity });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  // shared helpers for the HOD controller
  LIST_INCLUDE,
  applyListFilters,
  paginate,
  stats,
  withDaysWaiting,
  // handlers
  getMeta,
  getFacultyDashboard,
  getMyActivities,
  createActivity,
  getActivity,
  updateActivity,
  deleteActivity,
  uploadDocument,
  deleteDocument,
  downloadDocument,
  submitActivity,
  reviewActivity
};
