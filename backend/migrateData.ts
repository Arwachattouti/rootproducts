import mongoose from 'mongoose';
import dotenv from 'dotenv';
import ProductModel from './src/models/ProductModel';

dotenv.config();

const migrateProducts = async () => {
    try {
        const fullUri = process.env.MONGO_URI || 'mongodb://localhost:27017/rootproducts';
        console.log('Attempting to connect to:', fullUri);
        
        await mongoose.connect(fullUri);
        console.log('Connected to MongoDB for migration...');

        const products = await ProductModel.find({});
        console.log(`Found ${products.length} products to migrate.`);

        for (const product of products) {
            // Log de l'état actuel
            console.log(`Checking product: ${product.name} (ID: ${product._id})`);

            // Si le produit n'a pas encore de variations, on transforme ses champs actuels en une variation unique
            if (!product.variations || product.variations.length === 0) {
                const initialVariation = {
                    weight: product.weight || 'Unique',
                    price: product.price || 0,
                    countInStock: product.countInStock || 0,
                    originalPrice: product.originalPrice
                };

                product.variations = [initialVariation];
                
                // On initialise aussi le SEO s'il n'existe pas
                if (!product.seo || !product.seo.title) {
                    product.seo = {
                        title: product.name,
                        description: product.description ? product.description.substring(0, 160) : '',
                        keywords: [product.category].filter(Boolean)
                    };
                }

                await product.save();
                console.log(`✅ Migrated: ${product.name}`);
            } else {
                console.log(`⏭️ Skipped (already has variations): ${product.name}`);
            }
        }

        console.log('🎉 Migration completed successfully.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
};

migrateProducts();
