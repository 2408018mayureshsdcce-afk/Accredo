const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v2: cloudinary } = require('cloudinary');
const { MIME_GROUPS, ALL_ALLOWED_MIMES, MAX_UPLOAD_BYTES } = require('../config/constants');

/**
 * Cloudinary File Storage Service
 * - Uses signed uploads only; CLOUDINARY_API_SECRET stays strictly on the server.
 * - Validates MIME types (PDF, JPG/PNG/WEBP, DOCX, XLSX), file extensions, magic bytes, and 10 MB cap.
 * - Supports authenticated delivery for confidential files via time-limited signed URLs.
 * - Provides atomic destroy() rollback whenever database persistence fails.
 */

const BASE_FOLDER = (process.env.CLOUDINARY_FOLDER || 'accredo').replace(/^\/+|\/+$/g, '');
const SIGNED_URL_TTL_SECONDS = parseInt(process.env.CLOUDINARY_SIGNED_URL_TTL || '300', 10);

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

const isMockMode = () => {
  if (isCloudinaryConfigured()) return false;
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.CLOUDINARY_MOCK_MODE === 'true' || !isCloudinaryConfigured();
};

const configureCloudinary = () => {
  if (!isCloudinaryConfigured()) return false;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
  return true;
};

// Local mock store used ONLY in non-production automated tests when Cloudinary credentials are not provided.
const MOCK_STORE_ROOT = path.resolve(
  process.env.CLOUDINARY_MOCK_DIR || path.join(__dirname, '../../.cloudinary_mock')
);
const mockDeletedPublicIds = [];

const fail = (message, status = 400) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

const startsWith = (buf, bytes) => buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);

const EXT_FOR_MIME = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
};

/** Verify real file magic bytes match the declared MIME type. */
const signatureMatches = (mime, buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return false;
  if (mime === 'application/pdf') return startsWith(buf, [0x25, 0x50, 0x44, 0x46]); // %PDF
  if (mime === 'image/png') return startsWith(buf, [0x89, 0x50, 0x4e, 0x47]);
  if (mime === 'image/jpeg') return startsWith(buf, [0xff, 0xd8, 0xff]);
  if (mime === 'image/webp') {
    return buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return startsWith(buf, [0x50, 0x4b]); // PK zip container (OOXML)
  }
  return false;
};

const safeFileName = (name) =>
  String(name || 'file')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .slice(-120);

const resourceTypeForMime = (mimeType) =>
  String(mimeType || '').startsWith('image/') ? 'image' : 'raw';

const allowedMimesFromGroups = (groups) => {
  if (!Array.isArray(groups) || groups.length === 0) return ALL_ALLOWED_MIMES;
  return groups.flatMap((g) => MIME_GROUPS[g] || []);
};

/** Server-side validation of file metadata (before signing or uploading). */
const validateFileMeta = ({ fileName, mimeType, sizeBytes, allowedGroups, hint }) => {
  if (!fileName || !mimeType) throw fail('File name and MIME type are required.');
  const allowed = allowedMimesFromGroups(allowedGroups);
  if (!allowed.includes(mimeType)) {
    throw fail(
      hint
        ? `Unsupported file type. Allowed formats: ${hint}.`
        : 'Unsupported file type. Allowed formats: PDF, JPG/PNG/WEBP, DOCX, XLSX.'
    );
  }
  const ext = path.extname(String(fileName)).toLowerCase();
  const validExts = EXT_FOR_MIME[mimeType] || [];
  if (ext && validExts.length && !validExts.includes(ext)) {
    throw fail(`File extension (${ext}) does not match MIME type (${mimeType}).`);
  }
  if (sizeBytes !== undefined && sizeBytes !== null) {
    const n = Number(sizeBytes);
    if (!Number.isFinite(n) || n <= 0) throw fail('Uploaded file cannot be empty.');
    if (n > MAX_UPLOAD_BYTES) {
      throw fail(`File exceeds the maximum allowed size of ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB.`);
    }
  }
};

/** Decode base64 payload and validate size + magic-byte signature. */
const decodeAndValidateBase64 = ({ fileName, mimeType, data, allowedGroups, hint }) => {
  if (!data) throw fail('File content is required.');
  const base64 = String(data).replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(base64, 'base64');
  validateFileMeta({ fileName, mimeType, sizeBytes: buffer.length, allowedGroups, hint });
  if (!signatureMatches(mimeType, buffer)) {
    throw fail('The file content does not match its declared type. Please upload a valid file.');
  }
  return buffer;
};

const buildPublicId = (subFolder, fileName) => {
  const cleanFolder = String(subFolder || 'general').replace(/^\/+|\/+$/g, '');
  const ext = path.extname(fileName);
  const stem = safeFileName(path.basename(fileName, ext)).slice(0, 60);
  const token = crypto.randomBytes(8).toString('hex');
  return `${BASE_FOLDER}/${cleanFolder}/${token}-${stem}`;
};

/**
 * Generate signed upload parameters for direct browser -> Cloudinary upload.
 * Keeps CLOUDINARY_API_SECRET strictly on the server.
 */
const generateSignedUploadParams = ({
  subFolder,
  fileName,
  mimeType,
  sizeBytes,
  isConfidential = true,
  allowedGroups,
  hint
}) => {
  validateFileMeta({ fileName, mimeType, sizeBytes, allowedGroups, hint });

  const resourceType = resourceTypeForMime(mimeType);
  const deliveryType = isConfidential ? 'authenticated' : 'upload';
  const publicId = buildPublicId(subFolder, fileName);
  const timestamp = Math.floor(Date.now() / 1000);

  if (configureCloudinary()) {
    const paramsToSign = {
      public_id: publicId,
      timestamp,
      type: deliveryType
    };
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET
    );
    return {
      mode: 'cloudinary',
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      timestamp,
      signature,
      publicId,
      resourceType,
      deliveryType,
      uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`
    };
  }

  if (isMockMode()) {
    const mockSecret = 'accredo_local_mock_signing_key';
    const signature = crypto
      .createHash('sha1')
      .update(`public_id=${publicId}&timestamp=${timestamp}&type=${deliveryType}${mockSecret}`)
      .digest('hex');
    return {
      mode: 'mock',
      cloudName: 'accredo-mock',
      apiKey: 'mock_api_key',
      timestamp,
      signature,
      publicId,
      resourceType,
      deliveryType,
      uploadUrl: null
    };
  }

  throw fail('Cloudinary storage is not configured on the server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.', 503);
};

/**
 * Verify a Cloudinary upload response returned by the client after a direct signed upload.
 */
const verifyDirectUploadResult = ({ publicId, version, signature, secureUrl, resourceType, deliveryType, bytes, fileName, mimeType, allowedGroups, hint }) => {
  validateFileMeta({ fileName, mimeType, sizeBytes: bytes, allowedGroups, hint });
  if (!publicId || !secureUrl) throw fail('Missing Cloudinary upload metadata (publicId / secureUrl).');
  if (!String(secureUrl).startsWith('https://res.cloudinary.com/')) {
    throw fail('Invalid Cloudinary secure_url.');
  }

  if (configureCloudinary()) {
    if (!version || !signature) {
      throw fail('Cloudinary upload verification signature is required.');
    }
    const expected = crypto
      .createHash('sha1')
      .update(`public_id=${publicId}&version=${version}${process.env.CLOUDINARY_API_SECRET}`)
      .digest('hex');
    if (expected !== signature) {
      throw fail('Cloudinary upload signature verification failed.', 403);
    }
  }

  return {
    secureUrl,
    publicId,
    resourceType: resourceType || resourceTypeForMime(mimeType),
    deliveryType: deliveryType || 'authenticated',
    fileName: safeFileName(fileName),
    mimeType,
    sizeBytes: Number(bytes),
    uploadedAt: new Date()
  };
};

/**
 * Server-signed upload of a validated Buffer to Cloudinary.
 */
const uploadBufferSigned = async ({
  buffer,
  subFolder,
  fileName,
  mimeType,
  isConfidential = true,
  allowedGroups,
  hint
}) => {
  validateFileMeta({ fileName, mimeType, sizeBytes: buffer.length, allowedGroups, hint });
  if (!signatureMatches(mimeType, buffer)) {
    throw fail('The file content does not match its declared type. Please upload a valid file.');
  }

  const safeName = safeFileName(fileName);
  const resourceType = resourceTypeForMime(mimeType);
  const deliveryType = isConfidential ? 'authenticated' : 'upload';
  const publicId = buildPublicId(subFolder, safeName);
  const ext = path.extname(safeName);

  if (configureCloudinary()) {
    const uploadPublicId = resourceType === 'raw' && ext ? `${publicId}${ext}` : publicId;
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: uploadPublicId,
          resource_type: resourceType,
          type: deliveryType,
          overwrite: false,
          unique_filename: false
        },
        (error, res) => (error ? reject(error) : resolve(res))
      );
      stream.end(buffer);
    });

    return {
      secureUrl: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type || resourceType,
      deliveryType: result.type || deliveryType,
      fileName: safeName,
      mimeType,
      sizeBytes: result.bytes || buffer.length,
      uploadedAt: result.created_at ? new Date(result.created_at) : new Date()
    };
  }

  if (isMockMode()) {
    const fullPublicId = resourceType === 'raw' && ext ? `${publicId}${ext}` : publicId;
    const localPath = path.join(MOCK_STORE_ROOT, fullPublicId.replace(/\//g, path.sep));
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    fs.writeFileSync(localPath, buffer);
    return {
      secureUrl: `https://res.cloudinary.com/accredo-mock/${resourceType}/${deliveryType}/v1/${fullPublicId}`,
      publicId: fullPublicId,
      resourceType,
      deliveryType,
      fileName: safeName,
      mimeType,
      sizeBytes: buffer.length,
      uploadedAt: new Date()
    };
  }

  throw fail('Cloudinary storage is not configured on the server.', 503);
};

/**
 * Delete an uploaded file from Cloudinary (used for deletion, replacement, and DB-failure rollback).
 */
const deleteAsset = async ({ publicId, resourceType = 'raw', deliveryType = 'authenticated' }) => {
  if (!publicId) return { deleted: false };

  if (configureCloudinary()) {
    try {
      const res = await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
        type: deliveryType,
        invalidate: true
      });
      return { deleted: res?.result === 'ok' || res?.result === 'not found', raw: res };
    } catch (err) {
      console.error(`[cloudinary] Failed to delete ${publicId}:`, err.message);
      return { deleted: false, error: err.message };
    }
  }

  if (isMockMode()) {
    const localPath = path.join(MOCK_STORE_ROOT, publicId.replace(/\//g, path.sep));
    if (fs.existsSync(localPath)) {
      try { fs.unlinkSync(localPath); } catch (_) { /* best effort */ }
    }
    mockDeletedPublicIds.push(publicId);
    return { deleted: true, mock: true };
  }

  return { deleted: false };
};

/**
 * Generate an authenticated/signed delivery URL for viewing or downloading a Cloudinary file.
 */
const getDeliveryUrl = ({
  secureUrl,
  publicId,
  resourceType = 'raw',
  deliveryType = 'authenticated',
  fileName,
  inline = false,
  ttlSeconds = SIGNED_URL_TTL_SECONDS
}) => {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;

  if (configureCloudinary() && publicId) {
    if (deliveryType === 'authenticated') {
      if (!inline) {
        const format = path.extname(fileName || '').replace(/^\./, '') || '';
        return cloudinary.utils.private_download_url(publicId, format, {
          resource_type: resourceType,
          type: 'authenticated',
          attachment: true,
          expires_at: expiresAt
        });
      }
      return cloudinary.url(publicId, {
        resource_type: resourceType,
        type: 'authenticated',
        sign_url: true,
        secure: true,
        expires_at: expiresAt
      });
    }
    return cloudinary.url(publicId, {
      resource_type: resourceType,
      type: 'upload',
      secure: true,
      flags: inline ? undefined : 'attachment'
    });
  }

  if (isMockMode() && publicId) {
    const sig = crypto
      .createHash('sha1')
      .update(`${publicId}:${expiresAt}:${deliveryType}`)
      .digest('hex')
      .slice(0, 16);
    return `${secureUrl}?auth_sig=${sig}&expires_at=${expiresAt}${inline ? '' : '&fl_attachment=1'}`;
  }

  return secureUrl;
};

/**
 * Read file bytes for authenticated proxy streaming behind JWT + RBAC checks.
 */
const readAssetBuffer = async ({
  secureUrl,
  publicId,
  resourceType = 'raw',
  deliveryType = 'authenticated',
  storagePath,
  fileName
}) => {
  // 1. Real Cloudinary fetch using signed authenticated URL
  if (configureCloudinary() && publicId) {
    const signedUrl = getDeliveryUrl({
      secureUrl,
      publicId,
      resourceType,
      deliveryType,
      fileName,
      inline: true
    });
    const response = await fetch(signedUrl);
    if (!response.ok) {
      throw fail(`Failed to retrieve file from Cloudinary (HTTP ${response.status}).`, 502);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  // 2. Non-production mock store
  if (isMockMode() && publicId) {
    const localPath = path.join(MOCK_STORE_ROOT, publicId.replace(/\//g, path.sep));
    if (fs.existsSync(localPath)) {
      return fs.readFileSync(localPath);
    }
  }

  // 3. Fallback for pre-migration legacy seeded files still on disk
  if (storagePath) {
    const uploadsRoot = process.env.UPLOADS_DIR
      ? path.resolve(process.env.UPLOADS_DIR)
      : path.resolve(__dirname, '../../uploads');
    const full = path.resolve(uploadsRoot, storagePath);
    if (full.startsWith(uploadsRoot + path.sep) && fs.existsSync(full)) {
      return fs.readFileSync(full);
    }
  }

  throw fail('The requested file could not be found in storage.', 404);
};

module.exports = {
  isCloudinaryConfigured,
  isMockMode,
  validateFileMeta,
  decodeAndValidateBase64,
  signatureMatches,
  safeFileName,
  resourceTypeForMime,
  generateSignedUploadParams,
  verifyDirectUploadResult,
  uploadBufferSigned,
  deleteAsset,
  getDeliveryUrl,
  readAssetBuffer,
  _getMockDeletedPublicIds: () => mockDeletedPublicIds.slice()
};
