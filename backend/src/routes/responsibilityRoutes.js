const express = require('express');
const router = express.Router();
const responsibilityController = require('../controllers/responsibilityController');
const authMiddleware = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/rbacMiddleware');

router.use(authMiddleware);

router.get('/', checkPermission('Assign Responsibilities', 'View'), responsibilityController.getAssignments);
router.get('/:id', checkPermission('Assign Responsibilities', 'View'), responsibilityController.getAssignmentById);
router.post('/', checkPermission('Assign Responsibilities', 'Create'), responsibilityController.createAssignment);
router.put('/:id', checkPermission('Assign Responsibilities', 'Edit'), responsibilityController.updateAssignment);
router.patch('/:id/status', checkPermission('Assign Responsibilities', 'Edit'), responsibilityController.updateAssignmentStatus);
router.delete('/:id', checkPermission('Assign Responsibilities', 'Delete'), responsibilityController.deleteAssignment);

module.exports = router;
