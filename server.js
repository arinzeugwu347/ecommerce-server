const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const helmet = require('helmet');
const mongoSanitize = require('./middleware/sanitizeMiddleware');
const hpp = require('hpp');
const rateLimit = require('express-rate-limit');
const logger = require('./config/logger');
const maintenanceMode = require('./middleware/maintenanceMiddleware');

// Load env vars
dotenv.config();

// Attempt to fix SRV resolution issues in some environments
const dns = require('dns');
if (process.env.NODE_ENV !== 'production') {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
}

const app = express();

// Security Middleware (General Headers)
app.use(helmet());

// Middleware
app.use(cors({
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ["http://localhost:3000"],
    credentials: true,
}));

// Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again after 15 minutes'
});
app.use('/api/', limiter);

// Log requests
app.use((req, res, next) => {
    logger.info({
        method: req.method,
        url: req.url,
        ip: req.ip,
        user: req.user ? req.user.email : 'GUEST'
    }, 'Incoming Request');
    next();
});
// Webhook route (must be before express.json() for some providers)
app.use('/api/webhooks', require('./routes/webhookRoutes'));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(mongoSanitize);
app.use(hpp());

// Session Configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'secret',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGO_URI,
        collectionName: 'sessions'
    }),
    cookie: {
        maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
        secure: process.env.NODE_ENV === 'production',
    }
}));

const { optionalProtect } = require('./middleware/authMiddleware');
app.use(optionalProtect);
app.use(maintenanceMode);

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/cart', require('./routes/cartRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/upload', require('./routes/uploadRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/wishlist', require('./routes/wishlistRoutes'));

// Root route
app.get('/', (req, res) => {
    res.send('API is running...');
});

// Error handling middleware
app.use((err, req, res, next) => {
    const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    logger.error({
        message: err.message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
        path: req.path
    }, 'Server Error');

    res.status(statusCode).json({
        message: err.message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
});

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI, {
    family: 4
})
    .then(() => {
        logger.info('MongoDB connected successfully');
        const server = app.listen(PORT, () => {
            logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        });

        server.on('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                logger.error({ port: PORT }, 'Port is already in use. Please kill the process or use a different port.');
                process.exit(1);
            } else {
                logger.error({ error: err.message }, 'Server startup error');
                process.exit(1);
            }
        });
    })
    .catch((err) => {
        logger.error({
            error: err.message,
            stack: err.stack,
            mongoUri: process.env.MONGO_URI ? 'SET' : 'MISSING'
        }, 'MongoDB connection error');
        process.exit(1);
    });

// Handle unhandled rejections
process.on('unhandledRejection', (err) => {
    logger.fatal({
        error: err.message,
        stack: err.stack
    }, 'Unhandled promise rejection. Shutting down...');
    process.exit(1);
});
