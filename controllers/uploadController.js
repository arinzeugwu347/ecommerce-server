const asyncHandler = require('express-async-handler');
const logger = require('../config/logger');

// @desc    Upload image to Cloudinary
// @route   POST /api/upload
// @access  Private/Admin
const uploadImage = asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
        res.status(400);
        throw new Error('No files uploaded');
    }

    const urls = req.files.map(file => file.path);

    res.json({
        urls,
        message: 'Images uploaded successfully'
    });
});

module.exports = { uploadImage };
