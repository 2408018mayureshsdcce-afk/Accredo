const express = require('express');
const router = express.Router();
const c = require('../controllers/subInchargeController');
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');

router.use(authMiddleware);
router.use(requireRole(ROLE_NAMES.IQAC_SUB));

router.get('/dashboard', c.dashboard);

// KMI inbox, verification & compilation
router.get('/kmis/submissions', c.submissions);
router.get('/kmis/submissions/:id', c.submission);
router.patch('/kmis/submissions/:id/verifying', c.markVerifying);
router.post('/kmis/submissions/:id/verify', c.verify);
router.get('/kmis/tree/:mainMetricId', c.tree);
router.get('/kmis/naac/hierarchy', c.hierarchy);
router.get('/kmis/departments', c.departments);
router.get('/kmis/faculty-list', c.facultyList);

// Metric reports
router.get('/reports', c.reports);
router.get('/reports/overview', c.overview);
router.get('/reports/:id', c.report);
router.post('/reports/compile', c.compile);
router.put('/reports/:id', c.updateDraft);
router.post('/reports/:id/submit', c.submit);
router.post('/reports/:id/resubmit', c.resubmit);
router.post('/reports/:id/forward-to-faculty', c.forwardToFaculty);

module.exports = router;
