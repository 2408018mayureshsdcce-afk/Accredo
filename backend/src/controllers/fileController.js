const {
  Activity,
  NaacMetric,
  NaacKeyIndicator
} = require('../models');
const {
  DOCUMENT_TYPES,
  KMI_EVIDENCE,
  STAGES,
  ROLE_NAMES
} = require('../config/constants');
const { generateSignedUploadParams } = require('../services/cloudinaryStorage');
const kmiService = require('../services/kmiService');

/**
 * POST /api/files/sign
 * Server-side signed upload endpoint. Validates role, resource ownership, file type (PDF, images, DOCX, XLSX),
 * and size (<= 10 MB), then returns a Cloudinary signature without exposing CLOUDINARY_API_SECRET.
 */
const signUpload = async (req, res, next) => {
  try {
    const {
      targetType, // 'activity' | 'kmi'
      activityId,
      docType,
      metricId,
      kmiSubmissionId,
      fileName,
      mimeType,
      sizeBytes,
      isConfidential
    } = req.body || {};

    const roleName = req.user.role?.name || '';
    if (![ROLE_NAMES.FACULTY, ROLE_NAMES.ADMIN].includes(roleName)) {
      return res.status(403).json({
        success: false,
        message: 'Only permitted roles (Faculty or Admin) can request upload signatures.'
      });
    }

    if (targetType === 'activity') {
      const activity = await Activity.findByPk(parseInt(activityId, 10));
      if (!activity) {
        return res.status(404).json({ success: false, message: 'Activity not found.' });
      }
      const isOwnerEditable = activity.facultyId === req.user.id && activity.stage === STAGES.FACULTY;
      const isAdmin = roleName === ROLE_NAMES.ADMIN;
      if (!isOwnerEditable && !isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to upload documents to this activity.'
        });
      }

      const def = DOCUMENT_TYPES.find((d) => d.key === docType);
      if (!def) {
        return res.status(400).json({ success: false, message: 'Unknown document category.' });
      }

      const confidential = typeof isConfidential === 'boolean' ? isConfidential : Boolean(def.confidential);
      const signed = generateSignedUploadParams({
        subFolder: `activities/${activity.id}`,
        fileName,
        mimeType,
        sizeBytes,
        isConfidential: confidential,
        allowedGroups: def.accept,
        hint: def.hint
      });

      return res.json({
        success: true,
        category: def.key,
        isConfidential: confidential,
        ...signed
      });
    }

    if (targetType === 'kmi') {
      if (roleName === ROLE_NAMES.FACULTY && metricId) {
        const metric = await NaacMetric.findByPk(parseInt(metricId, 10), {
          include: [{ model: NaacKeyIndicator, as: 'keyIndicator' }]
        });
        if (!metric) {
          return res.status(404).json({ success: false, message: 'Selected metric does not exist.' });
        }
        const assignment = await kmiService.findAssignment(req.user, metric);
        if (!assignment) {
          return res.status(403).json({
            success: false,
            message: 'This metric is not assigned to you as a KMI responsibility.'
          });
        }
      }

      const subFolder = kmiSubmissionId ? `kmi/${parseInt(kmiSubmissionId, 10)}` : `kmi/user-${req.user.id}`;
      const signed = generateSignedUploadParams({
        subFolder,
        fileName,
        mimeType,
        sizeBytes,
        isConfidential: true, // All KMI evidence uses authenticated delivery
        allowedGroups: KMI_EVIDENCE.accept,
        hint: KMI_EVIDENCE.hint
      });

      return res.json({
        success: true,
        category: 'KMI Evidence',
        isConfidential: true,
        ...signed
      });
    }

    return res.status(400).json({
      success: false,
      message: 'targetType must be either "activity" or "kmi".'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { signUpload };
