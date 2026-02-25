const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Category = require('../models/Category');
const logger = require('../config/logger');

// @desc    Fetch all products with pagination and search
// @route   GET /api/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
    // Support both 'limit' and 'pageSize' for flexibility
    const pageSize = Number(req.query.pageSize) || Number(req.query.limit) || 12;
    // Support both 'page' and 'pageNumber'
    const page = Number(req.query.pageNumber) || Number(req.query.page) || 1;

    const keyword = req.query.keyword
        ? {
            name: {
                $regex: req.query.keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
                $options: 'i',
            },
        }
        : {};

    let categoryFilter = {};
    if (req.query.category) {
        const foundCategory = await Category.findOne({ slug: req.query.category });
        if (foundCategory) {
            categoryFilter = { category: foundCategory.name };
        } else {
            categoryFilter = { category: { $regex: new RegExp(`^${req.query.category}$`, 'i') } };
        }
    }

    // Combine filters
    const filter = { ...keyword, ...categoryFilter };

    // Sorting logic
    let sort;
    switch (req.query.sort) {
        case 'newest':
            sort = { createdAt: -1 };
            break;
        case 'price-asc':
            sort = { price: 1 };
            break;
        case 'price-desc':
            sort = { price: -1 };
            break;
        case 'rating':
            sort = { rating: -1 };
            break;
        default:
            sort = { createdAt: -1 };
    }

    const count = await Product.countDocuments(filter);
    const products = await Product.find(filter)
        .limit(pageSize)
        .skip(pageSize * (page - 1))
        .sort(sort)
        .lean();

    res.json({ products, page, pages: Math.ceil(count / pageSize), total: count });
});

// @desc    Fetch single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = asyncHandler(async (req, res) => {
    const product = await Product.findOne({
        $or: [{ _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }, { slug: req.params.id }]
    })
        .populate('reviews.user', 'name')
        .lean();

    if (product) {
        res.json(product);
    } else {
        res.status(404);
        throw new Error('Product not found');
    }
});

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private/Admin
const deleteProduct = asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (product) {
        await product.deleteOne();
        res.json({ message: 'Product removed' });
    } else {
        res.status(404);
        throw new Error('Product not found');
    }
});

const createProduct = asyncHandler(async (req, res) => {
    const {
        name,
        price,
        description,
        image,
        brand,
        category,
        countInStock,
        images,
        discountPrice
    } = req.body;

    // Generate slug from name
    let slug = name
        ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
        : `product-${Date.now()}`;

    // Ensure slug uniqueness
    const slugExists = await Product.findOne({ slug });
    if (slugExists) {
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const product = new Product({
        name: name || 'Sample Name',
        price: price || 0,
        discountPrice: discountPrice || 0,
        user: req.user._id,
        image: image || '/images/sample.jpg',
        brand: brand || 'Sample Brand',
        category: category || 'Sample Category',
        countInStock: countInStock || 0,
        numReviews: 0,
        description: description || 'Sample Description',
        images: images || [],
        slug
    });

    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
});

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private/Admin
const updateProduct = asyncHandler(async (req, res) => {
    const {
        name,
        price,
        description,
        image,
        images,
        brand,
        category,
        countInStock,
        isFeatured,
        slug,
        discountPrice
    } = req.body;

    const product = await Product.findById(req.params.id);

    if (product) {
        const nameChanged = name && name !== product.name;

        product.name = name || product.name;
        product.price = price || product.price;
        product.description = description || product.description;
        product.image = image || product.image;
        product.images = images || product.images;
        product.brand = brand || product.brand;
        product.category = category || product.category;
        product.countInStock = countInStock || product.countInStock;
        product.isFeatured = isFeatured !== undefined ? isFeatured : product.isFeatured;
        product.discountPrice = discountPrice !== undefined ? discountPrice : product.discountPrice;

        // Auto-generate slug if not provided or if name changed and slug was default/sample
        if (slug) {
            product.slug = slug;
        } else if (nameChanged || !product.slug || product.slug.startsWith('sample-') || product.slug.startsWith('new-product-')) {
            product.slug = product.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)+/g, '');

            // Ensure uniqueness if slug already exists for another product
            const slugExists = await Product.findOne({ slug: product.slug, _id: { $ne: product._id } });
            if (slugExists) {
                product.slug = `${product.slug}-${Date.now().toString().slice(-4)}`;
            }
        }

        const updatedProduct = await product.save();
        res.json(updatedProduct);
    } else {
        res.status(404);
        throw new Error('Product not found');
    }
});

// @desc    Create new review
// @route   POST /api/products/:id/reviews
// @access  Private
const createProductReview = asyncHandler(async (req, res) => {
    const { rating, comment } = req.body;

    if (!req.user) {
        res.status(401);
        throw new Error('Not authorized, user not found');
    }

    const product = await Product.findOne({
        $or: [{ _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }, { slug: req.params.id }]
    });

    if (product) {
        const alreadyReviewed = product.reviews.find(
            (r) => r.user && r.user.toString() === req.user._id.toString()
        );

        if (alreadyReviewed) {
            res.status(400);
            throw new Error('Product already reviewed');
        }

        const review = {
            name: req.user.name,
            rating: Number(rating),
            comment,
            user: req.user._id,
        };

        product.reviews.push(review);
        product.numReviews = product.reviews.length;
        product.rating =
            product.reviews.reduce((acc, item) => item.rating + acc, 0) /
            product.reviews.length;

        try {
            await product.save();
            res.status(201).json({ message: 'Review added' });
        } catch (error) {
            logger.error({ error: error.message, productId: product._id }, 'Failed to save product review');
            res.status(500);
            throw new Error('Failed to save review', { cause: error });
        }
    } else {
        res.status(404);
        throw new Error('Product not found');
    }
});

// @desc    Delete a review
// @route   DELETE /api/products/:id/reviews
// @access  Private
const deleteProductReview = asyncHandler(async (req, res) => {
    const { reviewId } = req.body;

    const product = await Product.findOne({
        $or: [{ _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }, { slug: req.params.id }]
    });

    if (product) {
        const review = product.reviews.find((r) => r._id.toString() === reviewId);

        if (!review) {
            res.status(404);
            throw new Error('Review not found');
        }

        // Check if the user is the review author or an admin
        if (review.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            res.status(403);
            throw new Error('Not authorized to delete this review');
        }

        // Remove the review
        product.reviews = product.reviews.filter((r) => r._id.toString() !== reviewId);

        product.numReviews = product.reviews.length;

        if (product.numReviews > 0) {
            product.rating =
                product.reviews.reduce((acc, item) => item.rating + acc, 0) /
                product.reviews.length;
        } else {
            product.rating = 0;
        }

        await product.save();
        res.json({ message: 'Review deleted successfully' });
    } else {
        res.status(404);
        throw new Error('Product not found');
    }
});

// @desc    Get top rated products
// @route   GET /api/products/top
// @access  Public
const getTopProducts = asyncHandler(async (req, res) => {
    const products = await Product.find({}).sort({ rating: -1 }).limit(3).lean();
    res.json(products);
});

// @desc    Get all unique categories
// @route   GET /api/products/categories
// @access  Public
const getCategories = asyncHandler(async (req, res) => {
    // Attempt to get from Category model first for more metadata if needed
    const categoryDocs = await Category.find({}).lean();
    if (categoryDocs.length > 0) {
        res.json(categoryDocs);
    } else {
        const categories = await Product.distinct('category');
        // Map strings to objects for frontend consistency
        res.json(categories.map(cat => ({
            name: cat,
            slug: cat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
        })));
    }
});

module.exports = {
    getProducts,
    getProductById,
    deleteProduct,
    createProduct,
    updateProduct,
    createProductReview,
    deleteProductReview,
    getTopProducts,
    getCategories
};
