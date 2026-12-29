const express = require('express');
const router = express.Router();
const c = require('../controllers/kmiController');
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');

const { FACULTY, IQAC_SUB, IQAC_COORDINATOR, ADMIN } = ROLE_NAMES;

router.use(authMiddleware);

// Faculty KMI in-charge (a faculty member holding a Key Metric Indicator responsibility)
router.get('/meta', requireRole(FACULTY), c.meta);
router.get('/mine', requireRole(FACULTY), c.mine);
router.post('/', requireRole(FACULTY), c.create);

// Evidence: the owner, IQAC reviewers, and Admin (ownership is re-checked in the service)
router.get('/evidence/:id', requireRole(FACULTY, IQAC_SUB, IQAC_COORDINATOR, ADMIN), c.evidence);
router.get('/evidence/:id/access-url', requireRole(FACULTY, IQAC_SUB, IQAC_COORDINATOR, ADMIN), c.evidenceAccessUrl);

router.get('/:id', requireRole(FACULTY), c.getOne);
router.put('/:id', requireRole(FACULTY), c.resubmit);

module.exports = router;
