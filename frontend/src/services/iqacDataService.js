import api from './api';

// The module screens were written against responses that are already unwrapped to the JSON body
// ({ success, ... }). The shared axios instance returns the raw response, so unwrap here.
const http = {
  get: (...a) => api.get(...a).then((r) => r.data),
  post: (...a) => api.post(...a).then((r) => r.data),
  put: (...a) => api.put(...a).then((r) => r.data),
  patch: (...a) => api.patch(...a).then((r) => r.data)
};

// IQAC Coordinator and shared IQAC endpoints (activity review is shared with the Sub-Incharge).
export const iqacDataService = {
  getDashboard: () => http.get('/iqac/dashboard'),

  getActivities: (params = {}) => http.get('/iqac/activities', { params }),
  getHierarchy: () => http.get('/iqac/naac-hierarchy'),
  mapActivity: (id, data) => http.post(`/iqac/activities/${id}/map-naac`, data),

  getMetricReports: (params = {}) => http.get('/iqac/metric-reports', { params }),
  getMetricReportById: (id) => http.get(`/iqac/metric-reports/${id}`),
  startEvaluation: (id) => http.post(`/iqac/metric-reports/${id}/start-evaluation`),
  evaluateMetricReport: (id, data) => http.post(`/iqac/metric-reports/${id}/evaluate`, data),

  getRepository: (params = {}) => http.get('/iqac/repository', { params }),
  getOverview: (params = {}) => http.get('/iqac/reports/overview', { params })
};

// Names the ported Coordinator screens already use.
iqacDataService.getNaacHierarchy = iqacDataService.getHierarchy;
iqacDataService.getRepositoryEntries = iqacDataService.getRepository;
iqacDataService.getReportsOverview = iqacDataService.getOverview;
