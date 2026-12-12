const express = require('express');
const router = express.Router();
const roleController = require('../controllers/roleController');
const authMiddleware = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/rbacMiddleware');

router.use(authMiddleware);

router.get('/', checkPermission('Roles & Permissions', 'View'), roleController.getRoles);
router.get('/permissions', checkPermission('Roles & Permissions', 'View'), roleController.getAllPermissions);
router.post('/', checkPermission('Roles & Permissions', 'Create'), roleController.createRole);
router.put('/:roleId/permissions', checkPermission('Roles & Permissions', 'Manage'), roleController.updateRolePermissions);
router.post('/assign-user', checkPermission('Roles & Permissions', 'Manage'), roleController.assignUserRole);

module.exports = router;
