import api from './api';

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Documents sit behind JWT + RBAC (and Cloudinary authenticated delivery for confidential files).
export const downloadDocument = async (activityId, doc) => {
  const res = await api.get(`/activities/${activityId}/documents/${doc.id}/download`, { responseType: 'blob' });
  saveBlob(res.data, doc.fileName);
};

export const fetchImageUrl = async (activityId, doc) => {
  const res = await api.get(`/activities/${activityId}/documents/${doc.id}/download`, {
    params: { inline: 1 },
    responseType: 'blob'
  });
  return URL.createObjectURL(res.data);
};

export const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });

/**
 * Signed Cloudinary Upload helper:
 * 1. Requests a short-lived signed payload from POST /api/files/sign (API secret never leaves server).
 * 2. When Cloudinary is configured (mode === 'cloudinary'), uploads directly to Cloudinary using the signed params
 *    and returns `{ cloudinaryUpload, fileName, mimeType }` for database persistence.
 * 3. In local mock/offline test mode (mode === 'mock'), falls back cleanly to sending base64 for server-signed storage.
 */
export const prepareSignedFileUpload = async ({ file, mimeType, signPayload }) => {
  const signRes = await api.post('/files/sign', {
    ...signPayload,
    fileName: file.name,
    mimeType,
    sizeBytes: file.size
  });
  const signed = signRes.data;

  if (signed.mode === 'cloudinary' && signed.uploadUrl) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signed.apiKey);
    formData.append('timestamp', String(signed.timestamp));
    formData.append('signature', signed.signature);
    formData.append('public_id', signed.publicId);
    formData.append('type', signed.deliveryType);

    const cloudRes = await fetch(signed.uploadUrl, {
      method: 'POST',
      body: formData
    });
    const cloudJson = await cloudRes.json();
    if (!cloudRes.ok) {
      throw new Error(cloudJson?.error?.message || 'Cloudinary upload failed.');
    }

    return {
      fileName: file.name,
      mimeType,
      isConfidential: signed.isConfidential,
      cloudinaryUpload: {
        publicId: cloudJson.public_id,
        version: cloudJson.version,
        signature: cloudJson.signature,
        secureUrl: cloudJson.secure_url,
        resourceType: cloudJson.resource_type,
        deliveryType: cloudJson.type || signed.deliveryType,
        sizeBytes: cloudJson.bytes || file.size,
        fileName: file.name,
        mimeType
      }
    };
  }

  return {
    fileName: file.name,
    mimeType,
    isConfidential: signed.isConfidential,
    data: await fileToBase64(file)
  };
};

export const apiError = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.message || err?.message || (err?.response?.status === 413 ? 'That file is too large (max 10 MB).' : fallback);

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';
export const formatBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export const STAGE_LABEL = {
  faculty: 'Faculty',
  hod: 'HOD',
  iqac_sub: 'IQAC Sub-Incharge',
  iqac_coord: 'IQAC Coordinator',
  principal: 'Principal',
  published: 'Published'
};
