const express = require('express');
const router = express.Router();
const c = require('../controllers/notificationController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', c.list);
router.get('/summary', c.summary);
router.post('/read-all', c.markAllRead);
router.patch('/:id/read', c.markRead);

module.exports = router;
