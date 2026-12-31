const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { ROLE_NAMES } = require('../config/constants');
const fileController = require('../controllers/fileController');

router.use(authMiddleware);

// Issue signed Cloudinary upload parameters (keeps CLOUDINARY_API_SECRET strictly on server)
router.post('/sign', requireRole(ROLE_NAMES.FACULTY, ROLE_NAMES.ADMIN), fileController.signUpload);

module.exports = router;
