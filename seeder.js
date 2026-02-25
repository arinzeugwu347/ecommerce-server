require('dotenv').config();
const _path = require('node:path');

// Attempt to fix SRV resolution issues in some environments
if (process.env.NODE_ENV !== 'production') {
    require('node:dns').setServers(['8.8.8.8', '8.8.4.4']);
}

const mongoose = require('mongoose');
const User = require('./models/User');
const Product = require('./models/Product');
const Category = require('./models/Category');
const Order = require('./models/Order');
const Cart = require('./models/Cart');
const Settings = require('./models/Settings');
const Wishlist = require('./models/Wishlist');
const logger = require('./config/logger');

const importData = async () => {
    try {
        await Order.deleteMany();
        await Product.deleteMany();
        await User.deleteMany();
        await Cart.deleteMany();
        await Settings.deleteMany();
        await Category.deleteMany();
        await Wishlist.deleteMany();

        await Category.create([
            { name: 'Electronics', slug: 'electronics' },
            { name: 'Fashion', slug: 'fashion' },
            { name: 'Home & Garden', slug: 'home-garden' },
            { name: 'Sports & Outdoors', slug: 'sports-outdoors' },
            { name: 'Beauty', slug: 'beauty' },
            { name: 'Toys', slug: 'toys' },
        ]);

        const adminUser = await User.create({
            name: 'Admin User',
            email: 'admin@example.com',
            password: 'password123',
            role: 'admin',
        });

        await Settings.create({
            storeName: 'E-Shop Demo',
            taxRate: 0.15,
            shippingThreshold: 100,
            flatShippingRate: 10,
            currency: 'USD',
        });

        const products = [
            // --- Electronics (5 products, 2 featured) ---
            {
                user: adminUser._id,
                name: 'Modern Smartphone Pro',
                image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=60',
                brand: 'TechCo',
                category: 'Electronics',
                description: 'A cutting-edge smartphone with a high-resolution display and powerful processor.',
                price: 999.99,
                countInStock: 25,
                rating: 4.8,
                numReviews: 10,
                slug: 'modern-smartphone-pro',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Wireless Noise Canceling Headphones',
                image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=60',
                brand: 'AudioPhile',
                category: 'Electronics',
                description: 'Experience immersive sound with active noise cancellation technology.',
                price: 299.99,
                countInStock: 15,
                rating: 4.9,
                numReviews: 12,
                slug: 'wireless-noise-canceling-headphones',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: '4K Ultra Slim Monitor',
                image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=800&auto=format&fit=crop&q=60',
                brand: 'ViewMaster',
                category: 'Electronics',
                description: 'See every detail with this stunning 4K ultra-slim desktop monitor.',
                price: 349.99,
                countInStock: 8,
                rating: 4.5,
                numReviews: 4,
                slug: '4k-ultra-slim-monitor',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Mechanical Gaming Keyboard',
                image: 'https://images.unsplash.com/photo-1618384800394-2456b9c96901?w=800&auto=format&fit=crop&q=60',
                brand: 'GameClick',
                category: 'Electronics',
                description: 'Tactile and responsive gaming keyboard with RGB backlighting.',
                price: 129.99,
                countInStock: 20,
                rating: 4.6,
                numReviews: 15,
                slug: 'mechanical-gaming-keyboard',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Fast Charging Power Bank',
                image: 'https://images.unsplash.com/photo-1625842268584-8f3bf9ff16a0?w=800&auto=format&fit=crop&q=60',
                brand: 'JuiceUp',
                category: 'Electronics',
                description: 'High-capacity power bank with ultra-fast charging capabilities.',
                price: 49.99,
                countInStock: 40,
                rating: 4.3,
                numReviews: 8,
                slug: 'fast-charging-power-bank',
                isFeatured: false,
            },

            // --- Fashion (5 products, 2 featured) ---
            {
                user: adminUser._id,
                name: 'Classic Leather Watch',
                image: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=800&auto=format&fit=crop&q=60',
                brand: 'TimeLess',
                category: 'Fashion',
                description: 'Elegant leather-strap watch for a sophisticated and timeless look.',
                price: 149.99,
                countInStock: 12,
                rating: 4.7,
                numReviews: 9,
                slug: 'classic-leather-watch',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Lightweight Running Sneakers',
                image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=60',
                brand: 'SpeedRun',
                category: 'Fashion',
                description: 'Super-lightweight sneakers designed for maximum speed and comfort.',
                price: 89.99,
                countInStock: 30,
                rating: 4.4,
                numReviews: 20,
                slug: 'lightweight-running-sneakers',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Denim Jacket',
                image: 'https://images.unsplash.com/photo-1576905341935-4220b3a4a08d?w=800&auto=format&fit=crop&q=60',
                brand: 'UrbanStyle',
                category: 'Fashion',
                description: 'A classic denim jacket that never goes out of style.',
                price: 69.99,
                countInStock: 25,
                rating: 4.2,
                numReviews: 11,
                slug: 'denim-jacket',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Cotton Polo Shirt',
                image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=800&auto=format&fit=crop&q=60',
                brand: 'PureCloth',
                category: 'Fashion',
                description: 'Breathable and soft cotton polo shirt for casual days.',
                price: 39.99,
                countInStock: 45,
                rating: 4.1,
                numReviews: 14,
                slug: 'cotton-polo-shirt',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Woolen Scarf',
                image: 'https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?w=800&auto=format&fit=crop&q=60',
                brand: 'WinterWrap',
                category: 'Fashion',
                description: 'Stay warm and stylish with this high-quality woolen scarf.',
                price: 24.99,
                countInStock: 50,
                rating: 4.5,
                numReviews: 6,
                slug: 'woolen-scarf',
                isFeatured: false,
            },

            // --- Home & Garden (5 products, 2 featured) ---
            {
                user: adminUser._id,
                name: 'Automatic Espresso Machine',
                image: 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=800&auto=format&fit=crop&q=60',
                brand: 'JavaJoy',
                category: 'Home & Garden',
                description: 'Brew barista-quality coffee at home with this fully automatic machine.',
                price: 599.99,
                countInStock: 10,
                rating: 4.9,
                numReviews: 25,
                slug: 'automatic-espresso-machine',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Minimalist Floor Lamp',
                image: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=800&auto=format&fit=crop&q=60',
                brand: 'Lumina',
                category: 'Home & Garden',
                description: 'Sleek and minimalist floor lamp to brighten up any modern living space.',
                price: 119.99,
                countInStock: 18,
                rating: 4.6,
                numReviews: 7,
                slug: 'minimalist-floor-lamp',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Non-Stick Cookware Set',
                image: 'https://images.unsplash.com/photo-1583210452924-4f056d687440?w=800&auto=format&fit=crop&q=60',
                brand: 'ChefChoice',
                category: 'Home & Garden',
                description: 'A 10-piece non-stick cookware set for effortless healthy cooking.',
                price: 199.99,
                countInStock: 15,
                rating: 4.7,
                numReviews: 12,
                slug: 'non-stick-cookware-set',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Memory Foam Pillow',
                image: 'https://images.unsplash.com/photo-1631677461626-4740e2b4f2a7?w=800&auto=format&fit=crop&q=60',
                brand: 'RestWell',
                category: 'Home & Garden',
                description: 'Ergonomic memory foam pillow for a deeper and more restful sleep.',
                price: 49.99,
                countInStock: 35,
                rating: 4.5,
                numReviews: 18,
                slug: 'memory-foam-pillow',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Succulent Plant Set',
                image: 'https://images.unsplash.com/photo-1509423350716-97f9360b4e10?w=800&auto=format&fit=crop&q=60',
                brand: 'GreenThumb',
                category: 'Home & Garden',
                description: 'A collection of 3 beautiful, low-maintenance succulent plants.',
                price: 29.99,
                countInStock: 40,
                rating: 4.8,
                numReviews: 22,
                slug: 'succulent-plant-set',
                isFeatured: false,
            },

            // --- Sports & Outdoors (5 products, 2 featured) ---
            {
                user: adminUser._id,
                name: 'Anti-Slip Yoga Mat',
                image: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&auto=format&fit=crop&q=60',
                brand: 'ZenFlow',
                category: 'Sports & Outdoors',
                description: 'Extra thick and anti-slip and eco-friendly yoga mat for all levels.',
                price: 54.99,
                countInStock: 25,
                rating: 4.8,
                numReviews: 30,
                slug: 'anti-slip-yoga-mat',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Adjustable Dumbbell Set',
                image: 'https://images.unsplash.com/photo-1586406472064-964648785002?w=800&auto=format&fit=crop&q=60',
                brand: 'IronStrength',
                category: 'Sports & Outdoors',
                description: 'Compact and adjustable dumbbell set for versatile home workouts.',
                price: 249.99,
                countInStock: 12,
                rating: 4.7,
                numReviews: 15,
                slug: 'adjustable-dumbbell-set',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Camping Tent 4-Person',
                image: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&auto=format&fit=crop&q=60',
                brand: 'OutdoorLife',
                category: 'Sports & Outdoors',
                description: 'Spacious and durable 4-person camping tent for all your adventures.',
                price: 189.99,
                countInStock: 10,
                rating: 4.6,
                numReviews: 9,
                slug: 'camping-tent-4-person',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Pro Soccer Ball',
                image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=60',
                brand: 'GoalKick',
                category: 'Sports & Outdoors',
                description: 'Official size and weight professional-grade soccer ball.',
                price: 29.99,
                countInStock: 50,
                rating: 4.5,
                numReviews: 14,
                slug: 'pro-soccer-ball',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Cycling Water Bottle',
                image: 'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&auto=format&fit=crop&q=60',
                brand: 'HydroCyclist',
                category: 'Sports & Outdoors',
                description: 'Insulated water bottle to keep your drinks cold during long rides.',
                price: 19.99,
                countInStock: 100,
                rating: 4.4,
                numReviews: 21,
                slug: 'cycling-water-bottle',
                isFeatured: false,
            },

            // --- Beauty (5 products, 2 featured) ---
            {
                user: adminUser._id,
                name: 'Hyaluronic Acid Moisturizer',
                image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=60',
                brand: 'SkinGlow',
                category: 'Beauty',
                description: 'Deeply hydrating moisturizer with pure hyaluronic acid for radiant skin.',
                price: 49.99,
                countInStock: 35,
                rating: 4.9,
                numReviews: 45,
                slug: 'hyaluronic-acid-moisturizer',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Luxury Eau de Parfum',
                image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&auto=format&fit=crop&q=60',
                brand: 'Essence',
                category: 'Beauty',
                description: 'A captivating and long-lasting floral fragrance for all occasions.',
                price: 120.00,
                countInStock: 15,
                rating: 4.8,
                numReviews: 18,
                slug: 'luxury-eau-de-parfum',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Matte Liquid Lipstick',
                image: 'https://images.unsplash.com/photo-1586776977607-310e9c725c37?w=800&auto=format&fit=crop&q=60',
                brand: 'ColorPop',
                category: 'Beauty',
                description: 'Highly pigmented matte liquid lipstick for all-day wear.',
                price: 19.99,
                countInStock: 60,
                rating: 4.3,
                numReviews: 25,
                slug: 'matte-liquid-lipstick',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Silk Face Serum',
                image: 'https://images.unsplash.com/photo-1617897903246-719242758050?w=800&auto=format&fit=crop&q=60',
                brand: 'SilkSkin',
                category: 'Beauty',
                description: 'Ultra-smoothing and anti-aging face serum with real silk extracts.',
                price: 79.99,
                countInStock: 20,
                rating: 4.7,
                numReviews: 12,
                slug: 'silk-face-serum',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Jade Facial Roller',
                image: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=800&auto=format&fit=crop&q=60',
                brand: 'SelfCare',
                category: 'Beauty',
                description: 'Traditional jade roller to promote lymphatic drainage and skin cooling.',
                price: 24.99,
                countInStock: 40,
                rating: 4.6,
                numReviews: 22,
                slug: 'jade-facial-roller',
                isFeatured: false,
            },

            // --- Toys (5 products, 2 featured) ---
            {
                user: adminUser._id,
                name: 'Remote Control Off-Roader',
                image: 'https://images.unsplash.com/photo-1594787318286-3d835c1d207f?w=800&auto=format&fit=crop&q=60',
                brand: 'DriveMax',
                category: 'Toys',
                description: 'High-speed remote control car capable of tackling tough outdoor terrains.',
                price: 59.99,
                countInStock: 20,
                rating: 4.7,
                numReviews: 14,
                slug: 'remote-control-off-roader',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Colorful Building Blocks Set',
                image: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=800&auto=format&fit=crop&q=60',
                brand: 'KidBuild',
                category: 'Toys',
                description: 'A 500-piece set of colorful building blocks to spark creativity in children.',
                price: 44.99,
                countInStock: 30,
                rating: 4.9,
                numReviews: 35,
                slug: 'colorful-building-blocks-set',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Educational Solar Robot Kit',
                image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&auto=format&fit=crop&q=60',
                brand: 'StemKids',
                category: 'Toys',
                description: 'Build and power your own robot with this eco-friendly solar kit.',
                price: 34.99,
                countInStock: 25,
                rating: 4.8,
                numReviews: 19,
                slug: 'educational-solar-robot-kit',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Soft Plush Teddy Bear',
                image: 'https://images.unsplash.com/photo-1559454403-b8fb88521f11?w=800&auto=format&fit=crop&q=60',
                brand: 'Huggy',
                category: 'Toys',
                description: 'The softest and cuddliest teddy bear, perfect for kids of all ages.',
                price: 19.99,
                countInStock: 50,
                rating: 5.0,
                numReviews: 40,
                slug: 'soft-plush-teddy-bear',
                isFeatured: false,
            },
            {
                user: adminUser._id,
                name: 'Beginners Arts & Crafts Set',
                image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=800&auto=format&fit=crop&q=60',
                brand: 'ArtPlay',
                category: 'Toys',
                description: 'Everything you need to start your first masterpieces.',
                price: 29.99,
                countInStock: 35,
                rating: 4.6,
                numReviews: 12,
                slug: 'beginners-arts-crafts-set',
                isFeatured: false,
            }
        ];

        await Product.create(products);

        logger.info('Data Imported!');
        process.exit();
    } catch (error) {
        logger.error({ error: error.message }, 'Error in seeder');
        process.exit(1);
    }
};

const destroyData = async () => {
    try {
        await Order.deleteMany();
        await Product.deleteMany();
        await User.deleteMany();
        await Cart.deleteMany();
        await Settings.deleteMany();
        await Category.deleteMany();
        await Wishlist.deleteMany();

        logger.info('Data Destroyed!');
        process.exit();
    } catch (error) {
        logger.error({ error: error.message }, 'Error destroying data');
        process.exit(1);
    }
};

mongoose.connect(process.env.MONGO_URI);

if (process.argv[2] === '-d') {
    destroyData();
} else {
    importData();
}
