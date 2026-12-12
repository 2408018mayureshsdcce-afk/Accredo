const express = require('express');
const router = express.Router();
const naacController = require('../controllers/naacController');
const authMiddleware = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/rbacMiddleware');

router.use(authMiddleware);

// Full hierarchy tree
router.get('/hierarchy', checkPermission('NAAC Framework', 'View'), naacController.getFrameworkHierarchy);

// Criteria 1-10
router.get('/criteria', checkPermission('NAAC Framework', 'View'), naacController.getCriteria);
router.post('/criteria', checkPermission('NAAC Framework', 'Create'), naacController.createCriterion);
router.put('/criteria/:id', checkPermission('NAAC Framework', 'Edit'), naacController.updateCriterion);
router.delete('/criteria/:id', checkPermission('NAAC Framework', 'Delete'), naacController.deleteCriterion);

// Key Indicators
router.post('/key-indicators', checkPermission('NAAC Framework', 'Create'), naacController.createKeyIndicator);
router.put('/key-indicators/:id', checkPermission('NAAC Framework', 'Edit'), naacController.updateKeyIndicator);
router.delete('/key-indicators/:id', checkPermission('NAAC Framework', 'Delete'), naacController.deleteKeyIndicator);

// Metrics
router.post('/metrics', checkPermission('NAAC Framework', 'Create'), naacController.createMetric);
router.put('/metrics/:id', checkPermission('NAAC Framework', 'Edit'), naacController.updateMetric);
router.delete('/metrics/:id', checkPermission('NAAC Framework', 'Delete'), naacController.deleteMetric);

// Weightages
router.post('/weightages', checkPermission('NAAC Framework', 'Edit'), naacController.updateWeightages);

module.exports = router;
