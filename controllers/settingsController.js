const asyncHandler = require('express-async-handler');
const Settings = require('../models/Settings');

// @desc    Get settings
// @route   GET /api/settings
// @access  Public
const getSettings = asyncHandler(async (req, res) => {
    const settings = await Settings.findOne() || await Settings.create({});
    res.json(settings);
});

// @desc    Update settings
// @route   PUT /api/settings
// @access  Private/Admin
const updateSettings = asyncHandler(async (req, res) => {
    const settings = await Settings.findOne();
    if (settings) {
        settings.storeName = req.body.storeName || settings.storeName;
        settings.currency = req.body.currency || settings.currency;
        settings.currencySymbol = req.body.currencySymbol || settings.currencySymbol;
        settings.taxRate = req.body.taxRate || settings.taxRate;
        settings.shippingThreshold = req.body.shippingThreshold || settings.shippingThreshold;
        settings.flatShippingRate = req.body.flatShippingRate || settings.flatShippingRate;
        settings.contactEmail = req.body.contactEmail || settings.contactEmail;
        settings.maintenanceMode = req.body.maintenanceMode !== undefined ? req.body.maintenanceMode : settings.maintenanceMode;

        const updatedSettings = await settings.save();
        res.json(updatedSettings);
    } else {
        const newSettings = await Settings.create(req.body);
        res.json(newSettings);
    }
});

module.exports = { getSettings, updateSettings };
