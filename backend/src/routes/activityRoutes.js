const express = require('express');
const router = express.Router();
const c = require('../controllers/activityController');
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');

const { FACULTY, HOD, IQAC_SUB, IQAC_COORDINATOR, PRINCIPAL, ADMIN } = ROLE_NAMES;

router.use(authMiddleware);

// Reference data for the activity form (NAAC tree, academic years, my assignments)
router.get('/meta', requireRole(FACULTY, HOD), c.getMeta);

// Faculty workspace
router.get('/dashboard', requireRole(FACULTY), c.getFacultyDashboard);
router.get('/mine', requireRole(FACULTY), c.getMyActivities);
router.post('/', requireRole(FACULTY), c.createActivity);
router.put('/:id', requireRole(FACULTY), c.updateActivity);
router.delete('/:id', requireRole(FACULTY), c.deleteActivity);
router.post('/:id/submit', requireRole(FACULTY), c.submitActivity);
router.post('/:id/documents', requireRole(FACULTY, ADMIN), c.uploadDocument);
router.delete('/:id/documents/:docId', requireRole(FACULTY, ADMIN), c.deleteDocument);

// Shared read access (ownership / department / reviewer rules are enforced in the controller)
router.get('/:id', requireRole(FACULTY, HOD, IQAC_SUB, IQAC_COORDINATOR, PRINCIPAL, ADMIN), c.getActivity);
router.get('/:id/documents/:docId/download', requireRole(FACULTY, HOD, IQAC_SUB, IQAC_COORDINATOR, PRINCIPAL, ADMIN), c.downloadDocument);
router.get('/:id/documents/:docId/access-url', requireRole(FACULTY, HOD, IQAC_SUB, IQAC_COORDINATOR, PRINCIPAL, ADMIN), c.getDocumentAccessUrl);

// Reviewer action — forward / return. The stage + role + department check lives in workflowService.
router.post('/:id/review', requireRole(HOD, IQAC_SUB, IQAC_COORDINATOR, PRINCIPAL), c.reviewActivity);

module.exports = router;
