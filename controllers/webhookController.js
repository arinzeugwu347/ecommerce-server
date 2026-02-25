const asyncHandler = require('express-async-handler');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Order = require('../models/Order');
const logger = require('../config/logger');

// @desc    Handle Stripe webhooks
// @route   POST /api/webhooks/stripe
// @access  Public
const handleStripeWebhook = asyncHandler(async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            sig,
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (err) {
        logger.error(`Webhook Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    switch (event.type) {
        case 'payment_intent.succeeded': {
            const paymentIntent = event.data.object;
            const orderId = paymentIntent.metadata.orderId;

            const order = await Order.findById(orderId);
            if (order) {
                order.isPaid = true;
                order.paidAt = Date.now();
                order.paymentResult = {
                    id: paymentIntent.id,
                    status: paymentIntent.status,
                    update_time: Date.now().toString(),
                    email_address: paymentIntent.receipt_email,
                };
                order.status = 'processing';
                await order.save();
                logger.info(`Order ${orderId} marked as paid via Stripe webhook`);
            }
            break;
        }
        default:
            logger.info(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
});

module.exports = { handleStripeWebhook };
