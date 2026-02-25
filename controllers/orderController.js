const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Settings = require('../models/Settings');
const logger = require('../config/logger');

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
const addOrderItems = asyncHandler(async (req, res) => {
    const { shippingAddress, paymentMethod } = req.body;

    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    const settings = await Settings.findOne() || { taxRate: 0.15, shippingThreshold: 100, flatShippingRate: 10 };

    if (cart && cart.items.length > 0) {
        // Filter out items where product is null or undefined (likely deleted)
        const validItems = cart.items.filter(item => item && item.product);

        if (validItems.length === 0) {
            res.status(400);
            throw new Error('Your cart contains items that are no longer available. Please update your cart.');
        }

        const itemsPrice = validItems.reduce((acc, item) => {
            const price = item.product?.price || item.priceAtAdd || 0;
            return acc + price * item.quantity;
        }, 0);
        const shippingPrice = itemsPrice > settings.shippingThreshold ? 0 : settings.flatShippingRate;
        const taxPrice = Number((settings.taxRate * itemsPrice).toFixed(2));
        const totalPrice = itemsPrice + shippingPrice + taxPrice;

        const order = new Order({
            orderItems: validItems.map(item => ({
                name: item.product?.name || 'Deleted Product',
                quantity: item.quantity,
                image: item.product?.image || '',
                priceAtPurchase: item.product?.price || item.priceAtAdd || 0,
                product: item.product?._id || item._id,
            })),
            user: req.user._id,
            shippingAddress,
            paymentMethod,
            itemsPrice,
            taxPrice,
            shippingPrice,
            totalPrice,
        });

        // Pre-check stock for all items
        for (const item of validItems) {
            if (item.product.countInStock < item.quantity) {
                res.status(400);
                throw new Error(`Insufficient stock for product: ${item.product.name}`);
            }
        }

        const createdOrder = await order.save();

        // 3. Atomically update inventory stock
        // We use findOneAndUpdate with a countInStock check to prevent race conditions
        const stockUpdatePromises = validItems.map(async (item) => {
            const updatedProduct = await item.product.constructor.findOneAndUpdate(
                {
                    _id: item.product._id,
                    countInStock: { $gte: item.quantity }
                },
                { $inc: { countInStock: -item.quantity } },
                { new: true }
            );

            if (!updatedProduct) {
                // Critical failure: stock was available during pre-check but taken before this update
                logger.fatal({
                    productId: item.product._id,
                    orderId: createdOrder._id
                }, 'Stock update race condition detected');
                throw new Error(`Failed to secure stock for ${item.product.name}. Please try again.`);
            }
        });

        await Promise.all(stockUpdatePromises);

        // Clear cart
        cart.items = [];
        await cart.save();

        res.status(201).json(createdOrder);
    } else {
        res.status(400);
        throw new Error('No order items');
    }
});

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate('user', 'name email').lean();

    if (order) {
        if (order.user._id.toString() === req.user._id.toString() || req.user.role === 'admin') {
            res.json(order);
        } else {
            res.status(401);
            throw new Error('Not authorized to view this order');
        }
    } else {
        res.status(404);
        throw new Error('Order not found');
    }
});

// @desc    Update order to paid
// @route   PUT /api/orders/:id/pay
// @access  Private
const updateOrderToPaid = asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);

    if (order) {
        order.isPaid = true;
        order.paidAt = Date.now();
        order.paymentResult = {
            id: req.body.id,
            status: req.body.status,
            update_time: req.body.update_time,
            email_address: req.body.email_address,
        };

        const updatedOrder = await order.save();
        res.json(updatedOrder);
    } else {
        res.status(404);
        throw new Error('Order not found');
    }
});

// @desc    Get logged in user orders
// @route   GET /api/orders/myorders
// @access  Private
const getMyOrders = asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort('-createdAt').lean();
    res.json(orders);
});

// @desc    Get all orders
// @route   GET /api/orders
// @access  Private/Admin
const getOrders = asyncHandler(async (req, res) => {
    const pageSize = Number(req.query.pageSize) || 10;
    const page = Number(req.query.pageNumber) || 1;

    const statusFilter = req.query.status ? { status: req.query.status } : {};

    const count = await Order.countDocuments({ ...statusFilter });
    const orders = await Order.find({ ...statusFilter })
        .populate('user', 'id name')
        .limit(pageSize)
        .skip(pageSize * (page - 1))
        .sort('-createdAt')
        .lean();

    res.json({ orders, page, pages: Math.ceil(count / pageSize), total: count });
});

// @desc    Update order to delivered
// @route   PUT /api/orders/:id/deliver
// @access  Private/Admin
const updateOrderToDelivered = asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);

    if (order) {
        order.isDelivered = true;
        order.deliveredAt = Date.now();
        order.status = 'delivered';

        const updatedOrder = await order.save();
        res.json(updatedOrder);
    } else {
        res.status(404);
        throw new Error('Order not found');
    }
});

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);

    if (order) {
        order.status = req.body.status || order.status;
        if (req.body.status === 'delivered') {
            order.isDelivered = true;
            order.deliveredAt = Date.now();
        }
        const updatedOrder = await order.save();
        res.json(updatedOrder);
    } else {
        res.status(404);
        throw new Error('Order not found');
    }
});

// @desc    Update order to paid (Admin manual)
// @route   PUT /api/orders/:id/pay-admin
// @access  Private/Admin
const updateOrderToPaidByAdmin = asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);

    if (order) {
        order.isPaid = true;
        order.paidAt = Date.now();
        order.status = 'processing'; // Usually moves to processing after payment

        const updatedOrder = await order.save();
        res.json(updatedOrder);
    } else {
        res.status(404);
        throw new Error('Order not found');
    }
});

// @desc    Verify payment (Admin/Automated)
// @route   POST /api/orders/:id/verify-payment
// @access  Private/Admin
const verifyPayment = asyncHandler(async (req, res) => {
    const { paymentIntentId } = req.body;
    const order = await Order.findById(req.params.id);

    if (order) {
        // Here we would typically call Stripe/PayPal API to verify
        // For now, we simulate success if the ID matches what we have or if it's a valid simulation

        // This is a placeholder for real verification logic
        const success = !!paymentIntentId;

        res.json({
            success,
            status: success ? 'verified' : 'failed'
        });
    } else {
        res.status(404);
        throw new Error('Order not found');
    }
});

module.exports = {
    addOrderItems,
    getOrderById,
    updateOrderToPaid,
    getMyOrders,
    getOrders,
    updateOrderToDelivered,
    updateOrderStatus,
    updateOrderToPaidByAdmin,
    verifyPayment
};
