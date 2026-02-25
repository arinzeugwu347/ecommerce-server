const asyncHandler = require('express-async-handler');
const Cart = require('../models/Cart');
const logger = require('../config/logger');
const Product = require('../models/Product');

// Helper function to get or create cart
const getOrCreateCart = async (req) => {
    const sessionId = req.sessionID;
    const userId = req.user?._id;

    if (userId) {
        let cart = await Cart.findOne({ user: userId });
        if (!cart) {
            cart = await Cart.create({ user: userId, items: [] });
        }
        return cart;
    } else {
        let cart = await Cart.findOne({ sessionId });
        if (!cart) {
            // Initialize session for guest if not already initialized
            if (!req.session.init) {
                req.session.init = true;
            }
            cart = await Cart.create({ sessionId, items: [] });
        }
        return cart;
    }
};

// @desc    Get current user or guest cart
// @route   GET /api/cart
// @access  Public (Guest or User)
const getCart = asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req);
    await cart.populate('items.product');

    // Filter out items where product is null (likely deleted)
    const originalLength = cart.items.length;
    cart.items = cart.items.filter(item => item.product !== null);

    // If items were removed, save the cleaned cart
    if (cart.items.length !== originalLength) {
        await cart.save();
        logger.info({ userId: req.user?._id, sessionId: req.sessionID }, 'Removed items with missing products from cart');
    }

    res.json(cart);
});

const addToCart = asyncHandler(async (req, res) => {
    let { productId, quantity, priceAtAdd } = req.body;
    const cart = await getOrCreateCart(req);

    // If priceAtAdd is missing (common in frontend mismatches), fetch it from the database
    if (!priceAtAdd) {
        const product = await Product.findById(productId);
        if (!product) {
            res.status(404);
            throw new Error('Product not found');
        }
        priceAtAdd = product.price;
    }

    const existingItemIndex = cart.items.findIndex(
        (item) => item.product && item.product.toString() === productId
    );

    if (existingItemIndex > -1) {
        cart.items[existingItemIndex].quantity += Number(quantity);
    } else {
        cart.items.push({ product: productId, quantity: Number(quantity), priceAtAdd });
    }

    try {
        await cart.save();
        await cart.populate('items.product');
        res.json(cart);
    } catch (error) {
        logger.error({ error: error.message, userId: req.user?._id, sessionId: req.sessionID }, 'Failed to save cart during addToCart');
        res.status(500);
        throw new Error('Failed to update cart', { cause: error });
    }
});

// @desc    Update cart item quantity
// @route   PUT /api/cart/:productId
// @access  Public
const updateCartItem = asyncHandler(async (req, res) => {
    const { quantity } = req.body;
    const cart = await getOrCreateCart(req);

    const itemIndex = cart.items.findIndex(
        (item) => item.product && item.product.toString() === req.params.productId
    );

    if (itemIndex > -1) {
        cart.items[itemIndex].quantity = Number(quantity);
        try {
            await cart.save();
            await cart.populate('items.product');
            res.json(cart);
        } catch (error) {
            logger.error({ error: error.message, productId: req.params.productId }, 'Failed to save cart during updateCartItem');
            res.status(500);
            throw new Error('Failed to update cart quantity', { cause: error });
        }
    } else {
        res.status(404);
        throw new Error('Item not found in cart');
    }
});

// @desc    Remove item from cart
// @route   DELETE /api/cart/:productId
// @access  Public
const removeFromCart = asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req);

    cart.items = cart.items.filter(
        (item) => item.product && item.product.toString() !== req.params.productId
    );

    try {
        await cart.save();
        await cart.populate('items.product');
        res.json(cart);
    } catch (error) {
        logger.error({ error: error.message, productId: req.params.productId }, 'Failed to save cart during removeFromCart');
        res.status(500);
        throw new Error('Failed to remove item from cart', { cause: error });
    }
});

// @desc    Clear cart
// @route   DELETE /api/cart
// @access  Public
const clearCart = asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req);
    cart.items = [];
    try {
        await cart.save();
        res.json({ message: 'Cart cleared' });
    } catch (error) {
        logger.error({ error: error.message }, 'Failed to clear cart');
        res.status(500);
        throw new Error('Failed to clear cart', { cause: error });
    }
});

module.exports = {
    getCart,
    addToCart,
    updateCartItem,
    removeFromCart,
    clearCart,
};
