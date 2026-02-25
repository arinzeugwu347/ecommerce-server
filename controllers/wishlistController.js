const asyncHandler = require('express-async-handler');
const Wishlist = require('../models/Wishlist');

// @desc    Get user wishlist
// @route   GET /api/wishlist
// @access  Private
const getWishlist = asyncHandler(async (req, res) => {
    if (!req.user) {
        res.status(401);
        throw new Error('User not found');
    }
    let wishlist = await Wishlist.findOne({ user: req.user._id }).populate('products').lean();

    if (!wishlist) {
        wishlist = await Wishlist.create({ user: req.user._id, products: [] });
    }

    res.json(wishlist);
});

// @desc    Add product to wishlist
// @route   POST /api/wishlist
// @access  Private
const addToWishlist = asyncHandler(async (req, res) => {
    const { productId } = req.body;

    if (!req.user) {
        res.status(401);
        throw new Error('User not found');
    }
    let wishlist = await Wishlist.findOne({ user: req.user._id });

    if (!wishlist) {
        wishlist = await Wishlist.create({ user: req.user._id, products: [productId] });
    } else {
        if (wishlist.products.includes(productId)) {
            res.status(400);
            throw new Error('Product already in wishlist');
        }
        wishlist.products.push(productId);
        await wishlist.save();
    }

    await wishlist.populate('products');
    res.json(wishlist);
});

// @desc    Remove product from wishlist
// @route   DELETE /api/wishlist/:productId
// @access  Private
const removeFromWishlist = asyncHandler(async (req, res) => {
    const { productId } = req.params;

    const wishlist = await Wishlist.findOne({ user: req.user._id });

    if (wishlist) {
        wishlist.products = wishlist.products.filter(
            (id) => id.toString() !== productId
        );
        await wishlist.save();
        await wishlist.populate('products');
        res.json(wishlist);
    } else {
        res.status(404);
        throw new Error('Wishlist not found');
    }
});

module.exports = {
    getWishlist,
    addToWishlist,
    removeFromWishlist
};
