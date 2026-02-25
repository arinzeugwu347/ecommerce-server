const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');

// @desc    Get dashboard statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
const getDashboardStats = asyncHandler(async (req, res) => {
    const productCount = await Product.countDocuments();
    await Order.countDocuments();
    const userCount = await User.countDocuments();

    const salesTotalData = await Order.aggregate([
        { $match: { isPaid: true } },
        { $group: { _id: null, totalSales: { $sum: '$totalPrice' } } },
    ]);

    const totalSales = salesTotalData.length > 0 ? salesTotalData[0].totalSales : 0;

    // Separate counts for better clarity
    const paidOrderCount = await Order.countDocuments({ isPaid: true });
    const pendingOrderCount = await Order.countDocuments({ isPaid: false });

    // 1. Calculate Time Ranges for Trend Comparisons
    const days = parseInt(req.query.days) || 30;
    const now = new Date();
    const lastRange = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const prevRange = new Date(now.getTime() - (days * 2) * 24 * 60 * 60 * 1000);

    // Current period stats (last X days)
    const currentPeriodStats = await Order.aggregate([
        { $match: { isPaid: true, paidAt: { $gte: lastRange } } },
        {
            $group: {
                _id: null,
                sales: { $sum: "$totalPrice" },
                orders: { $sum: 1 }
            }
        }
    ]);

    // Previous period stats (X-2X days ago)
    const prevPeriodStats = await Order.aggregate([
        { $match: { isPaid: true, paidAt: { $gte: prevRange, $lt: lastRange } } },
        {
            $group: {
                _id: null,
                sales: { $sum: "$totalPrice" },
                orders: { $sum: 1 }
            }
        }
    ]);

    // User growth
    const currentUsers = await User.countDocuments({ createdAt: { $gte: lastRange } });
    const prevUsers = await User.countDocuments({ createdAt: { $gte: prevRange, $lt: lastRange } });

    const currSales = currentPeriodStats[0]?.sales || 0;
    const prevSales = prevPeriodStats[0]?.sales || 0;
    const currOrders = currentPeriodStats[0]?.orders || 0;
    const prevOrders = prevPeriodStats[0]?.orders || 0;

    const calculateTrend = (curr, prev) => {
        if (prev === 0) return curr > 0 ? "+100%" : "0%";
        const diff = ((curr - prev) / prev) * 100;
        return `${diff > 0 ? '+' : ''}${diff.toFixed(1)}%`;
    };

    const salesTrend = calculateTrend(currSales, prevSales);
    const ordersTrend = calculateTrend(currOrders, prevOrders);
    const usersTrend = calculateTrend(currentUsers, prevUsers);

    // Daily sales for the last 30 days
    const dailySales = await Order.aggregate([
        {
            $match: {
                isPaid: true,
                paidAt: { $gte: lastRange }
            }
        },
        {
            $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt" } },
                sales: { $sum: "$totalPrice" }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    // Generate all dates in range
    const allDates = [];
    for (let i = 0; i < days; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        allDates.unshift(d.toISOString().split('T')[0]);
    }

    const salesMap = dailySales.reduce((acc, item) => {
        acc[item._id] = item.sales;
        return acc;
    }, {});

    const salesData = allDates.map(date => ({
        date,
        sales: salesMap[date] || 0
    }));

    const recentOrders = await Order.find({})
        .populate('user', 'name')
        .sort('-createdAt')
        .limit(5)
        .lean();

    const lowStockProducts = await Product.find({ countInStock: { $lt: 5 } })
        .limit(5)
        .lean();

    // Sales by Category
    const salesByCategory = await Order.aggregate([
        { $match: { isPaid: true } },
        { $unwind: '$orderItems' },
        {
            $lookup: {
                from: 'products',
                localField: 'orderItems.product',
                foreignField: '_id',
                as: 'productDetails'
            }
        },
        { $unwind: '$productDetails' },
        {
            $group: {
                _id: '$productDetails.category',
                revenue: { $sum: { $multiply: ['$orderItems.priceAtPurchase', '$orderItems.quantity'] } }
            }
        },
        { $sort: { revenue: -1 } }
    ]);

    res.json({
        stats: {
            sales: totalSales,
            orders: paidOrderCount,
            pendingOrders: pendingOrderCount,
            products: productCount,
            users: userCount,
            salesTrend,
            ordersTrend,
            usersTrend
        },
        salesData,
        recentOrders,
        lowStockProducts,
        salesByCategory
    });
});

module.exports = { getDashboardStats };
