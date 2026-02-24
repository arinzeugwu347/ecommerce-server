const asyncHandler = require('express-async-handler');
const Settings = require('../models/Settings');

const maintenanceMode = asyncHandler(async (req, res, next) => {
    const settings = await Settings.findOne();

    // If maintenance mode is off, proceed
    if (!settings || !settings.maintenanceMode) {
        return next();
    }

    // Allow access if it's an admin
    if (req.user && req.user.role === 'admin') {
        return next();
    }

    // List of allowed public routes even during maintenance
    // Note: /api/auth/login is needed to login as admin
    // Note: /api/settings is needed for the frontend to check status
    const allowedRoutes = [
        '/api/auth/login',
        '/api/settings',
    ];

    const isAllowed = allowedRoutes.some(route => req.originalUrl.startsWith(route));

    if (isAllowed) {
        return next();
    }

    // Block all other requests
    res.status(503).json({
        message: 'Store is currently under maintenance. Please try again later.',
        isMaintenance: true
    });
});

module.exports = maintenanceMode;
