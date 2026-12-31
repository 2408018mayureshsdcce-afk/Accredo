const { Op } = require('sequelize');
const {
  sequelize, KmiSubmission, KmiEvidence, IqacReviewHistory, ResponsibilityAssignment,
  NaacMetric, NaacKeyIndicator, NaacCriterion, Department, User, SubInchargeVerification
} = require('../models');
const { KMI_STATUSES, NOTIFICATION_TYPES, KMI_EVIDENCE, ROLE_NAMES } = require('../config/constants');
const cloudinaryStorage = require('./cloudinaryStorage');
const { removeStoredFile } = require('./fileStorage');
const { subInchargesForCriterion, notify } = require('./notificationService');
const { httpError, activeYearName, kmiJson, paging } = require('./common');

const FULL_INCLUDE = [
  { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
  { model: User, as: 'facultyIncharge', attributes: ['id', 'fullName', 'email', 'contactNumber'] },
  { model: KmiEvidence, as: 'evidence' },
  {
    model: NaacMetric,
    as: 'metric',
    include: [{ model: NaacKeyIndicator, as: 'keyIndicator', include: [{ model: NaacCriterion, as: 'criterion' }] }]
  },
  { model: SubInchargeVerification, as: 'verifications', include: [{ model: User, as: 'verifier', attributes: ['id', 'fullName'] }] }
];

const history = (kmi, userId, prev, next, action, remarks, transaction) =>
  IqacReviewHistory.create(
    { entityType: 'KmiSubmission', entityId: kmi.id, performedById: userId, previousStatus: prev, newStatus: next, action, remarks },
    { transaction }
  );

/** Is `metric` one the user may submit for? (their assigned metric, a sub-metric of it, or any metric under an assigned KI) */
const findAssignment = (user, metric) =>
  ResponsibilityAssignment.findOne({
    where: {
      facultyId: user.id,
      responsibilityType: 'Key Metric Indicator',
      [Op.or]: [
        { metricId: { [Op.in]: [metric.id, metric.parentMetricId || -1] } },
        { metricId: null, keyIndicatorId: metric.keyIndicatorId }
      ]
    },
    order: [['submissionDeadline', 'ASC']]
  });

/** KMI responsibilities of this faculty member + the metrics (and sub-metrics) they can submit for. */
const getMeta = async (user) => {
  const assignments = await ResponsibilityAssignment.findAll({
    where: { facultyId: user.id, responsibilityType: 'Key Metric Indicator' },
    include: [
      { model: NaacCriterion, as: 'criterion', attributes: ['id', 'criterionNumber', 'title'] },
      { model: NaacKeyIndicator, as: 'keyIndicator', attributes: ['id', 'indicatorNumber', 'title'] },
      { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name', 'metricType', 'parentMetricId'] }
    ],
    order: [['submissionDeadline', 'ASC']]
  });
  const out = [];
  for (const a of assignments) {
    let metrics;
    if (a.metricId) {
      const main = a.metric.parentMetricId ? await NaacMetric.findByPk(a.metric.parentMetricId) : a.metric;
      const subs = await NaacMetric.findAll({ where: { parentMetricId: main.id }, order: [['metricNumber', 'ASC']] });
      metrics = a.metric.parentMetricId ? [a.metric] : subs.length ? subs : [a.metric];
    } else {
      metrics = await NaacMetric.findAll({ where: { keyIndicatorId: a.keyIndicatorId }, order: [['metricNumber', 'ASC']] });
    }
    out.push({
      ...a.toJSON(),
      submittableMetrics: metrics.map((m) => ({ id: m.id, metricNumber: m.metricNumber, name: m.name, metricType: m.metricType }))
    });
  }
  return { assignments: out, maxFiles: KMI_EVIDENCE.max, hint: KMI_EVIDENCE.hint };
};

const listMine = async (user, q) => {
  const where = { facultyInchargeId: user.id };
  if (q.status) where.status = q.status;
  const { limit, page, offset } = paging(q, 20);
  const { count, rows } = await KmiSubmission.findAndCountAll({
    where,
    include: [
      { model: KmiEvidence, as: 'evidence' },
      { model: NaacMetric, as: 'metric', attributes: ['id', 'metricNumber', 'name', 'metricType', 'parentMetricId'] }
    ],
    order: [['updatedAt', 'DESC']],
    limit,
    offset,
    distinct: true
  });
  return { totalCount: count, totalPages: Math.ceil(count / limit), currentPage: page, submissions: rows.map(kmiJson) };
};

const getOne = async (user, id) => {
  const kmi = await KmiSubmission.findByPk(id, { include: FULL_INCLUDE });
  if (!kmi) throw httpError('KMI submission not found.', 404);
  if (kmi.facultyInchargeId !== user.id) throw httpError('You can only view your own KMI submissions.', 403);
  const trail = await IqacReviewHistory.findAll({
    where: { entityType: 'KmiSubmission', entityId: kmi.id },
    include: [{ model: User, as: 'performedBy', attributes: ['id', 'fullName'] }],
    order: [['timestamp', 'ASC']]
  });
  return { ...kmiJson(kmi), history: trail };
};

const cleanFiles = (files) => (Array.isArray(files) ? files : []);

const MAX_COMBINED_BYTES = 40 * 1024 * 1024;
const validateBody = (metric, body, existingFileCount, newFileCount, newFiles = []) => {
  const rawBytes = newFiles.reduce((t, f) => {
    if (f.cloudinaryUpload?.sizeBytes) return t + Number(f.cloudinaryUpload.sizeBytes);
    return t + Math.floor(String(f.data || '').length * 0.75);
  }, 0);
  if (rawBytes > MAX_COMBINED_BYTES) {
    throw httpError('The files in one submission may total at most 40 MB. Upload the rest after resubmitting.');
  }
  const title = String(body.submissionTitle || '').trim();
  if (!title) throw httpError('A title for this submission is required.');
  const quant = metric.metricType?.includes('Quantitative');
  let value = null;
  if (body.quantitativeValue !== undefined && body.quantitativeValue !== null && body.quantitativeValue !== '') {
    value = Number(body.quantitativeValue);
    if (!Number.isFinite(value) || value < 0) throw httpError('Quantitative value must be a non-negative number.');
  } else if (quant) {
    throw httpError(`Metric ${metric.metricNumber} is quantitative: enter the reported value.`);
  }
  if (!String(body.qualitativeNarrative || '').trim()) throw httpError('A short narrative describing the data is required.');
  if (existingFileCount + newFileCount < 1) throw httpError('Attach at least one evidence file.');
  if (existingFileCount + newFileCount > KMI_EVIDENCE.max) throw httpError(`At most ${KMI_EVIDENCE.max} evidence files are allowed.`);
  return { title, value };
};

/**
 * Validate & upload all KMI evidence files to Cloudinary (authenticated delivery).
 * Returns uploaded metadata array; rolls back any already-uploaded files if a later file fails.
 */
const uploadEvidenceFiles = async (subFolder, files) => {
  const uploaded = [];
  try {
    for (const f of files) {
      let meta;
      if (f.cloudinaryUpload && f.cloudinaryUpload.publicId && f.cloudinaryUpload.secureUrl) {
        meta = cloudinaryStorage.verifyDirectUploadResult({
          publicId: f.cloudinaryUpload.publicId,
          version: f.cloudinaryUpload.version,
          signature: f.cloudinaryUpload.signature,
          secureUrl: f.cloudinaryUpload.secureUrl,
          resourceType: f.cloudinaryUpload.resourceType,
          deliveryType: f.cloudinaryUpload.deliveryType || 'authenticated',
          bytes: f.cloudinaryUpload.sizeBytes ?? f.cloudinaryUpload.bytes,
          fileName: f.fileName || f.cloudinaryUpload.fileName,
          mimeType: f.mimeType || f.cloudinaryUpload.mimeType,
          allowedGroups: KMI_EVIDENCE.accept,
          hint: KMI_EVIDENCE.hint
        });
      } else {
        const buffer = cloudinaryStorage.decodeAndValidateBase64({
          fileName: f.fileName,
          mimeType: f.mimeType,
          data: f.data,
          allowedGroups: KMI_EVIDENCE.accept,
          hint: KMI_EVIDENCE.hint
        });
        meta = await cloudinaryStorage.uploadBufferSigned({
          buffer,
          subFolder,
          fileName: f.fileName,
          mimeType: f.mimeType,
          isConfidential: true,
          allowedGroups: KMI_EVIDENCE.accept,
          hint: KMI_EVIDENCE.hint
        });
      }
      uploaded.push(meta);
    }
    return uploaded;
  } catch (err) {
    await Promise.allSettled(uploaded.map((m) => cloudinaryStorage.deleteAsset(m)));
    throw err;
  }
};

const persistEvidenceRows = async (kmiId, user, uploaded, transaction) => {
  const roleName = user.role?.name || 'Faculty';
  for (const m of uploaded) {
    await KmiEvidence.create(
      {
        kmiSubmissionId: kmiId,
        category: 'KMI Evidence',
        fileName: m.fileName,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        secureUrl: m.secureUrl,
        publicId: m.publicId,
        resourceType: m.resourceType,
        deliveryType: m.deliveryType,
        isConfidential: true,
        uploadedById: user.id,
        uploaderRole: roleName,
        uploadedAt: m.uploadedAt || new Date(),
        storagePath: m.publicId
      },
      { transaction }
    );
  }
};

const tellSubIncharges = async (kmi, metric, user, title, message) => {
  const recipients = await subInchargesForCriterion(metric.keyIndicator?.criterionId, null);
  await notify(recipients, {
    type: NOTIFICATION_TYPES.KMI_SUBMISSION, title, message, senderId: user.id, entityType: 'KmiSubmission', entityId: kmi.id
  });
};

const create = async (user, body) => {
  const metric = await NaacMetric.findByPk(body.metricId, { include: [{ model: NaacKeyIndicator, as: 'keyIndicator' }] });
  if (!metric) throw httpError('Selected metric does not exist.', 404);
  const assignment = await findAssignment(user, metric);
  if (!assignment) throw httpError('This metric is not assigned to you as a KMI responsibility.', 403);
  if (!user.departmentId) throw httpError('Your account has no department. Please ask the administrator to assign one.');

  const files = cleanFiles(body.files);
  const { title, value } = validateBody(metric, body, 0, files.length, files);
  const year = await activeYearName();

  // Upload to Cloudinary first (all validated), then write to DB; rollback Cloudinary assets on DB failure.
  const uploaded = await uploadEvidenceFiles(`kmi/metric-${metric.id}`, files);

  let kmi;
  try {
    kmi = await sequelize.transaction(async (transaction) => {
      const created = await KmiSubmission.create({
        academicYear: year,
        departmentId: user.departmentId,
        facultyInchargeId: user.id,
        assignmentId: assignment.id,
        metricId: metric.id,
        subMetricNumber: metric.metricNumber,
        submissionTitle: title,
        quantitativeValue: value,
        qualitativeNarrative: String(body.qualitativeNarrative).trim(),
        evidenceSummary: String(body.evidenceSummary || '').trim(),
        facultyRemarks: String(body.facultyRemarks || '').trim(),
        status: KMI_STATUSES.RECEIVED,
        submittedAt: new Date()
      }, { transaction });
      await persistEvidenceRows(created.id, user, uploaded, transaction);
      await history(created, user.id, 'Draft', KMI_STATUSES.RECEIVED, 'Faculty Submitted KMI Data',
        created.facultyRemarks || 'Faculty submitted KMI data and evidence for Sub-Incharge verification.', transaction);
      if (assignment.status === 'Assigned') { assignment.status = 'In Progress'; await assignment.save({ transaction }); }
      return created;
    });
  } catch (dbErr) {
    await Promise.allSettled(uploaded.map((m) => cloudinaryStorage.deleteAsset(m)));
    throw dbErr;
  }

  await tellSubIncharges(kmi, metric, user, `New KMI data received: ${metric.metricNumber}`,
    `${user.fullName} submitted "${kmi.submissionTitle}" for verification.`);
  return getOne(user, kmi.id);
};

/** Faculty fixes a submission the Sub-Incharge sent back, and resubmits it. */
const resubmit = async (user, id, body) => {
  const kmi = await KmiSubmission.findByPk(id, { include: [{ model: KmiEvidence, as: 'evidence' }] });
  if (!kmi) throw httpError('KMI submission not found.', 404);
  if (kmi.facultyInchargeId !== user.id) throw httpError('You can only change your own KMI submissions.', 403);
  if (kmi.status !== KMI_STATUSES.NEEDS_CORRECTION) {
    throw httpError('Only submissions marked "Needs Correction" can be edited and resubmitted.', 409);
  }
  const metric = await NaacMetric.findByPk(kmi.metricId, { include: [{ model: NaacKeyIndicator, as: 'keyIndicator' }] });

  const removeIds = new Set((Array.isArray(body.removeEvidenceIds) ? body.removeEvidenceIds : []).map(Number));
  const toRemove = kmi.evidence.filter((x) => removeIds.has(x.id));
  const kept = kmi.evidence.filter((e) => !removeIds.has(e.id));
  const files = cleanFiles(body.files);
  const merged = { ...kmi.toJSON(), ...body };
  const { title, value } = validateBody(metric, merged, kept.length, files.length, files);

  const uploaded = await uploadEvidenceFiles(`kmi/${kmi.id}`, files);

  const prev = kmi.status;
  try {
    await sequelize.transaction(async (transaction) => {
      for (const e of toRemove) {
        await e.destroy({ transaction });
      }
      await persistEvidenceRows(kmi.id, user, uploaded, transaction);
      kmi.submissionTitle = title;
      kmi.quantitativeValue = value;
      kmi.qualitativeNarrative = String(merged.qualitativeNarrative).trim();
      kmi.evidenceSummary = String(merged.evidenceSummary || '').trim();
      kmi.facultyRemarks = String(body.facultyRemarks ?? kmi.facultyRemarks ?? '').trim();
      kmi.status = KMI_STATUSES.RECEIVED;
      kmi.submittedAt = new Date();
      await kmi.save({ transaction });
      await history(kmi, user.id, prev, KMI_STATUSES.RECEIVED, 'Faculty Resubmitted Corrected KMI',
        kmi.facultyRemarks || 'Faculty updated the KMI data and resubmitted it for verification.', transaction);
    });
  } catch (dbErr) {
    await Promise.allSettled(uploaded.map((m) => cloudinaryStorage.deleteAsset(m)));
    throw dbErr;
  }

  // Delete removed old evidence files from Cloudinary after transaction commit.
  await Promise.allSettled(
    toRemove.map((e) =>
      e.publicId
        ? cloudinaryStorage.deleteAsset({
            publicId: e.publicId,
            resourceType: e.resourceType,
            deliveryType: e.deliveryType
          })
        : e.storagePath
          ? removeStoredFile(e.storagePath)
          : null
    )
  );

  await tellSubIncharges(kmi, metric, user, `Corrected KMI resubmitted: ${kmi.subMetricNumber}`,
    `${user.fullName} resubmitted "${kmi.submissionTitle}" for re-verification.`);
  return getOne(user, kmi.id);
};

const assertEvidenceAccess = async (user, evidenceId) => {
  const ev = await KmiEvidence.findByPk(evidenceId, { include: [{ model: KmiSubmission, as: 'kmiSubmission' }] });
  if (!ev) throw httpError('Evidence file not found.', 404);
  const role = user.role?.name;
  const isOwner = ev.kmiSubmission.facultyInchargeId === user.id;
  const isPermitted = role === ROLE_NAMES.IQAC_SUB || role === ROLE_NAMES.IQAC_COORDINATOR || role === ROLE_NAMES.ADMIN;
  if (!isOwner && !isPermitted) throw httpError('You do not have access to this file.', 403);
  return ev;
};

/** Role-checked access to one evidence file. Returns { evidence, buffer }. */
const evidenceForDownload = async (user, evidenceId) => {
  const ev = await assertEvidenceAccess(user, evidenceId);
  const buffer = await cloudinaryStorage.readAssetBuffer({
    secureUrl: ev.secureUrl,
    publicId: ev.publicId,
    resourceType: ev.resourceType,
    deliveryType: ev.deliveryType,
    storagePath: ev.storagePath,
    fileName: ev.fileName
  });
  return { evidence: ev, buffer };
};

const evidenceAccessUrl = async (user, evidenceId, inline = false) => {
  const ev = await assertEvidenceAccess(user, evidenceId);
  const url = cloudinaryStorage.getDeliveryUrl({
    secureUrl: ev.secureUrl,
    publicId: ev.publicId,
    resourceType: ev.resourceType,
    deliveryType: ev.deliveryType,
    fileName: ev.fileName,
    inline
  });
  return {
    fileName: ev.fileName,
    mimeType: ev.mimeType,
    isConfidential: ev.isConfidential,
    deliveryType: ev.deliveryType,
    url
  };
};

module.exports = {
  FULL_INCLUDE,
  getMeta,
  listMine,
  getOne,
  create,
  resubmit,
  evidenceForDownload,
  evidenceAccessUrl,
  findAssignment
};
