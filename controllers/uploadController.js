const asyncHandler = require('express-async-handler');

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

// @desc    Upload profile image to Cloudinary
// @route   POST /api/upload/profile
// @access  Private
const uploadProfileImage = asyncHandler(async (req, res) => {
    if (!req.file) {
        res.status(400);
        throw new Error('No file uploaded');
    }

    res.json({
        url: req.file.path,
        message: 'Profile image uploaded successfully'
    });
});

module.exports = { uploadImage, uploadProfileImage };
