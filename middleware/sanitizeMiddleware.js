const logger = require('../config/logger');

/**
 * Custom middleware to sanitize request data against MongoDB Operator Injection.
 */
const deepSanitize = (obj, seen = new WeakSet()) => {
    // Basic types and null
    if (!obj || typeof obj !== 'object') {
        return obj;
    }

    // Circular reference protection
    if (seen.has(obj)) {
        return obj;
    }
    seen.add(obj);

    // Only sanitize plain objects and arrays
    const isPlainObject = Object.getPrototypeOf(obj) === Object.prototype || Object.getPrototypeOf(obj) === null;
    const isArray = Array.isArray(obj);

    if (isPlainObject || isArray) {
        for (const key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                if (key.startsWith('$') || key.includes('.')) {
                    logger.warn({ key, context: 'Sanitization' }, 'Removed prohibited MongoDB operator/dot');
                    try {
                        delete obj[key];
                    } catch (e) {
                        logger.error({ key, error: e.message }, 'Failed to delete prohibited key - object might be frozen');
                    }
                } else {
                    deepSanitize(obj[key], seen);
                }
            }
        }
    }
    return obj;
};

const sanitizeMiddleware = (req, res, next) => {
    try {
        if (req.body) deepSanitize(req.body);

        // Sanitize query and params carefully as they might be getters or frozen
        // If they are read-only, we skip deletion but still log the warning
        if (req.query) {
            for (const key in req.query) {
                if (key.startsWith('$') || key.includes('.')) {
                    logger.warn({ key, context: 'Query Sanitization' }, 'Attempting to remove prohibited key from query');
                    try {
                        // Check if property is configurable
                        const desc = Object.getOwnPropertyDescriptor(req.query, key);
                        if (desc && desc.configurable === false) {
                            logger.error({ key }, 'Query param is not configurable, skipping deletion');
                            continue;
                        }
                        delete req.query[key];
                    } catch (e) {
                        logger.error({ key, error: e.message }, 'Could not delete query param - might be read-only or frozen');
                    }
                } else if (typeof req.query[key] === 'object') {
                    deepSanitize(req.query[key]);
                }
            }
        }

        if (req.params) {
            for (const key in req.params) {
                if (key.startsWith('$') || key.includes('.')) {
                    logger.warn({ key, context: 'Params Sanitization' }, 'Attempting to remove prohibited key from params');
                    try {
                        delete req.params[key];
                    } catch (e) {
                        logger.error({ key }, 'Could not delete route param - might be read-only');
                    }
                } else if (typeof req.params[key] === 'object') {
                    deepSanitize(req.params[key]);
                }
            }
        }

        next();
    } catch (error) {
        logger.error({ error: error.message, stack: error.stack }, 'Sanitization Middleware Crash');
        // Continue anyway to avoid blocking the whole app if sanitization fails
        next();
    }
};

module.exports = sanitizeMiddleware;
