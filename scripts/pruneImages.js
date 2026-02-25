const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const Product = require(path.join(__dirname, '../models/Product'));
const https = require('https');
const http = require('http');
const logger = require('../config/logger');

dotenv.config({ path: path.join(__dirname, '../.env') });

const dns = require('dns');
if (process.env.NODE_ENV !== 'production') {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
}

const checkUrl = (url) => {
    return new Promise((resolve) => {
        if (!url || !url.startsWith('http')) {
            return resolve(false);
        }

        const client = url.startsWith('https') ? https : http;

        try {
            const req = client.get(url, (res) => {
                // If status is 200-399, we consider it "found"
                resolve(res.statusCode >= 200 && res.statusCode < 400);
                res.resume(); // consume response data to free up memory
            });

            req.on('error', () => {
                resolve(false);
            });

            req.setTimeout(5000, () => {
                req.destroy();
                resolve(false);
            });
        } catch {
            resolve(false);
        }
    });
};

const dryRun = process.argv.includes('--dry-run');

const pruneImages = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        logger.info('Connected to MongoDB');
        if (dryRun) logger.warn('*** DRY RUN MODE - No changes will be saved ***');

        const products = await Product.find({});
        logger.info(`Checking ${products.length} products...`);

        let removedCount = 0;
        let updatedCount = 0;

        for (const product of products) {
            // Check main image
            const isMainImageValid = await checkUrl(product.image);

            if (!isMainImageValid) {
                logger.info(`[${dryRun ? 'WOULD REMOVE' : 'REMOVING'}] Product "${product.name}" - Main image broken: ${product.image}`);
                if (!dryRun) await Product.findByIdAndDelete(product._id);
                removedCount++;
                continue; // Move to next product
            }

            // Check additional images array
            if (product.images && product.images.length > 0) {
                const originalLength = product.images.length;
                const validImages = [];

                for (const imgUrl of product.images) {
                    if (await checkUrl(imgUrl)) {
                        validImages.push(imgUrl);
                    } else {
                        logger.info(`[${dryRun ? 'WOULD CLEANUP' : 'CLEANUP'}] Product "${product.name}" - Removing broken sub-image: ${imgUrl}`);
                    }
                }

                if (validImages.length !== originalLength) {
                    product.images = validImages;
                    if (!dryRun) await product.save();
                    updatedCount++;
                }
            }
        }

        logger.info('-----------------------------------');
        logger.info('Cleanup Complete!');
        logger.info(`Products Removed (broken main image): ${removedCount}`);
        logger.info(`Products Updated (removed broken sub-images): ${updatedCount}`);

        process.exit(0);
    } catch (error) {
        logger.error({ error: error.message }, 'Error during cleanup');
        process.exit(1);
    }
};

pruneImages();
