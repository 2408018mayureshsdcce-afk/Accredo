const express = require('express');
const router = express.Router();
const c = require('../controllers/kmiController');
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');

const { FACULTY, IQAC_SUB, IQAC_COORDINATOR } = ROLE_NAMES;

router.use(authMiddleware);

// Faculty KMI in-charge (a faculty member holding a Key Metric Indicator responsibility)
router.get('/meta', requireRole(FACULTY), c.meta);
router.get('/mine', requireRole(FACULTY), c.mine);
router.post('/', requireRole(FACULTY), c.create);

// Evidence: the owner and the IQAC reviewers (ownership is re-checked in the service)
router.get('/evidence/:id', requireRole(FACULTY, IQAC_SUB, IQAC_COORDINATOR), c.evidence);

router.get('/:id', requireRole(FACULTY), c.getOne);
router.put('/:id', requireRole(FACULTY), c.resubmit);

module.exports = router;
