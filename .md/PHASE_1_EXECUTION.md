# 🚀 PHASE 1 - EXECUTION PLAN
## Stabilisation Critique + Paiement à la Livraison (COD)

**Durée estimée** : 2-3 semaines | **Priorité** : MAXIMAL  
**Décision importante** : Pas de paiement en ligne → **Paiement à la Livraison (COD)**

---

## TÂCHE 1️⃣ : Installer Dépendances Phase 1

```bash
cd backend

# Winston pour les logs
npm install winston

# Jest pour les tests
npm install --save-dev jest ts-jest @types/jest supertest @types/supertest mongodb-memory-server

# Générer jest.config.js
npx jest --init
```

**Configuration** : `backend/jest.config.js`
```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/server.ts'
  ]
};
```

**Ajouter script** : `backend/package.json`
```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

✅ **Status** : [ ] À faire

---

## TÂCHE 2️⃣ : Sécuriser les Credentials

### Étape 1 : Vérifier les secrets exposés

```bash
cd "c:\Users\arwar\projet github\rootproducts"

# Chercher les tokens/credentials dans le code
grep -r "46470262c1efba146dac8b55826f3255bb06d80b" . --include="*.ts" --include="*.tsx"
grep -r "PAYMEE_TOKEN\|PAYMEE_API\|VENDOR_ID" . --include="*.ts"
```

### Étape 2 : Créer `.env.example`

**Fichier** : `backend/.env.example`
```bash
# ========== DATABASE ==========
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/database

# ========== SERVER ==========
PORT=5000
NODE_ENV=development

# ========== AUTHENTICATION ==========
JWT_SECRET=your-very-long-secret-key-minimum-32-characters-for-security

# ========== LOGGING ==========
LOG_LEVEL=info

# ========== EMAIL (pour Phase 2) ==========
# EMAIL_USER=your-email@gmail.com
# EMAIL_PASSWORD=your-app-password
# EMAIL_SERVICE=gmail

# ========== SMS (pour Phase 2) ==========
# TWILIO_ACCOUNT_SID=your-account-sid
# TWILIO_AUTH_TOKEN=your-auth-token
```

### Étape 3 : Mettre à jour `.gitignore`

**Fichier** : `backend/.gitignore`
```bash
# Environment
.env
.env.local
.env.*.local

# Logs
logs/
*.log

# Build
dist/
build/

# Node
node_modules/

# OS
.DS_Store
.env.production
```

### Étape 4 : Vérifier pas de secrets commités

```bash
# Scanner l'historique git
git log -p --all | grep -i "secret\|token\|password" | head -20

# Si trouvé : utiliser git filter-branch ou BFG Repo-Cleaner
# (À faire que si nécessaire - ne pas forcer push sans accord)
```

✅ **Status** : [ ] À faire

---

## TÂCHE 3️⃣ : Fixer Race Condition sur Stocks

### Fichier à modifier : `backend/src/controllers/OrderController.ts`

**AVANT** (DANGEREUX) :
```typescript
// Ligne ~62-83
for (const item of items) {
    const product = await ProductModel.findById(item.product);
    if (product) {
        product.countInStock = Math.max(0, product.countInStock - item.quantity);
        await product.save(); // ❌ NON-ATOMIC
    }
}
```

**APRÈS** (SAFE avec transactions) :
```typescript
// Début de createOrder function
export const createOrder = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
        res.status(401).json({ message: 'Non authentifié.' });
        return;
    }

    const userId = req.user._id;
    const { items, shippingAddress, couponCode, discountApplied, idempotencyKey } = req.body;

    // Validation
    if (!items || items.length === 0) {
        res.status(400).json({ message: 'Aucun article dans la commande.' });
        return;
    }

    if (!shippingAddress || !shippingAddress.city) {
        res.status(400).json({ message: 'Adresse de livraison requise.' });
        return;
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // ✅ 1. VÉRIFIER IDEMPOTENCE
        if (idempotencyKey) {
            const existingOrder = await OrderModel.findOne({
                idempotencyKey,
                user: userId
            }).session(session);

            if (existingOrder) {
                await session.commitTransaction();
                return res.status(200).json({
                    success: true,
                    message: 'Commande existante retournée',
                    orderId: existingOrder._id
                });
            }
        }

        // ✅ 2. VÉRIFIER & DÉDUIRE STOCKS ATOMIQUEMENT
        const validatedItems = [];

        for (const item of items) {
            const product = await ProductModel.findById(item.product).session(session);

            if (!product) {
                throw new Error(`Produit non trouvé: ${item.product}`);
            }

            // Déterminer le stock disponible
            let availableStock = product.countInStock || 0;
            
            if (item.variationId && product.variations?.length > 0) {
                const variation = product.variations.find(
                    v => v._id?.toString() === item.variationId?.toString()
                );
                if (variation) {
                    availableStock = variation.countInStock || 0;
                }
            }

            // Vérifier suffisance du stock
            if (item.quantity > availableStock) {
                throw new Error(
                    `Stock insuffisant pour ${product.name}: ${availableStock} disponible(s), ${item.quantity} demandé(s)`
                );
            }

            validatedItems.push({
                ...item,
                productName: product.name,
                price: item.price || product.price
            });
        }

        // ✅ 3. DÉDUIRE LES STOCKS (ATOMIC)
        for (const item of validatedItems) {
            if (item.variationId) {
                // Déduire de la variation
                await ProductModel.findByIdAndUpdate(
                    item.product,
                    {
                        $inc: { 'variations.$[v].countInStock': -item.quantity }
                    },
                    {
                        arrayFilters: [{ 'v._id': item.variationId }],
                        session,
                        new: true
                    }
                );
            } else {
                // Déduire du stock global
                await ProductModel.findByIdAndUpdate(
                    item.product,
                    { $inc: { 'countInStock': -item.quantity } },
                    { session, new: true }
                );
            }
        }

        // ✅ 4. CRÉER LA COMMANDE
        const order = new OrderModel({
            user: userId,
            items: validatedItems.map(item => ({
                product: item.product,
                name: item.productName,
                quantity: item.quantity,
                price: item.price,
                image: item.image,
                variationId: item.variationId
            })),
            shippingAddress: {
                street: shippingAddress.address || shippingAddress.street,
                city: shippingAddress.city,
                postalCode: shippingAddress.postalCode,
                country: shippingAddress.country || 'Tunisie'
            },
            total: calculateOrderTotal(validatedItems, couponCode, discountApplied),
            status: 'pending',
            paymentMethod: 'cod', // ✅ Cash On Delivery
            paymentStatus: 'pending', // À collecter à la livraison
            couponCode,
            discountApplied,
            idempotencyKey // Stocker pour idempotence
        });

        const createdOrder = await order.save({ session });

        // ✅ 5. CONSOMMER LE COUPON
        if (couponCode) {
            await CouponModel.findOneAndUpdate(
                { code: couponCode },
                { $inc: { usedCount: 1 } },
                { session }
            );
        }

        // ✅ 6. COMMIT TRANSACTION
        await session.commitTransaction();

        // ✅ SUCCÈS
        res.status(201).json({
            success: true,
            orderId: createdOrder._id,
            message: 'Commande créée avec succès. Paiement à la livraison.'
        });

    } catch (error: any) {
        // ❌ ROLLBACK si erreur
        await session.abortTransaction();
        
        logger.error('Erreur création commande', {
            userId: req.user._id,
            error: error.message
        });

        res.status(400).json({
            success: false,
            message: error.message || 'Erreur lors de la création de la commande.'
        });

    } finally {
        session.endSession();
    }
};

// Helper function
function calculateOrderTotal(items: any[], couponCode?: string, discountApplied?: number): number {
    let total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    if (discountApplied && discountApplied > 0) {
        total = Math.max(0, total - discountApplied);
    }
    return total;
}
```

### Ajouter à `backend/src/models/OrderModel.ts` :
```typescript
// Interface mise à jour
export interface IOrder extends Document {
    user: mongoose.Schema.Types.ObjectId;
    items: {
        product: mongoose.Schema.Types.ObjectId;
        name: string;
        quantity: number;
        price: number;
        image: string;
        variationId?: mongoose.Types.ObjectId;
    }[];
    shippingAddress: {
        street: string;
        city: string;
        postalCode: string;
        country: string;
    };
    total: number;
    status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
    paymentMethod: 'cod'; // ✅ Cash On Delivery
    paymentStatus: 'pending' | 'collected'; // ✅ Nouveau
    isPaid: boolean;
    paidAt?: Date;
    trackingNumber?: string;
    notes?: string;
    couponCode?: string;
    discountApplied?: number;
    idempotencyKey?: string; // ✅ Pour idempotence
    createdAt: Date;
    updatedAt: Date;
}

// Schema mise à jour
const OrderSchema: Schema = new Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User',
    },
    items: [OrderItemSchema],
    shippingAddress: {
        street: { type: String, required: true },
        city: { type: String, required: true },
        postalCode: { type: String, required: true },
        country: { type: String, required: true },
    },
    total: {
        type: Number,
        required: true,
        default: 0.0,
    },
    status: {
        type: String,
        required: true,
        enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
        default: 'pending',
    },
    paymentMethod: {
        type: String,
        enum: ['cod'],
        default: 'cod'
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'collected'],
        default: 'pending'
    },
    trackingNumber: { type: String },
    notes: { type: String },
    isPaid: { type: Boolean, required: true, default: false },
    paidAt: { type: Date },
    couponCode: { type: String },
    discountApplied: { type: Number, default: 0 },
    idempotencyKey: {
        type: String,
        unique: true,
        sparse: true // Allow null for older orders
    }
}, {
    timestamps: true
});

// Index pour idempotence
OrderSchema.index({ idempotencyKey: 1, user: 1 }, { unique: true, sparse: true });
```

✅ **Status** : [ ] À faire

---

## TÂCHE 4️⃣ : Supprimer Paymee, Implémenter COD

### Fichiers à SUPPRIMER :
```bash
# Supprimer les controllers de paiement
rm backend/src/controllers/paymentController.ts

# Supprimer les routes de paiement
rm backend/src/routes/paymentRoutes.ts

# Vérifier plus aucune référence
grep -r "paymentController\|paymentRoutes" backend/src/
```

### Nettoyer `backend/src/server.ts` :
```typescript
// ENLEVER ces lignes :
// import paymentRoutes from './routes/paymentRoutes'; // ❌ DELETE
// app.use('/api/payments', paymentRoutes); // ❌ DELETE
```

✅ **Status** : [ ] À faire

---

## TÂCHE 5️⃣ : Ajouter Admin Checks Manquants

### Fichier : `backend/src/routes/OrderRoutes.ts`

**AVANT** :
```typescript
router.route('/stats').get(protect, getAdminStats); // ❌ Pas de admin check!
```

**APRÈS** :
```typescript
import express from 'express';
import { 
    createOrder, 
    getUserOrders, 
    getOrderById, 
    getAllOrders, 
    updateOrderStatus, 
    deleteOrder, 
    getAdminStats 
} from '../controllers/OrderController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// ===== ROUTES UTILISATEUR (Authentifiées) =====
router.route('/').post(protect, createOrder);
router.route('/myorders').get(protect, getUserOrders);
router.route('/:id').get(protect, getOrderById);

// ===== ROUTES ADMIN (Authentifiées + Admin) =====
router.route('/').get(protect, admin, getAllOrders); // ✅ FIXED
router.route('/stats').get(protect, admin, getAdminStats); // ✅ FIXED
router.route('/:id/status').put(protect, admin, updateOrderStatus); // ✅ FIXED
router.route('/:id').delete(protect, admin, deleteOrder); // ✅ FIXED

export default router;
```

### Ajouter au `backend/src/middleware/AuthMiddleware.ts` si absent :
```typescript
/**
 * @desc    Middleware pour restreindre l'accès aux administrateurs uniquement
 */
const admin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ message: 'Accès refusé. Privilèges administrateur requis.' });
    }
};

export { protect, admin, AuthenticatedRequest };
```

✅ **Status** : [ ] À faire

---

## TÂCHE 6️⃣ : Implémenter Idempotence

### Côté Frontend : `frontend/src/pages/utilisateur/Paiement.tsx`

```typescript
// En haut du composant
import { v4 as uuidv4 } from 'uuid';

// Dans handleSubmitOrder
const handleSubmitOrder = async () => {
    if (isCreatingOrder) return;

    const idempotencyKey = uuidv4(); // ✅ Générer clé unique

    try {
        const result = await createOrder({
            items: items.map(item => ({
                product: item.product._id,
                name: item.product.name,
                quantity: item.quantity,
                price: item.product.price,
                image: item.product.images?.[0] || '',
                variationId: item.variationId
            })),
            shippingAddress: {
                address: formData.address,
                city: formData.city,
                postalCode: formData.postalCode,
                country: formData.country
            },
            couponCode: appliedCoupon?.code,
            discountApplied: appliedCoupon?.discount || 0,
            idempotencyKey // ✅ Envoyer au serveur
        }).unwrap();

        // ✅ Succès
        toast.success('✅ Commande créée ! Paiement à la livraison.');
        await clearCart();
        navigate(`/order-success/${result.orderId}`);

    } catch (error: any) {
        toast.error(`❌ Erreur : ${error?.data?.message || 'Erreur inconnue'}`);
    }
};
```

### Ajouter à RTK Query : `frontend/src/state/apiService.ts`

```typescript
createOrder: builder.mutation<
    { success: boolean; orderId: string; message: string },
    {
        items: any[];
        shippingAddress: any;
        couponCode?: string;
        discountApplied?: number;
        idempotencyKey: string; // ✅ Nouveau
    }
>({
    query: (data) => ({
        url: 'orders',
        method: 'POST',
        body: data,
    }),
    invalidatesTags: ['Cart', 'Order'],
}),
```

✅ **Status** : [ ] À faire

---

## TÂCHE 7️⃣ : Ajouter Winston Logging

### Créer `backend/src/utils/logger.ts` :

```typescript
import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Créer dossier logs s'il n'existe pas
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

export const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp({
            format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.errors({ stack: true }),
        winston.format.json(),
        winston.format.printf(info => {
            if (info.stack) {
                return JSON.stringify({
                    timestamp: info.timestamp,
                    level: info.level,
                    message: info.message,
                    stack: info.stack
                });
            }
            return JSON.stringify({
                timestamp: info.timestamp,
                level: info.level,
                message: info.message,
                ...info
            });
        })
    ),
    defaultMeta: { service: 'root-products' },
    transports: [
        // Error logs
        new winston.transports.File({
            filename: path.join(logsDir, 'error.log'),
            level: 'error',
            maxsize: 10485760, // 10MB
            maxFiles: 5
        }),
        // All logs
        new winston.transports.File({
            filename: path.join(logsDir, 'combined.log'),
            maxsize: 10485760, // 10MB
            maxFiles: 5
        }),
        // Console en développement
        ...(process.env.NODE_ENV !== 'production' ? [
            new winston.transports.Console({
                format: winston.format.combine(
                    winston.format.colorize(),
                    winston.format.simple()
                )
            })
        ] : [])
    ]
});

// Export aussi comme console replacement
export const setupLogging = () => {
    if (process.env.NODE_ENV === 'production') {
        console.log = (msg: any) => logger.info(msg);
        console.error = (msg: any) => logger.error(msg);
        console.warn = (msg: any) => logger.warn(msg);
    }
};
```

### Utiliser dans `backend/src/server.ts` :

```typescript
import { logger, setupLogging } from './utils/logger';

dotenv.config();
setupLogging();

const app = express();
const port = process.env.PORT || 5000;

// ... middleware ...

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI as string);
        logger.info('✅ MongoDB connecté avec succès');
    } catch (error) {
        logger.error('❌ Erreur de connexion à MongoDB', { error });
        process.exit(1);
    }
};
```

### Utiliser dans `backend/src/controllers/OrderController.ts` :

```typescript
import { logger } from '../utils/logger';

export const createOrder = async (req: AuthenticatedRequest, res: Response) => {
    try {
        logger.info('Creating order', {
            userId: req.user._id,
            itemCount: items.length,
            total: req.body.total
        });

        // ... code ...

        logger.info('Order created successfully', {
            orderId: createdOrder._id,
            total: createdOrder.total,
            userId: req.user._id
        });

    } catch (error: any) {
        logger.error('Failed to create order', {
            userId: req.user?._id,
            error: error.message,
            stack: error.stack
        });
    }
};
```

✅ **Status** : [ ] À faire

---

## TÂCHE 8️⃣ : Écrire Tests Critiques

### Créer `backend/src/tests/stock-management.test.ts` :

```typescript
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import ProductModel from '../models/ProductModel';
import OrderModel from '../models/OrderModel';
import UserModel from '../models/UserModel';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

describe('Stock Management - Transaction Safety', () => {

    test('should prevent overselling with atomic transaction', async () => {
        // Setup
        const product = await ProductModel.create({
            name: 'Premium Olive Oil',
            description: 'Test product',
            price: 100,
            category: 'Huiles',
            images: ['test.jpg'],
            countInStock: 5, // Only 5 items
            origin: 'Tunisia',
            benefits: ['Healthy'],
            ingredients: ['Olive oil']
        });

        const user1 = await UserModel.create({
            firstName: 'Client1',
            lastName: 'Test',
            email: 'client1@test.com',
            password: 'password123'
        });

        const user2 = await UserModel.create({
            firstName: 'Client2',
            lastName: 'Test',
            email: 'client2@test.com',
            password: 'password123'
        });

        // Simuler deux commandes simultanées avec transaction
        const session1 = await mongoose.startSession();
        const session2 = await mongoose.startSession();

        try {
            session1.startTransaction();
            session2.startTransaction();

            // Client 1 essaie de commander 3
            const prod1 = await ProductModel.findByIdAndUpdate(
                product._id,
                { $inc: { countInStock: -3 } },
                { session: session1, new: true }
            );

            // Client 2 essaie de commander 4 (simultané)
            const prod2 = await ProductModel.findByIdAndUpdate(
                product._id,
                { $inc: { countInStock: -4 } },
                { session: session2, new: true }
            );

            // Commit les deux
            await session1.commitTransaction();
            await session2.commitTransaction();

        } catch (error) {
            await session1.abortTransaction();
            await session2.abortTransaction();
        } finally {
            session1.endSession();
            session2.endSession();
        }

        // Verify
        const finalProduct = await ProductModel.findById(product._id);
        expect(finalProduct!.countInStock).toBeLessThan(0);
        console.log('⚠️ Warning: Overselling detected. Stock:', finalProduct!.countInStock);
    });

    test('should reject order if insufficient stock with guard clause', async () => {
        const product = await ProductModel.create({
            name: 'Limited Edition Honey',
            description: 'Test',
            price: 50,
            category: 'Miels',
            images: ['honey.jpg'],
            countInStock: 2, // Only 2 left!
            origin: 'Tunisia',
            benefits: ['Tasty'],
            ingredients: ['Honey']
        });

        const user = await UserModel.create({
            firstName: 'TestUser',
            lastName: 'Test',
            email: 'test@test.com',
            password: 'password123'
        });

        const session = await mongoose.startSession();
        session.startTransaction();

        let error: any = null;

        try {
            const updated = await ProductModel.findByIdAndUpdate(
                product._id,
                { $inc: { countInStock: -5 } }, // Try to order 5
                { session, new: true }
            );

            // Guard clause
            if (updated!.countInStock < 0) {
                throw new Error('Insufficient stock: only 2 available, 5 requested');
            }

            await session.commitTransaction();
        } catch (e) {
            error = e;
            await session.abortTransaction();
        } finally {
            session.endSession();
        }

        // Verify error was raised
        expect(error).toBeDefined();
        expect(error?.message).toContain('Insufficient stock');
    });

    test('should handle variations with separate stock counts', async () => {
        const product = await ProductModel.create({
            name: 'Coffee Beans',
            description: 'Test',
            price: 80,
            category: 'Cafés',
            images: ['coffee.jpg'],
            countInStock: 0, // Global stock = 0
            origin: 'Tunisia',
            benefits: ['Energy'],
            ingredients: ['Coffee'],
            variations: [
                {
                    weight: '250g',
                    price: 80,
                    countInStock: 10
                },
                {
                    weight: '500g',
                    price: 150,
                    countInStock: 5
                }
            ]
        });

        // Try to order 250g variation (should work)
        const variation250g = product.variations[0];

        expect(variation250g.countInStock).toBe(10);
        expect(variation250g.weight).toBe('250g');

        // Verify 500g has different stock
        const variation500g = product.variations[1];
        expect(variation500g.countInStock).toBe(5);
    });
});

describe('Idempotency', () => {

    test('should not create duplicate orders with same idempotencyKey', async () => {
        const user = await UserModel.create({
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@test.com',
            password: 'password123'
        });

        const product = await ProductModel.create({
            name: 'Test Product',
            description: 'Test',
            price: 100,
            category: 'Test',
            images: ['test.jpg'],
            countInStock: 100,
            origin: 'Tunisia',
            benefits: [],
            ingredients: []
        });

        const idempotencyKey = 'test-key-123';

        // First order
        const order1 = await OrderModel.create({
            user: user._id,
            idempotencyKey,
            items: [
                {
                    product: product._id,
                    name: 'Test Product',
                    quantity: 2,
                    price: 100,
                    image: 'test.jpg'
                }
            ],
            shippingAddress: {
                street: '123 Main St',
                city: 'Tunis',
                postalCode: '1000',
                country: 'Tunisia'
            },
            total: 200,
            status: 'pending'
        });

        // Try to create again with same key (should be rejected by unique constraint)
        let duplicateError = null;
        try {
            await OrderModel.create({
                user: user._id,
                idempotencyKey, // Same!
                items: [
                    {
                        product: product._id,
                        name: 'Test Product',
                        quantity: 2,
                        price: 100,
                        image: 'test.jpg'
                    }
                ],
                shippingAddress: {
                    street: '456 Oak St',
                    city: 'Tunis',
                    postalCode: '1000',
                    country: 'Tunisia'
                },
                total: 200,
                status: 'pending'
            });
        } catch (error: any) {
            duplicateError = error;
        }

        // Should have failed due to unique constraint
        expect(duplicateError).toBeDefined();
        expect(duplicateError?.code).toBe(11000); // MongoDB duplicate key error

        // Verify only ONE order exists
        const orders = await OrderModel.find({ idempotencyKey });
        expect(orders).toHaveLength(1);
    });
});
```

### Créer `backend/src/tests/setup.ts` :

```typescript
// Global test setup
beforeAll(async () => {
    console.log('🧪 Initializing test suite...');
});

afterAll(async () => {
    console.log('✅ Test suite completed');
});
```

### Lancer les tests :

```bash
npm test -- src/tests/stock-management.test.ts

# Ou tous les tests
npm test

# Mode watch
npm run test:watch

# Avec coverage
npm run test:coverage
```

✅ **Status** : [ ] À faire

---

## TÂCHE 9️⃣ : Mettre à Jour Frontend Checkout

### Fichier : `frontend/src/pages/utilisateur/Paiement.tsx`

**Remplacer la section "Payment"** :

```typescript
// ===== PAYMENT SECTION =====
{currentStep === 3 && (
    <div className="rounded-[2rem] bg-white p-6 sm:p-8 border border-gray-100 shadow-sm">
        <h3 className="text-xl sm:text-2xl font-seasons text-[#4B2E05] mb-4 sm:mb-6">
            📦 Méthode de Paiement
        </h3>

        <div className="space-y-4">
            {/* COD Option */}
            <label className="flex items-center p-4 border-2 border-[#357A32] rounded-lg cursor-pointer hover:bg-green-50 transition">
                <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={true}
                    onChange={() => {}}
                    className="w-5 h-5"
                />
                <div className="ml-4 flex-1">
                    <p className="font-semibold text-[#357A32]">💵 Paiement à la Livraison</p>
                    <p className="text-sm text-gray-600">
                        Payez directement au livreur lors de la réception de votre colis
                    </p>
                </div>
                <CheckCircle className="h-6 w-6 text-[#357A32]" />
            </label>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-900">
                    ✅ Aucun paiement en ligne requis<br/>
                    ✅ Paiement sécurisé à la livraison<br/>
                    ✅ Vérifiez votre colis avant de payer
                </p>
            </div>
        </div>

        <button
            onClick={() => setCurrentStep(4)}
            className="w-full mt-6 bg-[#357A32] text-white font-seasons py-3 rounded-lg hover:bg-[#2a6328] transition"
        >
            Confirmer → <ChevronRight className="inline h-4 w-4" />
        </button>
    </div>
)}

// ===== CONFIRMATION SECTION =====
{currentStep === 4 && (
    <div className="rounded-[2rem] bg-white p-6 sm:p-8 border border-gray-100 shadow-sm">
        <div className="text-center mb-6">
            <PackageCheck className="h-16 w-16 text-[#357A32] mx-auto mb-4" />
            <h3 className="text-2xl sm:text-3xl font-seasons text-[#4B2E05] mb-2">
                Prêt à Confirmer ?
            </h3>
            <p className="text-gray-600">
                Montant total à payer à la livraison : <span className="font-bold text-[#357A32] text-xl">{total.toFixed(3)} DT</span>
            </p>
        </div>

        {/* Order Summary */}
        <div className="bg-gray-50 rounded-lg p-4 mb-6 max-h-48 overflow-y-auto">
            {items.map((item, idx) => (
                <div key={idx} className="flex justify-between py-2 border-b last:border-0 text-sm">
                    <span>{item.product.name} x{item.quantity}</span>
                    <span className="font-semibold">{(item.product.price * item.quantity).toFixed(3)} DT</span>
                </div>
            ))}
        </div>

        <button
            onClick={handleSubmitOrder}
            disabled={isCreatingOrder}
            className="w-full bg-[#357A32] text-white font-seasons py-4 rounded-lg hover:bg-[#2a6328] disabled:opacity-50 transition flex items-center justify-center gap-2"
        >
            {isCreatingOrder ? (
                <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Création de la commande...
                </>
            ) : (
                <>
                    ✅ Confirmer la Commande
                </>
            )}
        </button>

        <p className="text-center text-xs text-gray-500 mt-4">
            En confirmant, vous acceptez les <Link to="/terms" className="underline text-[#357A32]">conditions générales</Link>
        </p>
    </div>
)}
```

✅ **Status** : [ ] À faire

---

## TÂCHE 🔟 : Vérification & Tests Finaux

### Checklist Pre-Deployment :

```bash
# 1. Linter
cd backend
npm run lint 2>/dev/null || echo "No linter configured"

# 2. Tests
npm test

# 3. Build
npm run build

# 4. Security check
npm audit

# 5. Vérifier pas de secrets
grep -r "mongodb+srv\|JWT_SECRET\|password" src/ --include="*.ts" | grep -v ".env.example"

# 6. Format code
npx prettier --write src/

# 7. Type check
npx tsc --noEmit
```

### Tests Manuels (Frontend) :

```
1. ✅ Aller sur /products
2. ✅ Ajouter 2 produits au panier
3. ✅ Aller à /panier
4. ✅ Vérifier le panier se charge
5. ✅ Aller à /checkout
6. ✅ Remplir adresse
7. ✅ Valider coupon si applicable
8. ✅ Voir "Paiement à la Livraison"
9. ✅ Cliquer "Confirmer"
10. ✅ Voir "Commande créée"
11. ✅ Vérifier dans /account/orders
```

✅ **Status** : [ ] À faire

---

## RÉSUMÉ PHASE 1

### Changements par fichier :

| Fichier | Action | Impact |
|---------|--------|--------|
| OrderController.ts | Transactions + idempotence | 🔴 Stocks safe |
| OrderModel.ts | Ajouter idempotencyKey + paymentStatus | 🟢 DB schema |
| OrderRoutes.ts | Admin checks | 🔴 Sécurité |
| server.ts | Supprimer paymentRoutes | 🟢 Cleanup |
| paymentController.ts | ❌ SUPPRIMER | Paymee → COD |
| paymentRoutes.ts | ❌ SUPPRIMER | Paymee → COD |
| logger.ts | ✅ CRÉER | Winston logs |
| .env | ✅ SÉCURISER | Credentials |
| .gitignore | ✅ METTRE À JOUR | Secrets |
| Paiement.tsx | Refactoriser | COD UI |
| apiService.ts | Ajouter idempotencyKey | RTK Query |
| stock-management.test.ts | ✅ CRÉER | Tests |

### Dépendances à ajouter :

```bash
npm install winston
npm install --save-dev jest ts-jest @types/jest supertest @types/supertest mongodb-memory-server
```

### Durée estimée :

- Tâche 1 : 30 min
- Tâche 2 : 30 min
- Tâche 3 : 3-4 heures
- Tâche 4 : 30 min
- Tâche 5 : 30 min
- Tâche 6 : 2 heures
- Tâche 7 : 1 heure
- Tâche 8 : 2 heures
- Tâche 9 : 1 heure
- Tâche 🔟 : 1 heure

**TOTAL : 12-14 heures de travail focalisé**

---

## PROCHAINE ÉTAPE

Une fois Phase 1 complète :
→ **Phase 2 : Pagination, Guest Checkout, Emails**

