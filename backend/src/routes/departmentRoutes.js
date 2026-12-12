const express = require('express');
const router = express.Router();
const departmentController = require('../controllers/departmentController');
const authMiddleware = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/rbacMiddleware');

router.use(authMiddleware);

router.get('/', checkPermission('Department Management', 'View'), departmentController.getDepartments);
router.post('/', checkPermission('Department Management', 'Create'), departmentController.createDepartment);
router.put('/:id', checkPermission('Department Management', 'Edit'), departmentController.updateDepartment);
router.delete('/:id', checkPermission('Department Management', 'Delete'), departmentController.deleteDepartment);

module.exports = router;
