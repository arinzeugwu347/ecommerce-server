const express = require('express');
const router = express.Router();
const { loginUser, registerUser, googleLogin, updateUserProfile, forgotPassword, resetPassword } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/login', loginUser);
router.post('/register', registerUser);
router.post('/google', googleLogin);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:resettoken', resetPassword);
router.route('/profile').put(protect, updateUserProfile);

module.exports = router;
