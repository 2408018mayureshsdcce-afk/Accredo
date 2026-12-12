const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DOCUMENT_TYPES, MIME_GROUPS, MAX_UPLOAD_BYTES, KMI_EVIDENCE } = require('../config/constants');

// <backend>/uploads — override with UPLOADS_DIR (useful on Render / Docker volumes).
const UPLOADS_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(__dirname, '../../uploads');

const startsWith = (buf, bytes) => bytes.every((b, i) => buf[i] === b);

// Check the file's real content, not just the client-declared MIME type.
const signatureMatches = (mime, buf) => {
  if (buf.length < 8) return false;
  if (mime === 'application/pdf') return startsWith(buf, [0x25, 0x50, 0x44, 0x46]); // %PDF
  if (mime === 'image/png') return startsWith(buf, [0x89, 0x50, 0x4e, 0x47]);
  if (mime === 'image/jpeg') return startsWith(buf, [0xff, 0xd8, 0xff]);
  if (mime.includes('openxmlformats')) return startsWith(buf, [0x50, 0x4b]); // zip container
  if (mime === 'application/msword' || mime === 'application/vnd.ms-excel') {
    return startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0]); // legacy OLE2
  }
  return false;
};

const allowedMimesFor = (docTypeDef) => docTypeDef.accept.flatMap((g) => MIME_GROUPS[g] || []);

const safeName = (name) =>
  String(name || 'file')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .slice(-120);

/**
 * Validates and writes a base64 file. Returns the metadata to store, or throws an
 * Error carrying `.status` = 400 with a message that is safe to show the user.
 */
const saveBase64File = ({ activityId, docType, fileName, mimeType, data }) => {
  const def = DOCUMENT_TYPES.find((d) => d.key === docType);
  const fail = (msg) => { const e = new Error(msg); e.status = 400; throw e; };

  if (!def) fail('Unknown document type.');
  if (!fileName || !mimeType || !data) fail('File name, type and content are required.');
  if (!allowedMimesFor(def).includes(mimeType)) {
    fail(`${docType} must be: ${def.hint}.`);
  }

  const base64 = String(data).replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) fail('The uploaded file is empty.');
  if (buffer.length > MAX_UPLOAD_BYTES) {
    fail(`File is too large. Maximum size is ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`);
  }
  if (!signatureMatches(mimeType, buffer)) {
    fail('The file content does not match its type. Please upload a genuine file.');
  }

  const dir = path.join(UPLOADS_ROOT, 'activities', String(activityId));
  fs.mkdirSync(dir, { recursive: true });
  const stored = `${crypto.randomBytes(8).toString('hex')}-${safeName(fileName)}`;
  fs.writeFileSync(path.join(dir, stored), buffer);

  return {
    docType,
    fileName: safeName(fileName),
    mimeType,
    sizeBytes: buffer.length,
    storagePath: path.posix.join('activities', String(activityId), stored)
  };
};

/** Same validation as activity documents, for KMI evidence (any of PDF / Word / Excel / image). */
const saveEvidenceFile = ({ kmiSubmissionId, fileName, mimeType, data }) => {
  const fail = (msg) => { const e = new Error(msg); e.status = 400; throw e; };
  if (!fileName || !mimeType || !data) fail('File name, type and content are required.');
  const allowed = KMI_EVIDENCE.accept.flatMap((g) => MIME_GROUPS[g] || []);
  if (!allowed.includes(mimeType)) fail(`Evidence must be: ${KMI_EVIDENCE.hint}.`);

  const buffer = Buffer.from(String(data).replace(/^data:[^;]+;base64,/, ''), 'base64');
  if (buffer.length === 0) fail('The uploaded file is empty.');
  if (buffer.length > MAX_UPLOAD_BYTES) fail(`File is too large. Maximum size is ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`);
  if (!signatureMatches(mimeType, buffer)) fail('The file content does not match its type. Please upload a genuine file.');

  const dir = path.join(UPLOADS_ROOT, 'kmi', String(kmiSubmissionId));
  fs.mkdirSync(dir, { recursive: true });
  const stored = `${crypto.randomBytes(8).toString('hex')}-${safeName(fileName)}`;
  fs.writeFileSync(path.join(dir, stored), buffer);
  return {
    fileName: safeName(fileName),
    mimeType,
    sizeBytes: buffer.length,
    storagePath: path.posix.join('kmi', String(kmiSubmissionId), stored)
  };
};

// Resolve a stored relative path, refusing anything that escapes the uploads root.
const resolveStoredPath = (relativePath) => {
  const full = path.resolve(UPLOADS_ROOT, relativePath);
  if (!full.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return full;
};

const removeStoredFile = (relativePath) => {
  const full = resolveStoredPath(relativePath);
  if (full && fs.existsSync(full)) {
    try { fs.unlinkSync(full); } catch (_) { /* best effort */ }
  }
};

const removeActivityFolder = (activityId) => {
  const full = resolveStoredPath(path.join('activities', String(activityId)));
  if (full && fs.existsSync(full)) {
    try { fs.rmSync(full, { recursive: true, force: true }); } catch (_) { /* best effort */ }
  }
};

module.exports = {
  UPLOADS_ROOT,
  saveBase64File,
  saveEvidenceFile,
  resolveStoredPath,
  removeStoredFile,
  removeActivityFolder
};
