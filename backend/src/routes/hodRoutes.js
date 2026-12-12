const express = require('express');
const router = express.Router();
const c = require('../controllers/hodController');
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');

router.use(authMiddleware);
router.use(requireRole(ROLE_NAMES.HOD));

router.get('/dashboard', c.getDashboard);
router.get('/queue', c.getQueue);
router.get('/activities', c.getDepartmentActivities);
router.get('/faculty', c.getFacultyOverview);
router.get('/history', c.getHistory);

module.exports = router;
