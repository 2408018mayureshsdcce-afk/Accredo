const express = require('express');
const router = express.Router();
const academicYearController = require('../controllers/academicYearController');
const authMiddleware = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/rbacMiddleware');

router.use(authMiddleware);

router.get('/', checkPermission('Academic Year Setup', 'View'), academicYearController.getAcademicYears);
router.get('/active', checkPermission('Academic Year Setup', 'View'), academicYearController.getActiveAcademicYear);
router.post('/', checkPermission('Academic Year Setup', 'Create'), academicYearController.createAcademicYear);
router.put('/:id', checkPermission('Academic Year Setup', 'Edit'), academicYearController.updateAcademicYear);
router.patch('/:id/set-active', checkPermission('Academic Year Setup', 'Manage'), academicYearController.setActiveAcademicYear);

// Deadlines & Milestones
router.get('/:academicYearId/deadlines', checkPermission('Academic Year Setup', 'View'), academicYearController.getDeadlines);
router.post('/:academicYearId/deadlines', checkPermission('Academic Year Setup', 'Create'), academicYearController.createDeadline);
router.put('/deadlines/:deadlineId', checkPermission('Academic Year Setup', 'Edit'), academicYearController.updateDeadline);
router.delete('/deadlines/:deadlineId', checkPermission('Academic Year Setup', 'Delete'), academicYearController.deleteDeadline);

module.exports = router;
