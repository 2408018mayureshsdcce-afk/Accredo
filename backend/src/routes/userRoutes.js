const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/rbacMiddleware');

router.use(authMiddleware);

router.get('/', checkPermission('User Management', 'View'), userController.getUsers);
router.get('/:id', checkPermission('User Management', 'View'), userController.getUserById);
router.post('/', checkPermission('User Management', 'Create'), userController.createUser);
router.put('/:id', checkPermission('User Management', 'Edit'), userController.updateUser);
router.patch('/:id/toggle-status', checkPermission('User Management', 'Edit'), userController.toggleUserStatus);
router.delete('/:id', checkPermission('User Management', 'Delete'), userController.deleteUser);
router.post('/:id/reset-password', checkPermission('User Management', 'Manage'), userController.adminResetPassword);

module.exports = router;
