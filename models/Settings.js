const mongoose = require('mongoose');

const settingsSchema = mongoose.Schema(
    {
        storeName: { type: String, default: 'Antigravity Store' },
        currency: { type: String, default: 'USD' },
        currencySymbol: { type: String, default: '$' },
        taxRate: { type: Number, default: 0.15 },
        shippingThreshold: { type: Number, default: 100 },
        flatShippingRate: { type: Number, default: 10 },
        contactEmail: { type: String, default: 'support@example.com' },
        maintenanceMode: { type: Boolean, default: false },
    },
    { timestamps: true }
);

const Settings = mongoose.model('Settings', settingsSchema);
module.exports = Settings;
