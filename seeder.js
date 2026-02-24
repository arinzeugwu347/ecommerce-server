const dotenv = require('dotenv');
const mongoose = require('mongoose');
const colors = require('colors');
const User = require('./models/User');
const Product = require('./models/Product');
const Category = require('./models/Category');
const Order = require('./models/Order');
const Cart = require('./models/Cart');
const Settings = require('./models/Settings');

dotenv.config();

mongoose.connect(process.env.MONGO_URI);

const importData = async () => {
    try {
        await Order.deleteMany();
        await Product.deleteMany();
        await User.deleteMany();
        await Cart.deleteMany();
        await Settings.deleteMany();
        await Category.deleteMany();

        await Category.create([
            { name: 'Electronics', slug: 'electronics' },
            { name: 'Fashion', slug: 'fashion' },
            { name: 'Home & Garden', slug: 'home-garden' },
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

        await Product.create([
            {
                user: adminUser._id,
                name: 'Modern Smartphone',
                image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=60',
                brand: 'TechCo',
                category: 'Electronics',
                description: 'A cutting-edge smartphone with a high-resolution display and powerful processor.',
                price: 799.99,
                countInStock: 25,
                rating: 4.5,
                numReviews: 10,
                slug: 'modern-smartphone',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Wireless Headphones',
                image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=60',
                brand: 'AudioPhile',
                category: 'Electronics',
                description: 'Noise-canceling over-ear headphones with superior sound quality.',
                price: 249.99,
                countInStock: 15,
                rating: 4.8,
                numReviews: 8,
                slug: 'wireless-headphones',
                isFeatured: true,
            },
            {
                user: adminUser._id,
                name: 'Comfortable Sneakers',
                image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=60',
                brand: 'FitWalk',
                category: 'Fashion',
                description: 'Lightweight and breathable sneakers perfect for daily workouts.',
                price: 89.99,
                countInStock: 50,
                rating: 4.2,
                numReviews: 15,
                slug: 'comfortable-sneakers',
                isFeatured: false,
            }
        ]);

        console.log('Data Imported!'.green.inverse);
        process.exit();
    } catch (error) {
        console.error(`${error}`.red.inverse);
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

        console.log('Data Destroyed!'.red.inverse);
        process.exit();
    } catch (error) {
        console.error(`${error}`.red.inverse);
        process.exit(1);
    }
};

if (process.argv[2] === '-d') {
    destroyData();
} else {
    importData();
}
