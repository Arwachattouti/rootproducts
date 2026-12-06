import mongoose from 'mongoose';
import ProductModel from '../models/ProductModel';
import OrderModel from '../models/OrderModel';
import UserModel from '../models/UserModel';
import { logger } from '../utils/logger';

/**
 * Supprime l'ancien index texte d'une collection s'il existe,
 * afin d'éviter le conflit "IndexOptionsConflict" quand on change
 * les champs couverts par l'index texte.
 */
const dropExistingTextIndex = async (model: typeof ProductModel) => {
  try {
    const existingIndexes = await model.collection.indexes();
    const oldTextIndex = existingIndexes.find(
      (idx: any) => idx.textIndexVersion !== undefined
    );

    if (oldTextIndex && oldTextIndex.name) {
      await model.collection.dropIndex(oldTextIndex.name);
      logger.info(`🗑️  Ancien index texte supprimé: ${oldTextIndex.name}`);
    }
  } catch (dropError) {
    // Pas grave si aucun index texte n'existe encore (premier lancement)
    logger.warn('Aucun index texte existant à supprimer (ou erreur mineure)', { dropError });
  }
};

/**
 * Créer tous les indexes pour optimiser les performances
 * À appeler après la connexion à la DB
 */
export const createDatabaseIndexes = async () => {
  try {
    logger.info('Creating database indexes...');

    // ===== PRODUCT INDEXES =====

    // Supprimer l'ancien index texte avant d'en créer un nouveau
    // (MongoDB n'autorise qu'un seul index texte par collection)
    await dropExistingTextIndex(ProductModel);

    // Search
    await ProductModel.collection.createIndex({
      name: 'text',
      description: 'text',
      ingredients: 'text',
      benefits: 'text',
    });

    // Filtering et sorting
    await ProductModel.collection.createIndex({ category: 1 });
    await ProductModel.collection.createIndex({ countInStock: 1 });
    await ProductModel.collection.createIndex({ createdAt: -1 });
    await ProductModel.collection.createIndex({ rating: -1 });
    await ProductModel.collection.createIndex({ brand: 1 });

    // Composite indexes pour filtres courants
    await ProductModel.collection.createIndex({ category: 1, countInStock: 1 });
    await ProductModel.collection.createIndex({ category: 1, rating: -1 });

    // ===== ORDER INDEXES =====
    // User orders
    await OrderModel.collection.createIndex({ user: 1, createdAt: -1 });

    // Status tracking
    await OrderModel.collection.createIndex({ status: 1 });
    await OrderModel.collection.createIndex({ paymentStatus: 1 });

    // Searching orders
    await OrderModel.collection.createIndex({ createdAt: -1 });
    await OrderModel.collection.createIndex({ total: 1 });

    // Idempotency
    await OrderModel.collection.createIndex({ idempotencyKey: 1, user: 1 }, { sparse: true });

    // Analytics
    await OrderModel.collection.createIndex({ status: 1, createdAt: -1 });
    await OrderModel.collection.createIndex({ isPaid: 1, createdAt: -1 });

    // ===== USER INDEXES =====
    // Email uniqueness (déjà fait dans le schema, mais s'assurer)
    await UserModel.collection.createIndex({ email: 1 }, { unique: true });

    // Admin operations
    await UserModel.collection.createIndex({ role: 1 });
    await UserModel.collection.createIndex({ isActive: 1 });

    // Last login tracking
    await UserModel.collection.createIndex({ lastLogin: -1 });

    logger.info('✅ All database indexes created successfully');
  } catch (error) {
    logger.error('❌ Error creating database indexes', { error });
    // On ne relance PAS l'erreur ici : un souci d'index ne doit pas
    // empêcher le serveur de démarrer (voir explication ci-dessous).
  }
};

/**
 * Vérifier les indexes existants
 */
export const checkDatabaseIndexes = async () => {
  try {
    const productIndexes = await ProductModel.collection.getIndexes();
    const orderIndexes = await OrderModel.collection.getIndexes();
    const userIndexes = await UserModel.collection.getIndexes();

    logger.info('Database indexes:', {
      products: Object.keys(productIndexes).length,
      orders: Object.keys(orderIndexes).length,
      users: Object.keys(userIndexes).length,
    });

    return {
      products: productIndexes,
      orders: orderIndexes,
      users: userIndexes,
    };
  } catch (error) {
    logger.error('Error checking indexes', { error });
    return null;
  }
};

/**
 * Analyser la performance des requêtes (EXPLAIN)
 * Utile pour déboguer les slow queries
 */
export const analyzeQuery = async (
  collection: string,
  query: any,
  projection?: any
) => {
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error('Database not connected');

    const explain = await db.collection(collection).find(query).project(projection).explain('executionStats');
    return explain;
  } catch (error) {
    logger.error('Error analyzing query', { error });
    return null;
  }
};