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

// Documents sit behind the JWT, so they are fetched as blobs rather than plain links.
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

export const apiError = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.message || (err?.response?.status === 413 ? 'That file is too large.' : fallback);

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
