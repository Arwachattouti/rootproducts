
import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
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
import inventoryRoutes from './routes/InventoryRoutes';
import returnRoutes from './routes/ReturnRoutes';
import seoRoutes from './routes/SeoRoutes';
import paymentRoutes from './routes/paymentRoutes';
import newsletterRoutes from './routes/NewsletterRoutes';
import producerRoutes from './routes/ProducerRoutes';
import workshopRoutes from './routes/WorkshopRoutes';
import { errorHandler, notFound } from './middleware/ErrorMiddleware';
import { cacheHeaders, cacheSecurityHeaders } from './middleware/CacheHeadersMiddleware';
import { logger, setupLogging } from './utils/logger';
import { assertProductionPaymentConfig } from './config/payment';
import { csrfProtection, getCsrfToken } from './middleware/CsrfMiddleware';
import { requestLogging } from './middleware/RequestLoggingMiddleware';
import { getSafeSupabaseHost, healthCheck, selectRows } from './db/supabaseRest';

dotenv.config({ quiet: true });
setupLogging(); 

const app = express();
// Vercel terminates the incoming proxy chain; trust only its nearest hop so
// express-rate-limit can derive the client IP without trusting arbitrary headers.
if (process.env.VERCEL) app.set('trust proxy', 1);
const port = process.env.PORT || 5000;

assertProductionPaymentConfig();

// Correlation ID + structured API logs appear in Vercel Function Logs.
app.use(requestLogging);

// 1. CORS - Doit être en premier pour gérer les requêtes OPTIONS (preflight)
const corsOptions = {
    origin: process.env.NODE_ENV === 'production' 
        ? "https://rootproducts.vercel.app" 
        : ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// 2. Sécurité et Limiteurs
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "api.stripe.com"],
            fontSrc: ["'self'", "fonts.gstatic.com"],
        },
    },
    hsts: {
        maxAge: 31536000, // 1 an
        includeSubDomains: true,
        preload: true,
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Rate limiting global (moins strict que les limiteurs spécifiques)
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 100 : 1000,
    message: 'Trop de requêtes depuis cette IP, veuillez réessayer après 15 minutes.',
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Prévention de pollution de paramètres
app.use(hpp());

// 3. Cache and Security Headers
app.use(cacheHeaders);
app.use(cacheSecurityHeaders);

// 4. Parsing Body (avant les routes)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get('/api/csrf-token', getCsrfToken);

// Diagnostic point par point (aucune valeur de secret exposée, présences + longueurs seulement)
app.get('/api/health', async (_req: Request, res: Response) => {
    const safeSupabaseHost = getSafeSupabaseHost(process.env.SUPABASE_URL);
    const secretKeyPresent = Boolean(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
    const report: Record<string, any> = {
        step1_env: {
            SUPABASE_URL_present: !!process.env.SUPABASE_URL,
            SUPABASE_URL_valid: Boolean(safeSupabaseHost),
            SUPABASE_URL_host: safeSupabaseHost || 'INVALID_SUPABASE_URL',
            SECRET_KEY_present: secretKeyPresent,
            JWT_SECRET_present: !!process.env.JWT_SECRET,
            NODE_ENV: process.env.NODE_ENV,
        },
        step2_database: null,
        step3_products_query: null,
    };
    try {
        await healthCheck();
        report.step2_database = 'OK';
    } catch (error: any) {
        report.step2_database = `ERROR: ${error?.message} (status=${error?.status ?? '?'}, code=${error?.code ?? '?'})`;
    }
    try {
        // Rejoue les mêmes paramètres que le catalogue public pour diagnostiquer
        // les erreurs qui ne se produisent pas sur une petite requête d'échantillon.
        const rows = await selectRows('products', {
            filters: { isDemo: false },
            order: 'created_at.desc',
            limit: 1000,
        });
        report.step3_products_query = `OK (${rows.length} produit(s) public(s), requête catalogue complète)`;
    } catch (error: any) {
        report.step3_products_query = `ERROR: ${error?.message} (status=${error?.status ?? '?'}, code=${error?.code ?? '?'})`;
    }
    res.json(report);
});
app.use('/api', csrfProtection);

const connectDB = async () => {
    try {
        await healthCheck();
        logger.info('Supabase PostgreSQL connecté');
    } catch (error) {
        // A-01 (audit Phase 1) : ne jamais tuer le processus serverless au
        // démarrage. L'API reste en ligne ; les routes base de données
        // échoueront proprement requête par requête tant que la
        // configuration Supabase n'est pas corrigée.
        logger.error('Connexion Supabase impossible (mode dégradé, pas d\'arrêt)', { error });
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
app.use('/api/inventory', inventoryRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/seo', seoRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/producers', producerRoutes);
app.use('/api/workshops', workshopRoutes);
app.use('/uploads', express.static('uploads'));

// SEO endpoints (root level for search engines)
app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const { generateSitemap } = await import('./controllers/SeoController');
    return generateSitemap(req, res);
});

app.get('/robots.txt', async (req: Request, res: Response) => {
    const { generateRobotsTxt } = await import('./controllers/SeoController');
    return generateRobotsTxt(req, res);
});

app.get('/', (_req: Request, res: Response) => {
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
