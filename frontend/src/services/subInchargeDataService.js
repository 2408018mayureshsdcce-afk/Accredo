import api from './api';

// The module screens were written against responses that are already unwrapped to the JSON body
// ({ success, ... }). The shared axios instance returns the raw response, so unwrap here.
const http = {
  get: (...a) => api.get(...a).then((r) => r.data),
  post: (...a) => api.post(...a).then((r) => r.data),
  put: (...a) => api.put(...a).then((r) => r.data),
  patch: (...a) => api.patch(...a).then((r) => r.data)
};

export const subInchargeDataService = {
  // Dashboard
  async getDashboard() {
    return http.get('/subincharge/dashboard');
  },

  // KMI Submissions
  async getKmiSubmissions(params = {}) {
    return http.get('/subincharge/kmis/submissions', { params });
  },

  async getKmiSubmissionById(id) {
    return http.get(`/subincharge/kmis/submissions/${id}`);
  },

  async markKmiVerifying(id) {
    return http.patch(`/subincharge/kmis/submissions/${id}/verifying`);
  },

  async verifySubMetric(id, data) {
    return http.post(`/subincharge/kmis/submissions/${id}/verify`, data);
  },

  async getSubMetricTree(mainMetricId) {
    return http.get(`/subincharge/kmis/tree/${mainMetricId}`);
  },

  async getNaacHierarchy() {
    return http.get('/subincharge/kmis/naac/hierarchy');
  },

  async getDepartments() {
    return http.get('/subincharge/kmis/departments');
  },

  async getFacultyList() {
    return http.get('/subincharge/kmis/faculty-list');
  },

  // Metric Reports
  async compileMetricReport(data) {
    return http.post('/subincharge/reports/compile', data);
  },

  async updateMetricReportDraft(id, data) {
    return http.put(`/subincharge/reports/${id}`, data);
  },

  async submitMetricReportToCoordinator(id) {
    return http.post(`/subincharge/reports/${id}/submit`);
  },

  async resubmitMetricReport(id, data) {
    return http.post(`/subincharge/reports/${id}/resubmit`, data);
  },

  async forwardReturnedReportToFaculty(id, data) {
    return http.post(`/subincharge/reports/${id}/forward-to-faculty`, data);
  },

  async getMetricReports(params = {}) {
    return http.get('/subincharge/reports', { params });
  },

  async getMetricReportById(id) {
    return http.get(`/subincharge/reports/${id}`);
  },

  async getReportsOverview(params = {}) {
    return http.get('/subincharge/reports/overview', { params });
  }
};
