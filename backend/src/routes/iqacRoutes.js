const express = require('express');
const router = express.Router();
const c = require('../controllers/iqacController');
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');

const { IQAC_SUB, IQAC_COORDINATOR } = ROLE_NAMES;

router.use(authMiddleware);

// Activity review: both IQAC roles work on the same Activity records, each at their own stage.
// (Forward / return themselves go through POST /api/activities/:id/review.)
router.get('/activities', requireRole(IQAC_SUB, IQAC_COORDINATOR), c.activities);
router.get('/naac-hierarchy', requireRole(IQAC_SUB, IQAC_COORDINATOR), c.hierarchy);
router.post('/activities/:id/map-naac', requireRole(IQAC_SUB, IQAC_COORDINATOR), c.mapActivity);

// Coordinator-only
router.get('/dashboard', requireRole(IQAC_COORDINATOR), c.dashboard);
router.get('/metric-reports', requireRole(IQAC_COORDINATOR), c.metricReports);
router.get('/metric-reports/:id', requireRole(IQAC_COORDINATOR), c.metricReport);
router.post('/metric-reports/:id/start-evaluation', requireRole(IQAC_COORDINATOR), c.startEvaluation);
router.post('/metric-reports/:id/evaluate', requireRole(IQAC_COORDINATOR), c.evaluate);

// Repository and accreditation overview: read access for both IQAC roles
router.get('/repository', requireRole(IQAC_SUB, IQAC_COORDINATOR), c.repository);
router.get('/reports/overview', requireRole(IQAC_SUB, IQAC_COORDINATOR), c.overview);

module.exports = router;
