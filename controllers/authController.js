const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Cart = require('../models/Cart');
const logger = require('../config/logger');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (user && (await user.matchPassword(password))) {
        // Cart merging logic
        const sessionId = req.sessionID;
        const guestCart = await Cart.findOne({ sessionId });

        if (guestCart && guestCart.items.length > 0) {
            let userCart = await Cart.findOne({ user: user._id });
            if (!userCart) {
                userCart = new Cart({ user: user._id, items: [] });
            }

            // Merge items
            guestCart.items.forEach(gItem => {
                const existingItem = userCart.items.find(uItem => uItem.product.toString() === gItem.product.toString());
                if (existingItem) {
                    existingItem.quantity += gItem.quantity;
                } else {
                    userCart.items.push(gItem);
                }
            });

            await userCart.save();
            await Cart.deleteOne({ _id: guestCart._id });
            logger.info({ user: user.email, count: guestCart.items.length }, 'Merged guest items into user cart');
        }

        res.json({
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar,
            },
            token: generateToken(user._id),
        });
    } else {
        res.status(401);
        throw new Error('Invalid email or password');
    }
});

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    const userExists = await User.findOne({ email });

    if (userExists) {
        res.status(400);
        throw new Error('User already exists');
    }

    const user = await User.create({
        name,
        email,
        password,
    });

    if (user) {
        // Cart merging logic (same as login)
        const sessionId = req.sessionID;
        const guestCart = await Cart.findOne({ sessionId });

        if (guestCart && guestCart.items.length > 0) {
            const userCart = new Cart({ user: user._id, items: guestCart.items });
            await userCart.save();
            await Cart.deleteOne({ _id: guestCart._id });
            logger.info({ user: user.email, count: guestCart.items.length }, 'Merged guest items into new user cart');
        }

        res.status(201).json({
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar,
            },
            token: generateToken(user._id),
        });
    } else {
        res.status(400);
        throw new Error('Invalid user data');
    }
});

// @desc    Auth with Google
// @route   POST /api/auth/google
// @access  Public
const googleLogin = asyncHandler(async (req, res) => {
    const { idToken } = req.body;

    const ticket = await client.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
    });

    const { name, email, sub: googleId } = ticket.getPayload();

    let user = await User.findOne({ email });

    if (user) {
        user.googleId = googleId;
        await user.save();
    } else {
        user = await User.create({
            name,
            email,
            googleId,
            role: 'user', // Default role
        });
    }

    // Cart merging logic (same as login)
    const sessionId = req.sessionID;
    const guestCart = await Cart.findOne({ sessionId });

    if (guestCart && guestCart.items.length > 0) {
        let userCart = await Cart.findOne({ user: user._id });
        if (!userCart) {
            userCart = new Cart({ user: user._id, items: [] });
        }

        guestCart.items.forEach(gItem => {
            const existingItem = userCart.items.find(uItem => uItem.product.toString() === gItem.product.toString());
            if (existingItem) {
                existingItem.quantity += gItem.quantity;
            } else {
                userCart.items.push(gItem);
            }
        });

        await userCart.save();
        await Cart.deleteOne({ _id: guestCart._id });
        logger.info({ user: user.email, count: guestCart.items.length }, 'Merged guest items into user cart via Google');
    }

    res.json({
        user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar: user.avatar,
        },
        token: generateToken(user._id),
    });
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);

    if (user) {
        user.name = req.body.name || user.name;
        user.email = req.body.email || user.email;
        if (req.body.password) {
            user.password = req.body.password;
        }

        user.avatar = req.body.avatar || user.avatar;

        const updatedUser = await user.save();

        res.json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            avatar: updatedUser.avatar,
            token: generateToken(updatedUser._id),
        });
    } else {
        res.status(404);
        throw new Error('User not found');
    }
});

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email });

    if (!user) {
        res.status(404);
        throw new Error('There is no user with that email');
    }

    // Get reset token
    const resetToken = user.getResetPasswordToken();

    await user.save({ validateBeforeSave: false });

    // Create reset url
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    const message = `You are receiving this email because you (or someone else) has requested the reset of a password. Please make a PUT request to: \n\n ${resetUrl}`;

    try {
        await sendEmail({
            email: user.email,
            subject: 'Password reset token',
            message,
        });

        res.status(200).json({ success: true, data: 'Email sent' });
    } catch (err) {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;

        await user.save({ validateBeforeSave: false });

        res.status(500);
        throw new Error('Email could not be sent');
    }
});

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:resettoken
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
    // Get hashed token
    const resetPasswordToken = crypto
        .createHash('sha256')
        .update(req.params.resettoken)
        .digest('hex');

    const user = await User.findOne({
        resetPasswordToken,
        resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
        res.status(400);
        throw new Error('Invalid token');
    }

    // Set new password
    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json({
        user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar: user.avatar,
        },
        token: generateToken(user._id),
    });
});

module.exports = {
    loginUser,
    registerUser,
    googleLogin,
    updateUserProfile,
    forgotPassword,
    resetPassword,
};
