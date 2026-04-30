
import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import hpp from 'hpp';
import productRoutes from './routes/ProductRoutes';
import userRoutes from './routes/UserRoutes';
import orderRoutes from './routes/OrderRoutes';
import cartRoutes from './routes/CartRoutes';
import blogRoutes from './routes/BlogRoutes';
import marketingRoutes from './routes/MarketingRoutes';
import analyticsRoutes from './routes/AnalyticsRoutes';
import settingsRoutes from './routes/SettingsRoutes';
import couponRoutes from './routes/CouponRoutes';
import messageRoutes from './routes/MessageRoutes';
import { errorHandler, notFound } from './middleware/ErrorMiddleware';
import { logger, setupLogging } from './utils/logger';

dotenv.config();
setupLogging(); 

const app = express();
const port = process.env.PORT || 5000;

// 1. CORS - Doit être en premier pour gérer les requêtes OPTIONS (preflight)
const corsOptions = {
    origin: process.env.NODE_ENV === 'production' 
        ? "https://rootproductsvente.vercel.app" 
        : ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// 2. Sécurité et Limiteurs
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 100 : 1000, // Plus souple en dev
    message: 'Trop de requêtes depuis cette IP, veuillez réessayer après 15 minutes.'
});
app.use(limiter);
app.use(hpp());

// 3. Parsing Body (avant les routes)
app.use(express.json()); 
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI as string);
        logger.info('✅ MongoDB connecté avec succès');
    } catch (error) {
        logger.error('❌ Erreur de connexion à MongoDB', { error });
        process.exit(1);
    }
};

connectDB(); 

// Routes

app.use('/api/products', productRoutes);
app.use('/api/users', userRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/messages', messageRoutes);
app.use('/uploads', express.static('uploads'));
app.get('/', (req: Request, res: Response) => {
    res.send('API est en cours d\'exécution...');
});

// Middlewares de fin de chaîne
app.use(notFound);
app.use(errorHandler);

if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => {
        console.log(`🚀 Serveur local : http://localhost:${port}`);
    });
}

export default app;