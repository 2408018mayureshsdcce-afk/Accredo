const { AcademicYear } = require('../models');
const { FALLBACK_ACADEMIC_YEAR } = require('../config/constants');

const httpError = (message, status = 400) => {
  const e = new Error(message);
  e.status = status;
  return e;
};

// KMI submissions, metric reports and repository rows are stamped with the active cycle's name.
const activeYearName = async () => {
  const y = await AcademicYear.findOne({ where: { isActive: true } });
  return y ? y.yearName : FALLBACK_ACADEMIC_YEAR;
};

const humanSize = (bytes) => {
  const n = Number(bytes) || 0;
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
};

const paging = (q, def = 10) => {
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || def, 1), 100);
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  return { limit, page, offset: (page - 1) * limit };
};

// Same "evidenceFiles" shape the Sub-Incharge screens always used, now backed by Cloudinary metadata.
const evidenceDto = (rows = []) =>
  rows
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((e) => ({
      id: e.id,
      name: e.fileName,
      type: e.mimeType,
      size: humanSize(e.sizeBytes),
      sizeBytes: e.sizeBytes,
      secureUrl: e.secureUrl || null,
      publicId: e.publicId || null,
      resourceType: e.resourceType || 'raw',
      deliveryType: e.deliveryType || 'authenticated',
      isConfidential: e.isConfidential !== false,
      category: e.category || 'KMI Evidence',
      uploaderRole: e.uploaderRole || 'Faculty',
      uploadedById: e.uploadedById || null,
      uploadedAt: e.uploadedAt || e.createdAt || null,
      downloadUrl: `/kmi/evidence/${e.id}`
    }));

/** Turn a KmiSubmission (with `evidence` included) into plain JSON with `evidenceFiles`. */
const kmiJson = (submission) => {
  if (!submission) return submission;
  const j = submission.toJSON ? submission.toJSON() : { ...submission };
  j.evidenceFiles = evidenceDto(j.evidence || []);
  delete j.evidence;
  return j;
};

module.exports = { httpError, activeYearName, humanSize, paging, evidenceDto, kmiJson };
