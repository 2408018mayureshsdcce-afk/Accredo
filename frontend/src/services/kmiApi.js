import api from './api';

// Faculty KMI in-charge: submit data + evidence to the IQAC Sub-Incharge.
export const kmiApi = {
  meta: () => api.get('/kmi/meta'),
  mine: (params = {}) => api.get('/kmi/mine', { params }),
  get: (id) => api.get(`/kmi/${id}`),
  create: (body) => api.post('/kmi', body),
  resubmit: (id, body) => api.put(`/kmi/${id}`, body)
};
