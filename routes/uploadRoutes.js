const express = require('express');
const router = express.Router();
const { uploadImage, uploadProfileImage } = require('../controllers/uploadController');
const { protect, admin } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');

router.post('/', protect, admin, upload.array('images', 6), uploadImage);
router.post('/profile', protect, upload.single('image'), uploadProfileImage);

module.exports = router;
