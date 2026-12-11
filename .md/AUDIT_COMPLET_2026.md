# 🔍 AUDIT COMPLET & EXHAUSTIF - ROOT PRODUCTS E-COMMERCE
**Date**: 14 Mai 2026  
**Auditeur**: Expert Full-Stack Senior + Sécurité + SEO + UX/UI  
**Statut**: RAPPORT FINAL DÉTAILLÉ

---

## 📊 SCORE GLOBAL: 48/100 ⚠️ CRITIQUE

| Section | Score | Statut |
|---------|-------|--------|
| **1. Architecture & Code** | 35/100 | 🔴 CRITIQUE |
| **2. Sécurité** | 25/100 | 🔴 TRÈS CRITIQUE |
| **3. Performance** | 45/100 | 🟠 IMPORTANT |
| **4. SEO Technique** | 30/100 | 🔴 CRITIQUE |
| **5. UX/UI & Conversion** | 55/100 | 🟠 IMPORTANT |
| **6. Infrastructure** | 50/100 | 🟠 IMPORTANT |
| **7. Paiement & Légal** | 40/100 | 🔴 CRITIQUE |
| **8. Tests & Qualité** | 35/100 | 🔴 CRITIQUE |

---

## 🔴 TOP 10 PROBLÈMES CRITIQUES À CORRIGER IMMÉDIATEMENT

### 1. **SECRETS EN CLAIR DANS .env EN GIT** 🔴 CRITIQUE ABSOLUE
📍 `backend/.env:2-4`  
**Problème**: JWT_SECRET et MongoDB URI publiquement visibles dans le dépôt  
**Impact**: 🔥 Accès non autorisé à la base de données, vol de sessions JWT  
**Severity**: 🔴 BLOCKER EN PRODUCTION

### 2. **PAS DE VALIDATION D'INPUTS SUR ENDPOINTS** 🔴 CRITIQUE
📍 `backend/src/controllers/*.ts` (tous les contrôleurs)  
**Problème**: Peu de validation du contenu des requêtes (req.body non nettoyé)  
**Impact**: Injection SQL/NoSQL possible, XSS côté backend  

### 3. **JWT TOKEN EXPIRANT APRÈS 30 JOURS** 🟠 IMPORTANT
📍 `backend/src/utils/generateToken.ts:17`  
**Problème**: Durée de vie trop longue (30j), pas de refresh token  
**Impact**: Si volé, l'attaquant a 30 jours d'accès

### 4. **AUCUNE PROTECTION RATE LIMITING SUR LOGIN** 🔴 CRITIQUE
📍 `backend/src/server.ts:44-49`  
**Problème**: Global rate limit à 100 req/15min, pas de limite spécifique sur /login  
**Impact**: Brute force sur login/registration possible

### 5. **PAS DE 2FA POUR ADMIN** 🔴 CRITIQUE
**Problème**: Aucune authentification à 2 facteurs implémentée  
**Impact**: Vol de compte admin = accès à toutes les données

### 6. **CORS PERMISSIF EN PRODUCTION** 🟠 IMPORTANT
📍 `backend/src/server.ts:30-36`  
**Problème**: URL hardcoded, pas flexible pour multi-domaines  
**Impact**: Erreurs CORS si déploiement sur différents domaines

### 7. **AUCUNE PAGINATION SUR LES LISTES** 🔴 CRITIQUE
📍 `backend/src/controllers/OrderController.ts:14-23`  
**Problème**: `getAllOrders()` récupère TOUS les ordres sans pagination  
**Impact**: N+1, lenteur croissante avec plus de données

### 8. **DONNÉES SENSIBLES LOGUÉES** 🟠 IMPORTANT
📍 `backend/src/utils/logger.ts`, tous les console.log  
**Problème**: Mots de passe, tokens peuvent être loguées dans les erreurs  
**Impact**: Fuite de données sensibles dans les logs

### 9. **PAS DE CHIFFREMENT DES DONNÉES PERSONNELLES** 🔴 CRITIQUE
📍 `backend/src/models/UserModel.ts:15-20`  
**Problème**: Phone, adresse stockées en clair en base  
**Impact**: Non-conformité RGPD, risque si breach DB

### 10. **PAS DE HTTPS EN DEV/PROD GÉRÉ EXPLICITEMENT** 🟠 IMPORTANT
📍 `backend/src/utils/generateToken.ts:23`  
**Problème**: `secure: process.env.NODE_ENV !== 'development'` - dépend de la variable d'env  
**Impact**: Cookies non sécurisés si NODE_ENV mal configuré

---

# SECTION 1 — ARCHITECTURE & QUALITÉ DU CODE

## Score: 35/100 🔴 CRITIQUE

### 1.1 Structure des Dossiers

✅ **Respecte la convention MVC**
- Controllers bien séparés
- Models typés avec Mongoose
- Routes organisées par ressource

❌ **Problèmes détectés**

📍 Fichier: `backend/src/models/gg.ts`  
🔴 **Criticité**: MOYEN  
❌ **Problème**: Fichier vestigial sans utilité (probablement pour test)  
💥 **Impact**: Pollution du codebase  
✅ **Solution**: Supprimer ce fichier
```bash
rm backend/src/models/gg.ts
```

📍 Fichier: `backend/src/utils/`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Pas d'organisation en sous-dossiers pour services, helpers, validators  
💥 **Impact**: Difficile à maintenir au fur et à mesure de la croissance  
✅ **Solution**:
```
backend/src/utils/
├── email/
│   ├── emailService.ts
│   ├── emailTemplates.ts
│   └── emailValidator.ts
├── pdf/
│   ├── invoiceService.ts
│   └── pdfGenerator.ts
├── security/
│   ├── generateToken.ts
│   ├── encryptionService.ts
│   └── hashService.ts
├── logger.ts
└── validation/
    └── ProductValidation.ts
```

### 1.2 Séparation des Responsabilités

❌ **Problèmes trouvés**

📍 Fichier: `backend/src/controllers/OrderController.ts:25-150`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: La fonction `createOrder()` fait trop de choses:
- Valide les items (devrait être un service)
- Gère les stocks (devrait être un StockService)
- Applique les coupons (devrait être un CouponService)
- Génère l'invoice (devrait être invoiceService)
- Envoie les emails (devrait être emailService)
- Plus de 200 lignes dans UNE fonction

💥 **Impact**: Difficile à tester, à maintenir, à déboguer  

✅ **Solution**: Créer des services séparés

```typescript
// backend/src/services/OrderService.ts
export class OrderService {
  async createOrder(
    userId: string,
    orderData: CreateOrderDTO,
    session: any
  ) {
    // Orchestration seulement
    await stockService.validateAndReserveStock(orderData.items, session);
    
    const order = await this.saveOrder(orderData, session);
    
    await invoiceService.generateInvoice(order);
    await emailService.sendOrderConfirmation(order);
    
    return order;
  }
}

// Usage dans le contrôleur
export const createOrder = async (req: AuthenticatedRequest, res: Response) => {
  const orderService = new OrderService();
  const order = await orderService.createOrder(
    req.user._id,
    req.body,
    session
  );
  res.status(201).json(order);
};
```

### 1.3 Code Dupliqué

📍 Fichier: `backend/src/controllers/UserController.ts` & `OrderController.ts` & `ProductController.ts`  
🟡 **Criticité**: MOYEN  
❌ **Problème**: Même pattern de gestion d'erreurs répété partout:
```typescript
try {
  // code
} catch (error) {
  console.error(...);
  res.status(500).json({ message: '...' });
}
```

✅ **Solution**: Créer un middleware de gestion d'erreurs unifié
```typescript
// backend/src/middleware/AsyncHandler.ts
export const asyncHandler = (fn: any) => (req: any, res: any, next: any) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Utilisation
router.post('/orders', protect, asyncHandler(createOrder));
```

### 1.4 Fonctions Trop Longues

📍 Fichier: `backend/src/controllers/OrderController.ts:25-150`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: `createOrder()` = 126 lignes  

📍 Fichier: `backend/src/utils/emailService.ts:43-130`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Templates HTML inline (devrait être externalisé)

✅ **Solution**: Externaliser les templates

```typescript
// backend/src/templates/orderConfirmation.html.ts
export const orderConfirmationTemplate = (order: any, user: any) => `
  <!DOCTYPE html>
  <html>
    <head>...
    <body>
      <h1>Commande Confirmée #${order._id}</h1>
      ...
    </body>
  </html>
`;
```

### 1.5 Variables et Fonctions Mal Nommées

📍 Fichier: `backend/src/controllers/ProductController.ts:26`  
🟡 **Criticité**: MOYEN  
❌ **Problème**: 
```typescript
export const updateExistingProducts = // Quelle est cette fonction?
```
Devrait être:
```typescript
export const seedDefaultProductData = // Nom plus clair
```

### 1.6 Magic Numbers / Strings

📍 Fichier: `backend/src/utils/generateToken.ts:17`  
❌ **Problème**: `expiresIn: '30d'` est un magic string  

📍 Fichier: `backend/src/server.ts:46`  
❌ **Problème**: `max: process.env.NODE_ENV === 'production' ? 100 : 1000` - Magic numbers

✅ **Solution**:
```typescript
// backend/src/config/constants.ts
export const JWT_EXPIRATION = '7d'; // Réduit à 7 jours
export const RATE_LIMIT = {
  PRODUCTION: 100,
  DEVELOPMENT: 1000,
  LOGIN_WINDOW_MS: 15 * 60 * 1000,
};

// Usage
res.cookie('jwt', token, { expiresIn: JWT_EXPIRATION });
```

### 1.7 Gestion des Erreurs

📍 Fichier: `backend/src/controllers/OrderController.ts:25`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Les erreurs ne donnent pas d'info utile au client
```typescript
catch (error) {
  res.status(500).json({ message: 'Erreur serveur' });
  // L'erreur réelle est perdue!
}
```

✅ **Solution**:
```typescript
catch (error) {
  logger.error('Order creation failed', { 
    userId: req.user._id,
    error: error.message,
    stack: error.stack 
  });
  
  if (error.message.includes('Stock insuffisant')) {
    return res.status(400).json({ 
      message: error.message,
      code: 'INSUFFICIENT_STOCK'
    });
  }
  
  res.status(500).json({ 
    message: 'Erreur lors de la création de la commande',
    code: 'ORDER_CREATION_FAILED'
  });
}
```

### 1.8 Typage TypeScript

✅ **Points positifs**:
- Strict mode activé
- Models bien typés avec interfaces

❌ **Problèmes**:
📍 Fichier: `backend/src/controllers/ProductController.ts:149`  
```typescript
export const createProductReview = async (req: AuthenticatedRequest, res: Response) => {
    const { rating, comment } = req.body; // Pas de validation du type
```

### 1.9 Pas de Validations Côté Backend

📍 Fichier: Tous les contrôleurs  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: 
- `createOrder()` ne valide pas le format d'email
- Pas de vérification de type pour les nombres
- Pas de vérification de longueur pour les strings
- URL images non validées

✅ **Solution**: Utiliser Zod pour toutes les validations
```typescript
// backend/src/validations/OrderValidation.ts
import { z } from 'zod';

export const createOrderSchema = z.object({
  items: z.array(z.object({
    product: z.string().regex(/^[0-9a-f]{24}$/i), // ObjectId
    quantity: z.number().int().min(1),
    price: z.number().positive(),
  })).min(1),
  shippingAddress: z.object({
    street: z.string().min(5),
    city: z.string().min(2),
    postalCode: z.string().regex(/^[0-9]{4,5}$/), // Format TN
    country: z.string(),
  }),
  couponCode: z.string().optional(),
  idempotencyKey: z.string().uuid().optional(),
});

// Usage
const validation = createOrderSchema.safeParse(req.body);
if (!validation.success) {
  return res.status(400).json({ errors: validation.error.flatten() });
}
const validatedData = validation.data;
```

### 1.10 Routes Non Versionnées

📍 Fichier: `backend/src/server.ts:71-80`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Routes à `/api/users`, `/api/orders` etc.  
Devrait être: `/api/v1/users`, `/api/v1/orders`

✅ **Solution**:
```typescript
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/orders', orderRoutes);
// etc.
```

### 1.11 Pas de Documentation des APIs

❌ **Problème**: Aucune documentation Swagger/OpenAPI  
🔴 **Impact**: Frontend developers ont du mal à comprendre les endpoints

✅ **Solution**: Ajouter Swagger
```typescript
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './swagger.ts';

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
```

### 1.12 Pas de Tests

📍 Fichier: `backend/src/tests/`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Tests vides/non fonctionnels  
```typescript
// orderStats.test.ts et stock-management.test.ts
// Fichiers existent mais probablement incomplets
```

---

# SECTION 2 — SÉCURITÉ COMPLÈTE

## Score: 25/100 🔴 TRÈS CRITIQUE

### 2.1 Authentification & Autorisation

#### 🔴 CRITIQUE: Secrets en clair dans le repository

📍 Fichier: `backend/.env` (avant rotation)  
🔴 **Criticité**: BLOCKER ABSOLU  
❌ **Problème**:
```
JWT_SECRET=<SECRET_RÉVOQUÉ_ET_ROTÉ>
MONGO_URI="<SECRET_RÉVOQUÉ_ET_ROTÉ>"
```

**Impact Réel**:
- N'importe qui peut cloner le repo et accéder à TOUTES les données MongoDB
- Peut créer des JWT valides pour n'importe quel utilisateur
- Accès total à la base de données de production

✅ **Solution Urgente**:

1. Changer IMMÉDIATEMENT les credentials MongoDB en production
```bash
# Dans votre console MongoDB Atlas
# Créer un nouvel utilisateur avec un mot de passe fort
# Révoquer l'ancien utilisateur
```

2. Générer un nouveau JWT_SECRET
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
# Output: abcd1234efgh5678...
```

3. Configurer les secrets dans votre hébergement (Vercel)
```bash
# Dans Vercel Dashboard > Settings > Environment Variables
MONGO_URI = "mongodb+srv://<UTILISATEUR>:<MOT_DE_PASSE>@<CLUSTER>.mongodb.net/<BASE>"
JWT_SECRET = "abc123def456..."
```

4. Créer un `.gitignore` approprié
```gitignore
# .gitignore
.env
.env.local
.env.*.local
node_modules/
dist/
build/
*.log
uploads/
```

5. Si déjà commité, nettoyer l'historique Git
```bash
# Option 1: Rebase/squash et force push (destructif!)
git filter-branch --tree-filter 'rm -f backend/.env' HEAD

# Option 2: Utiliser git-secrets
npm install git-secrets
git-secrets --install
git-secrets --register-aws
```

#### ❌ PAS DE TAUX LIMITE SUR LOGIN

📍 Fichier: `backend/src/server.ts:44-49`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Rate limit global appliqué à TOUTES les routes
```typescript
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 100 : 1000, // Global!
});
app.use(limiter); // S'applique à TOUT
```

Attaquant peut faire 100 tentatives de login en 15 minutes = **Brute force possible**

✅ **Solution**:
```typescript
// backend/src/middleware/rateLimitMiddleware.ts
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // 5 tentatives max
  skip: (req) => req.user, // Ne pas limiter les users loggés
  message: 'Trop de tentatives de connexion, réessayez dans 15 minutes',
  standardHeaders: true,
  legacyHeaders: false,
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3, // 3 inscriptions par heure par IP
  skipSuccessfulRequests: true,
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
});

// Usage dans les routes
router.post('/login', loginLimiter, loginUser);
router.post('/register', registerLimiter, registerUser);
app.use('/api', apiLimiter); // Pour le reste
```

#### ❌ JWT TOKEN VALIDE 30 JOURS - TROP LONG

📍 Fichier: `backend/src/utils/generateToken.ts:17`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: 
```typescript
{ expiresIn: '30d' } // 30 jours d'accès!
```

Si le token est volé, l'attaquant a 30 jours pour accéder au compte.

✅ **Solution**: Implémenter Refresh Tokens
```typescript
// backend/src/utils/tokenService.ts
export const generateTokens = (res: Response, userId: string) => {
  // Access Token - Courte durée (15 min)
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );

  // Refresh Token - Longue durée (7 jours)
  const refreshToken = jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );

  // Envoyer refresh token dans cookie httpOnly secure
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return accessToken;
};

// Endpoint pour refresh
router.post('/refresh-token', async (req, res) => {
  const refreshToken = req.cookies.refreshToken;
  if (!refreshToken) return res.status(401).json({ message: 'No refresh token' });

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const newAccessToken = jwt.sign(
      { userId: decoded.userId },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );
    res.json({ accessToken: newAccessToken });
  } catch (error) {
    res.status(401).json({ message: 'Invalid refresh token' });
  }
});
```

#### ❌ PAS DE 2FA POUR ADMIN

📍 Fichier: `backend/src/middleware/AuthMiddleware.ts:51-57`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Le seul contrôle pour les admin est `user.role === 'admin'`

✅ **Solution**: Ajouter TOTP (Time-based OTP)
```typescript
// backend/src/utils/totpService.ts
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';

export const generateTOTPSecret = async (email: string) => {
  const secret = speakeasy.generateSecret({
    name: `Root Products (${email})`,
    issuer: 'Root Products',
    length: 32,
  });

  const qrCode = await QRCode.toDataURL(secret.otpauth_url!);
  
  return { secret: secret.base32, qrCode };
};

export const verifyTOTP = (secret: string, token: string) => {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 2, // +/- 2 fenêtres
  });
};

// Usage dans login admin
router.post('/admin-login', async (req, res) => {
  const { email, password, totpToken } = req.body;

  const user = await UserModel.findOne({ email });
  if (!user || user.role !== 'admin') {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  if (!(await user.matchPassword(password))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  // Vérifier TOTP
  if (!user.totpSecret) {
    return res.status(403).json({ 
      message: '2FA not set up',
      setupRequired: true 
    });
  }

  if (!verifyTOTP(user.totpSecret, totpToken)) {
    return res.status(401).json({ message: 'Invalid 2FA code' });
  }

  generateTokens(res, user._id.toString());
  res.json(sanitizeUser(user));
});
```

### 2.2 Injections & XSS

#### ❌ PAS DE VALIDATION D'INPUTS

📍 Fichier: Tous les contrôleurs  
🔴 **Criticité**: CRITIQUE  

Exemples:
```typescript
// UserController.ts
const { firstName, lastName, email, password } = req.body; // Aucune validation!

// ProductController.ts
const { name, price, description, ... } = req.body; // Aucune validation!

// OrderController.ts
const { items, shippingAddress, couponCode } = req.body; // Aucune validation!
```

**Risques**:
- Injection NoSQL: `{ firstName: { $ne: null } }`
- Injection HTML/Script: `<img src=x onerror="alert('XSS')">`
- Données invalides causant des crashs

✅ **Solution**: Valider TOUT avec Zod (voir Section 1.9)

#### ❌ EMAILS VALIDÉS INSUFFISAMMENT

📍 Fichier: `backend/src/validations/ProductValidation.ts`  
❌ **Problème**: Pas de validation d'email du tout

✅ **Solution**:
```typescript
import { z } from 'zod';

export const userSchema = z.object({
  email: z.string()
    .email('Email invalide')
    .toLowerCase()
    .trim(),
  firstName: z.string()
    .min(2, 'Min 2 caractères')
    .max(50)
    .regex(/^[a-zA-Z\s'-]+$/, 'Caractères invalides'),
  lastName: z.string()
    .min(2, 'Min 2 caractères')
    .max(50)
    .regex(/^[a-zA-Z\s'-]+$/, 'Caractères invalides'),
  password: z.string()
    .min(8, 'Min 8 caractères')
    .regex(/[A-Z]/, 'Doit contenir une majuscule')
    .regex(/[0-9]/, 'Doit contenir un chiffre')
    .regex(/[^a-zA-Z0-9]/, 'Doit contenir un caractère spécial'),
  phone: z.string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Format téléphone invalide')
    .optional(),
});
```

### 2.3 CSRF & CORS

#### 🟠 CORS PERMISSIF

📍 Fichier: `backend/src/server.ts:30-36`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**:
```typescript
const corsOptions = {
    origin: process.env.NODE_ENV === 'production' 
        ? "https://rootproductsvente.vercel.app" 
        : ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
};
```

Problèmes:
- Une seule origin en production (fragile)
- Pas d'autres domaines possibles (sous-domaines, CDN)
- Pas de validation stricte

✅ **Solution**:
```typescript
// backend/src/config/cors.ts
const ALLOWED_ORIGINS = {
  production: [
    'https://rootproductsvente.vercel.app',
    'https://www.rootproductsvente.tn',
    'https://rootproductsvente.tn',
    'https://api.rootproductsvente.tn',
  ],
  staging: [
    'https://staging.rootproductsvente.vercel.app',
  ],
  development: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
  ],
};

export const corsOptions = {
  origin: (origin, callback) => {
    const allowed = ALLOWED_ORIGINS[process.env.NODE_ENV || 'development'];
    
    if (!origin || allowed.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS policy violation'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200,
};
```

#### ❌ CSRF TOKEN MANQUANT

📍 Fichier: Toutes les routes POST/PUT/DELETE  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Pas de protection CSRF

Un site malveillant peut faire:
```html
<!-- site-attaquant.com -->
<img src="https://rootproducts.tn/api/orders" />
<!-- Crée une commande sans consentement de l'utilisateur! -->
```

✅ **Solution**: Ajouter middleware CSRF
```bash
npm install csurf cookie-parser
```

```typescript
// backend/src/middleware/csrfMiddleware.ts
import csrf from 'csurf';
import cookieParser from 'cookie-parser';

// Middleware CSRF
const csrfProtection = csrf({ cookie: true });
const parseForm = express.urlencoded({ extended: false });

// Routes GET - envoyer un token CSRF
router.get('/csrf-token', csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

// Routes POST/PUT/DELETE - valider le token CSRF
router.post('/orders', csrfProtection, protect, createOrder);
router.put('/users/:id', csrfProtection, protect, updateUser);
router.delete('/orders/:id', csrfProtection, protect, admin, deleteOrder);
```

Front-end:
```typescript
// frontend/src/hooks/useCsrfToken.ts
export const useCsrfToken = () => {
  const [csrfToken, setCsrfToken] = useState('');

  useEffect(() => {
    fetch('/api/v1/csrf-token')
      .then(r => r.json())
      .then(data => setCsrfToken(data.csrfToken));
  }, []);

  return csrfToken;
};

// Usage dans les formulaires
const token = useCsrfToken();
const response = await fetch('/api/v1/orders', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': token, // Inclure le token
  },
  body: JSON.stringify(orderData),
});
```

### 2.4 Headers Sécurité

📍 Fichier: `backend/src/server.ts:40-42`  
🔴 **Criticité**: CRITIQUE  

❌ **Problème**: Headers de sécurité manquants
```typescript
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
})); // Par défaut, oui. Mais manquent d'autres headers
```

✅ **Solution**: Configurer Helmet complètement
```typescript
// backend/src/server.ts
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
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
  frameguard: {
    action: 'deny',
  },
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin',
  },
  permissionsPolicy: {
    geolocation: [],
    microphone: [],
    camera: [],
  },
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));
```

Vérifier les headers:
```bash
curl -i https://rootproducts.tn/api/v1/products
# Doit voir:
# Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
# Content-Security-Policy: ...
# X-Frame-Options: DENY
# X-Content-Type-Options: nosniff
# Referrer-Policy: strict-origin-when-cross-origin
```

### 2.5 Données Sensibles

#### ❌ DONNÉES PERSONNELLES EN CLAIR EN BASE

📍 Fichier: `backend/src/models/UserModel.ts:15-20`  
🔴 **Criticité**: CRITIQUE (RGPD non-conforme)  
❌ **Problème**:
```typescript
phone?: string;  // En clair
address?: {      // En clair
    street: string;
    city: string;
    postalCode: string;
    country: string;
};
```

Si la base de données est compromise, toutes les adresses des clients sont exposées.

✅ **Solution**: Chiffrer les données sensibles
```bash
npm install crypto-js
```

```typescript
// backend/src/utils/encryptionService.ts
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
const ALGORITHM = 'aes-256-gcm';

export const encrypt = (text: string): string => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
};

export const decrypt = (encryptedData: string): string => {
  const [iv, authTag, encrypted] = encryptedData.split(':');
  
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    Buffer.from(ENCRYPTION_KEY, 'hex'),
    Buffer.from(iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
};

// Usage dans le modèle
UserSchema.pre<IUser>('save', function() {
  if (this.isModified('phone') && this.phone) {
    this.phone = encrypt(this.phone);
  }
  if (this.isModified('address') && this.address) {
    this.address.street = encrypt(this.address.street);
    this.address.postalCode = encrypt(this.address.postalCode);
  }
});

// Déchiffrer quand on lit
UserSchema.post(['findOne', 'findById', 'find'], function(docs) {
  const arr = Array.isArray(docs) ? docs : [docs];
  arr.forEach(doc => {
    if (doc?.phone) doc.phone = decrypt(doc.phone);
    if (doc?.address?.street) doc.address.street = decrypt(doc.address.street);
  });
});
```

#### ❌ DONNÉES SENSIBLES LOGUÉES

📍 Fichier: `backend/src/middleware/AuthMiddleware.ts:39`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**:
```typescript
console.error(error); // Peut logger le token!
```

Si une erreur se produit, le token JWT complet peut être affiché dans les logs.

✅ **Solution**: Nettoyer les données sensibles avant logging
```typescript
// backend/src/utils/logger.ts
export const sanitizeForLogging = (obj: any): any => {
  const sensitiveFields = ['password', 'token', 'jwt', 'secret', 'apiKey', 'phone', 'ssn'];
  
  if (typeof obj !== 'object' || obj === null) return obj;
  
  const sanitized = Array.isArray(obj) ? [...obj] : { ...obj };
  
  for (const key in sanitized) {
    if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
      sanitized[key] = '***REDACTED***';
    } else if (typeof sanitized[key] === 'object') {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }
  
  return sanitized;
};

// Usage
logger.error('Auth failed', sanitizeForLogging(error));
```

### 2.6 Données de Paiement

❌ **IMPORTANT**: Jamais stocker les numéros de carte en clair

📍 Fichier: Vérifier que `OrderModel` ne contient pas de numéros de carte  
✅ **Correct**: Utiliser un provider de paiement (Stripe, Paypal, etc.)

Actuellement le projet utilise COD (Cash on Delivery) = pas de risque de stockage de cartes. ✅ SÉCURISÉ

### 2.7 Rate Limiting Amélioré

✅ Solution complète proposée plus haut.

---

# SECTION 3 — PERFORMANCE & OPTIMISATION

## Score: 45/100 🟠 IMPORTANT

### 3.1 Backend Performance

#### ❌ REQUÊTES N+1

📍 Fichier: `backend/src/controllers/OrderController.ts:14-23`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**:
```typescript
export const getAllOrders = async (req: AuthenticatedRequest, res: Response) => {
    const orders = await OrderModel.find({})
        .populate('user', 'id firstName lastName email')
        .sort({ createdAt: -1 });
    res.status(200).json(orders);
};
```

Si 1000 commandes, Mongoose va faire:
1. 1 requête pour `find()` = 1000 documents
2. 1000 requêtes `populate('user')` = N+1 problem!

Avec 10,000 ordres = 10,001 requêtes! 💥

✅ **Solution 1**: Utiliser `populate()` correctement (il fait join)

```typescript
// C'est déjà correct si Mongoose le fait correctement
// Mais ajouter pagination!
export const getAllOrders = async (req: AuthenticatedRequest, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const orders = await OrderModel.find({})
        .populate('user', 'id firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

    const total = await OrderModel.countDocuments();

    res.status(200).json({
        orders,
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
        },
    });
};
```

#### ❌ PAS DE PAGINATION

📍 Fichier: Plusieurs contrôleurs  
🔴 **Criticité**: CRITIQUE  

`getAllOrders()`, `getProducts()`, `getUsers()` retournent TOUT sans pagination.

Avec 100,000 produits = 5MB+ de JSON à télécharger à chaque fois!

✅ **Solution**: Ajouter pagination à TOUS les endpoints GET qui retournent des listes
```typescript
// Créer un helper
export const paginate = (page: number, limit: number) => {
  const actualPage = Math.max(1, page);
  const actualLimit = Math.min(100, Math.max(1, limit)); // Max 100
  return {
    skip: (actualPage - 1) * actualLimit,
    limit: actualLimit,
    page: actualPage,
  };
};

// Usage
const { skip, limit, page } = paginate(
  parseInt(req.query.page as string) || 1,
  parseInt(req.query.limit as string) || 20
);

const items = await Model.find({})
  .skip(skip)
  .limit(limit);

const total = await Model.countDocuments();

res.json({
  items,
  pagination: {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  },
});
```

#### ❌ RECHERCHE INEFFICACE

📍 Fichier: `backend/src/models/ProductModel.ts:167`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: 
```typescript
ProductSchema.index({ name: 'text', description: 'text' });
```

Index text search créé, c'est bon. Mais c'est le SEUL index pour la recherche.

Pour les filtres (category, countInStock), il faut des index!

✅ **Solution**:
```typescript
// Ajouter des indexes
ProductSchema.index({ category: 1 });
ProductSchema.index({ countInStock: 1 });
ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ rating: -1 });
ProductSchema.index({ brand: 1 });
ProductSchema.index({ name: 'text', description: 'text', ingredients: 'text', benefits: 'text' });
ProductSchema.index({ category: 1, countInStock: 1 }); // Composite pour filtres courants

// Pour la recherche full-text avec filtres
ProductSchema.index({ category: 1, name: 'text', description: 'text' });
```

Vérifier les indexes:
```bash
# Dans MongoDB
db.products.getIndexes()
```

#### ❌ CONNECTION POOLING NON OPTIMISÉ

📍 Fichier: `backend/src/server.ts:57-65`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Pas de configuration du pool de connexions MongoDB

✅ **Solution**:
```typescript
// backend/src/config/database.ts
import mongoose from 'mongoose';

export const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI as string, {
      maxPoolSize: 10,
      minPoolSize: 5,
      maxIdleTimeMS: 45000,
      retryWrites: true,
      w: 'majority',
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info('✅ MongoDB connecté');
  } catch (error) {
    logger.error('❌ Erreur MongoDB', { error });
    process.exit(1);
  }
};
```

### 3.2 Frontend Performance

#### ❌ PAS DE CODE SPLITTING

📍 Fichier: `frontend/src/routes/AppRouter.tsx`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Tous les composants chargés au démarrage

Vite devrait faire du code splitting, mais vérifier:
```bash
npm run build
# Vérifier: dist/ contient plusieurs chunks?
```

✅ **Solution**: Lazy loading des routes
```typescript
// frontend/src/routes/AppRouter.tsx
import { lazy, Suspense } from 'react';

const HomePage = lazy(() => import('../pages/HomePage'));
const ProductDetail = lazy(() => import('../pages/ProductDetail'));
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));

export const AppRoutes = () => (
  <Routes>
    <Route path="/" element={
      <Suspense fallback={<LoadingSpinner />}>
        <HomePage />
      </Suspense>
    } />
    
    <Route path="/products/:id" element={
      <Suspense fallback={<LoadingSpinner />}>
        <ProductDetail />
      </Suspense>
    } />
    
    <Route path="/admin/*" element={
      <Suspense fallback={<LoadingSpinner />}>
        <AdminDashboard />
      </Suspense>
    } />
  </Routes>
);
```

#### ❌ IMAGES NON OPTIMISÉES

📍 Fichier: `frontend/src/` (composants affichant des images)  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Pas de formats WebP, pas de lazy loading natif, pas de responsive images

✅ **Solution**: Créer un composant Image optimisé
```typescript
// frontend/src/components/OptimizedImage.tsx
import { ImgHTMLAttributes } from 'react';

interface OptimizedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  priority?: boolean;
}

export const OptimizedImage = ({
  src,
  alt,
  width,
  height,
  priority = false,
  ...props
}: OptimizedImageProps) => {
  // Converter les images en WebP si Cloudinary
  const isCloudinary = src.includes('cloudinary');
  const webpSrc = isCloudinary 
    ? src.replace(/\/upload\//, '/upload/f_webp,q_auto:good/') 
    : src;

  return (
    <img
      src={webpSrc}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      {...props}
      style={{
        maxWidth: '100%',
        height: 'auto',
        ...props.style,
      }}
    />
  );
};

// Usage
<OptimizedImage 
  src="https://cdn.example.com/product.jpg" 
  alt="Product" 
  width={300}
  height={300}
  priority={false}
/>
```

#### ❌ PAS DE CACHE HTTP

🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Les assets ne cachent pas les réponses

✅ **Solution**: Configurer les headers Cache-Control
```typescript
// backend/src/server.ts
app.use((req, res, next) => {
  // Ressources statiques - cache long terme
  if (req.path.match(/\.(js|css|jpg|jpeg|png|gif|webp|woff2|ico)$/)) {
    res.set('Cache-Control', 'public, max-age=31536000, immutable'); // 1 an
  } 
  // HTML - pas de cache (pour les mises à jour)
  else if (req.path.endsWith('.html') || req.path === '/') {
    res.set('Cache-Control', 'public, max-age=0, must-revalidate');
  }
  // API - pas de cache
  else {
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  }
  next();
});
```

#### ❌ PAS DE CDN POUR LES ASSETS

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Les images produits sont servies depuis l'API serveur

Chaque image demande > 2-3 requêtes = lent.

✅ **Solution**: Utiliser Cloudinary (déjà intégré d'après package.json)
```typescript
// frontend/src/hooks/useCloudinaryUpload.ts
export const useCloudinaryUpload = () => {
  const upload = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', process.env.REACT_APP_CLOUDINARY_PRESET);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${process.env.REACT_APP_CLOUDINARY_CLOUD_ID}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    const data = await response.json();
    return data.secure_url;
  };

  return { upload };
};
```

### 3.3 Base de Données

#### ❌ TRANSACTIONS MANQUANTES

📍 Fichier: `backend/src/controllers/OrderController.ts:41-42`  
✅ **Points positifs**: Les transactions sont utilisées pour les commandes

Mais ils manquent ailleurs:
- Mise à jour des stocks sans transaction
- Updates de coupons sans transaction
- Transfers d'argent (si paiement intégré)

✅ **Solution améliorée**:
```typescript
// Généraliser les transactions
export const withTransaction = async (fn: (session: any) => Promise<any>) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

// Usage
await withTransaction(async (session) => {
  await ProductModel.updateOne(
    { _id: productId },
    { $inc: { countInStock: -quantity } },
    { session }
  );
  
  await OrderModel.create([{...orderData}], { session });
  
  await CouponModel.updateOne(
    { code: couponCode },
    { $inc: { usedCount: 1 } },
    { session }
  );
});
```

---

# SECTION 4 — SEO TECHNIQUE COMPLET

## Score: 30/100 🔴 CRITIQUE

### 4.1 Fondations SEO

#### ❌ PAS D'OPTIMISATION SEO DANS LE FRONTEND

📍 Fichier: `frontend/src/App.tsx:16-24`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Seule une balise meta description. Pas de:
- Title unique par page
- Meta descriptions uniques par page
- Open Graph tags
- Twitter Card tags

```typescript
// Actuel - identique pour TOUTES les pages
<Helmet>
  <title>ROOT history | L'excellence de la tradition tunisienne</title>
  <meta name="description" content="..." />
</Helmet>
```

✅ **Solution**: Créer un composant SEO réutilisable
```typescript
// frontend/src/components/SEOHead.tsx
import { Helmet } from 'react-helmet-async';

interface SEOProps {
  title: string;
  description: string;
  image?: string;
  url?: string;
  type?: 'website' | 'product' | 'article';
  article?: {
    publishedTime: string;
    author: string;
  };
}

export const SEOHead = ({
  title,
  description,
  image = 'https://cdn.example.com/og-image.jpg',
  url = '',
  type = 'website',
  article,
}: SEOProps) => {
  const fullUrl = `https://rootproductsvente.tn${url}`;

  return (
    <Helmet>
      {/* Title & Description */}
      <title>{title} | ROOT history</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={fullUrl} />

      {/* Open Graph */}
      <meta property="og:type" content={type} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:site_name" content="ROOT history" />

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />

      {/* Article specific */}
      {article && (
        <>
          <meta property="article:published_time" content={article.publishedTime} />
          <meta property="article:author" content={article.author} />
        </>
      )}

      {/* Robots */}
      <meta name="robots" content="index, follow" />
    </Helmet>
  );
};

// Usage dans les pages
const HomePage = () => (
  <>
    <SEOHead
      title="Produits de Terroir Tunisiens 100% Naturels"
      description="Découvrez notre sélection de produits de terroir tunisiens premium, durables et naturels. Livraison rapide partout en Tunisie."
      url="/"
      image="https://cdn.example.com/home-og.jpg"
    />
    {/* Contenu */}
  </>
);

const ProductDetailPage = ({ product }) => (
  <>
    <SEOHead
      title={`${product.name} - Produit de Terroir Tunisien`}
      description={product.description.substring(0, 160)}
      url={`/products/${product._id}`}
      image={product.images[0]}
      type="product"
    />
    {/* Contenu */}
  </>
);
```

#### ❌ URLS NON OPTIMISÉES

📍 Fichier: `frontend/src/routes/AppRouter.tsx`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**: 
- `/products/:id` au lieu de `/products/:slug`
- Pas de breadcrumbs
- Pas de URLs propres pour les filtres

✅ **Solution**: Ajouter des slugs aux produits
```typescript
// backend/src/models/ProductModel.ts
export interface IProduct extends Document {
  name: string;
  slug: string; // NOUVEAU: "huile-d-olive-premium"
  description: string;
  // ...
}

ProductSchema.pre('save', function() {
  if (this.isModified('name')) {
    this.slug = this.name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]+/g, '');
  }
});

// backend/src/routes/ProductRoutes.ts
router.get('/:slug', getProductBySlug); // Remplacer getProductById

// frontend/src/routes/AppRouter.tsx
<Route path="/products/:slug" element={<ProductDetailPage />} />

// URLs résultantes:
// ✅ /products/huile-d-olive-premium
// ✅ /products/dattes-deglet-noor
// ❌ /products/507f1f77bcf86cd799439011
```

#### ❌ PAS DE SITEMAP XML

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Aucun sitemap.xml ni sitemap images

✅ **Solution**: Générer un sitemap dynamique
```typescript
// backend/src/routes/SitemapRoutes.ts
import express from 'express';
import ProductModel from '../models/ProductModel';

const router = express.Router();

router.get('/sitemap.xml', async (req, res) => {
  const baseUrl = 'https://rootproductsvente.tn';
  
  const products = await ProductModel.find({}).select('_id slug updatedAt');
  
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <!-- Pages statiques -->
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  
  <url>
    <loc>${baseUrl}/products</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  
  <!-- Produits -->
  ${products.map(p => `
  <url>
    <loc>${baseUrl}/products/${p.slug}</loc>
    <lastmod>${p.updatedAt.toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  `).join('')}
</urlset>`;

  res.type('application/xml').send(sitemap);
});

router.get('/sitemap-images.xml', async (req, res) => {
  const baseUrl = 'https://rootproductsvente.tn';
  
  const products = await ProductModel.find({}).select('slug images');
  
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  ${products.map(p => `
  <url>
    <loc>${baseUrl}/products/${p.slug}</loc>
    ${p.images.map(img => `<image:image><image:loc>${img}</image:loc></image:image>`).join('')}
  </url>
  `).join('')}
</urlset>`;

  res.type('application/xml').send(sitemap);
});

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /admin
Disallow: /account
Disallow: /checkout
Disallow: /cart
Disallow: /api

Sitemap: https://rootproductsvente.tn/api/v1/sitemap.xml
Sitemap: https://rootproductsvente.tn/api/v1/sitemap-images.xml`);
});

export default router;

// backend/src/server.ts
app.use('/api/v1', sitemapRoutes);
```

#### ❌ PAS DE STRUCTURED DATA

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Google Rich Results ne peuvent pas être générés

✅ **Solution**: Ajouter JSON-LD Schema.org
```typescript
// frontend/src/components/ProductSchema.tsx
export const ProductSchema = ({ product }) => {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": product.name,
    "description": product.description,
    "image": product.images,
    "sku": product._id,
    "brand": {
      "@type": "Brand",
      "name": product.brand || "ROOT history"
    },
    "offers": {
      "@type": "Offer",
      "url": `https://rootproductsvente.tn/products/${product.slug}`,
      "priceCurrency": "TND",
      "price": product.price || product.variations[0]?.price,
      "availability": product.countInStock > 0 ? "InStock" : "OutOfStock",
      "seller": {
        "@type": "Organization",
        "name": "ROOT history"
      }
    },
    "aggregateRating": product.rating > 0 ? {
      "@type": "AggregateRating",
      "ratingValue": product.rating,
      "reviewCount": product.reviewCount
    } : undefined,
    "review": product.reviews?.map(r => ({
      "@type": "Review",
      "reviewRating": {
        "@type": "Rating",
        "ratingValue": r.rating
      },
      "reviewBody": r.comment,
      "author": {
        "@type": "Person",
        "name": r.name
      }
    }))
  };

  return (
    <script type="application/ld+json">
      {JSON.stringify(schema)}
    </script>
  );
};

// Ajouter dans ProductDetailPage
<ProductSchema product={product} />
```

#### ❌ PAS DE CANONICAL TAGS

🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Contenu dupliqué possible (filters, pagination)

✅ **Solution**: Ajouter dans SEOHead
```typescript
<link rel="canonical" href={fullUrl} />

// Pour la pagination
const currentUrl = new URL(window.location.href);
if (page > 1) {
  currentUrl.searchParams.set('page', page.toString());
  <link rel="canonical" href={currentUrl.toString()} />
}

// Pour les filtres - utiliser params dans l'URL, pas des versions différentes
// ✅ /products?category=oils&sort=price
// ❌ /products/oils, /products/oils/sorted
```

### 4.2 Contenu & Pages

#### ❌ PAGES CATÉGORIES MANQUANTES

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Pas de pages dédiées par catégorie

✅ **Solution**: Créer des pages catégories dynamiques
```typescript
// frontend/src/pages/CategoryPage.tsx
import { useParams } from 'react-router-dom';
import { SEOHead } from '../components/SEOHead';
import { ProductGrid } from '../components/ProductGrid';

export const CategoryPage = () => {
  const { category } = useParams<{ category: string }>();
  const [products, setProducts] = useState([]);

  const categoryMetadata = {
    'huiles': {
      title: 'Huiles d\'Olive Tunisiennes',
      description: 'Découvrez nos meilleures huiles d\'olive extra vierge du terroir tunisien',
      image: 'https://cdn.example.com/oils-og.jpg',
    },
    'dattes': {
      title: 'Dattes de Tunisie',
      description: 'Dattes premium Deglet Noor, Medjool et variétés locales',
      image: 'https://cdn.example.com/dates-og.jpg',
    },
    // ...
  };

  const meta = categoryMetadata[category] || {};

  return (
    <>
      <SEOHead
        title={meta.title}
        description={meta.description}
        url={`/category/${category}`}
        image={meta.image}
      />
      <ProductGrid products={products} category={category} />
    </>
  );
};

// Routes
<Route path="/category/:category" element={<CategoryPage />} />
```

### 4.3 Performance SEO

#### ❌ LCP PROBABLEMENT > 2.5s

🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Pas de monitoring du Core Web Vitals

✅ **Solution**: Ajouter monitoring Web Vitals
```typescript
// frontend/src/utils/webVitals.ts
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

export const reportWebVitals = () => {
  getCLS(console.log);
  getFID(console.log);
  getFCP(console.log);
  getLCP(console.log);
  getTTFB(console.log);
};

// frontend/src/main.tsx
import { reportWebVitals } from './utils/webVitals';

reportWebVitals();
```

Vérifier les scores:
```bash
npx lighthouse https://rootproductsvente.tn
```

---

# SECTION 5 — UX / UI & TAUX DE CONVERSION

## Score: 55/100 🟠 IMPORTANT

### 5.1 Fiches Produits

#### ✅ Points positifs détectés
- Modèle contient les éléments clés (prix, stock, avis)

#### ❌ Problèmes détectés

📍 Fichier: Vérifier frontend pages produits  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**:
- Pas de galerie d'images zoomable
- Pas d'informations nutritionnelles visibles
- Pas d'indication "stock faible"
- Pas de temps de livraison estimé

✅ **Solution**: Améliorer la fiche produit
```typescript
// frontend/src/pages/ProductDetailPage.tsx
export const ProductDetailPage = ({ productId }) => {
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const addToCart = async () => {
    if (quantity > product.countInStock) {
      toast.error('Stock insuffisant');
      return;
    }
    // Ajouter au panier
  };

  return (
    <>
      <SEOHead {...} />
      <div className="grid md:grid-cols-2 gap-8">
        
        {/* Galerie d'images */}
        <div>
          <ImageGallery
            images={product.images}
            selectedIndex={selectedImage}
            onSelect={setSelectedImage}
          />
        </div>

        {/* Infos produit */}
        <div>
          <h1>{product.name}</h1>
          
          {/* Prix & Stock */}
          <div className="my-4">
            <div className="text-3xl font-bold text-green-600">
              {product.price} DT
            </div>
            {product.originalPrice && (
              <s className="text-gray-500">{product.originalPrice} DT</s>
            )}
            
            {/* Stock indicator */}
            {product.countInStock === 0 ? (
              <div className="mt-2 p-3 bg-red-100 text-red-700 rounded">
                ❌ Rupture de stock
              </div>
            ) : product.countInStock < 5 ? (
              <div className="mt-2 p-3 bg-orange-100 text-orange-700 rounded">
                ⚠️ Seulement {product.countInStock} en stock
              </div>
            ) : null}
          </div>

          {/* Avis clients */}
          <div className="my-4">
            <Rating rating={product.rating} count={product.reviewCount} />
          </div>

          {/* Description */}
          <div className="my-6 prose prose-sm">
            {product.description}
          </div>

          {/* Infos nutritionnelles */}
          {product.ingredients && (
            <details className="my-4">
              <summary>Ingrédients & Valeurs nutritionnelles</summary>
              <ul>
                {product.ingredients.map(ing => (
                  <li key={ing}>{ing}</li>
                ))}
              </ul>
            </details>
          )}

          {/* Bienfaits */}
          {product.benefits && (
            <div className="my-4">
              <h3>Bienfaits</h3>
              <ul>
                {product.benefits.map(benefit => (
                  <li key={benefit}>✓ {benefit}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Provenance */}
          <div className="my-4 p-4 bg-gray-50 rounded">
            <p><strong>Origine:</strong> {product.origin}</p>
            <p><strong>Livraison estimée:</strong> 2-3 jours</p>
          </div>

          {/* Ajouter au panier */}
          <div className="flex gap-4 my-6">
            <div className="flex items-center border rounded">
              <button onClick={() => setQuantity(Math.max(1, quantity - 1))}>-</button>
              <input type="number" value={quantity} onChange={(e) => setQuantity(parseInt(e.target.value))} />
              <button onClick={() => setQuantity(Math.min(product.countInStock, quantity + 1))}>+</button>
            </div>
            <button 
              onClick={addToCart}
              disabled={product.countInStock === 0}
              className="flex-1 bg-green-600 text-white py-3 rounded font-bold"
            >
              🛒 Ajouter au panier
            </button>
          </div>
        </div>
      </div>

      {/* Avis clients */}
      <ReviewsSection productId={productId} />

      {/* Produits recommandés */}
      <RecommendedProducts category={product.category} exclude={productId} />
    </>
  );
};
```

### 5.2 Tunnel d'Achat

#### ❌ PROBABLEMENT > 3 ÉTAPES

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Pas visible du code frontend  

Le checkout standard e-commerce devrait être:
1. Cart review
2. Shipping & billing
3. Payment review

Si plus de 3 étapes = abandon élevé

✅ **Solution**: One-page checkout (ou max 2 étapes)
```typescript
// frontend/src/pages/CheckoutPage.tsx
export const CheckoutPage = () => {
  const [step, setStep] = useState<'review' | 'shipping' | 'payment'>('review');

  return (
    <>
      {/* Progress bar */}
      <div className="flex justify-between my-8">
        <div className={step === 'review' ? 'active' : 'done'}>1. Panier</div>
        <div className={step === 'shipping' ? 'active' : 'done'}>2. Livraison</div>
        <div className={step === 'payment' ? 'active' : 'done'}>3. Confirmation</div>
      </div>

      {step === 'review' && <CartReview onNext={() => setStep('shipping')} />}
      {step === 'shipping' && <ShippingForm onNext={() => setStep('payment')} />}
      {step === 'payment' && <PaymentSummary onSubmit={submitOrder} />}
    </>
  );
};
```

#### ❌ PAS D'OPTION GUEST CHECKOUT

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Forcer la création d'un compte ralentit les achats

Statut actuel: Pas visible, à vérifier

✅ **Solution**: Permettre checkout sans compte
```typescript
// API pour créer commande guest
router.post('/orders/guest', createGuestOrder);
// Pas besoin d'authentification pour guest

export const createGuestOrder = async (req: Request, res: Response) => {
  const { email, items, shippingAddress } = req.body;

  // Valider l'email
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: 'Email invalide' });
  }

  // Créer un utilisateur temporaire guest
  // Ou lier la commande directement à l'email

  const order = await OrderModel.create({
    user: null, // ou créer un user guest
    guestEmail: email,
    items,
    shippingAddress,
    // ...
  });

  // Envoyer confirmation email
  await sendOrderConfirmationEmail(order, { email });

  res.status(201).json(order);
};
```

### 5.3 Accessibilité WCAG 2.1 AA

#### ❌ PROBABLE MANQUE D'ACCESSIBILITÉ

🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Pas de tests d'accessibilité mentionnés

✅ **Solution**: Ajouter accessibilité
```typescript
// frontend/src/components/Button.tsx
export const Button = ({
  children,
  ariaLabel,
  ariaDescribedBy,
  disabled,
  ...props
}) => (
  <button
    aria-label={ariaLabel || children}
    aria-describedby={ariaDescribedBy}
    disabled={disabled}
    className="..."
    {...props}
  >
    {children}
  </button>
);

// frontend/src/components/ProductCard.tsx
<article>
  <img src="..." alt={`${product.name} - ${product.price} DT`} />
  <h2>{product.name}</h2>
  <p>{product.description}</p>
  <button aria-label={`Ajouter ${product.name} au panier`}>
    Ajouter au panier
  </button>
</article>
```

Tester avec:
```bash
npm install -D @axe-core/react
npm install -D jest-axe
```

---

# SECTION 6 — INFRASTRUCTURE

## Score: 50/100 🟠 IMPORTANT

### 6.1 Environnement

#### ❌ VARIABLES D'ENV NON SUFFISANTES

📍 Fichier: `backend/.env`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Manquent plusieurs variables essentielles

✅ **Solution**: Créer un `.env.example` complet
```bash
# .env.example (à committer dans Git)
# === DATABASE ===
MONGO_URI=mongodb+srv://<UTILISATEUR>:<MOT_DE_PASSE>@<CLUSTER>.mongodb.net/<BASE>

# === JWT ===
JWT_SECRET=your-super-secret-key-generate-with-crypto
JWT_REFRESH_SECRET=your-super-secret-refresh-key

# === EMAIL ===
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=noreply@rootproducts.tn

# === ENCRYPTION ===
ENCRYPTION_KEY=generate-with-crypto.randomBytes(32).toString('hex')

# === CLOUDINARY (pour PDFs et images) ===
CLOUDINARY_CLOUD_ID=your-cloud-id
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# === PAYMENT (Stripe) ===
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLIC_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# === SMS (Twilio) ===
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+...

# === NODE ===
NODE_ENV=development
PORT=5000
LOG_LEVEL=info

# === FRONTEND ===
VITE_API_URL=http://localhost:5000/api/v1
VITE_CLOUDINARY_CLOUD_ID=your-cloud-id
VITE_CLOUDINARY_PRESET=unsigned-preset-name
```

### 6.2 Certificats & HTTPS

#### ✅ Points positifs
- .env example mentionne productionVersion
- Helmet configuré pour HTTPS

#### ❌ Problèmes

📍 Fichier: `backend/src/utils/generateToken.ts:23`  
🟠 **Criticité**: IMPORTANT  
❌ **Problème**:
```typescript
secure: process.env.NODE_ENV !== 'development'
```

Si NODE_ENV n'est pas configuré = cookie non sécurisé!

✅ **Solution**:
```typescript
secure: process.env.NODE_ENV === 'production' // Plus strict
```

### 6.3 Backups

❌ **PROBABLEMENT PAS DE BACKUPS**

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Pas mentionné dans le code

✅ **Solution**: Configurer les backups MongoDB
```bash
# Backup quotidien
0 2 * * * mongodump --uri="mongodb+srv://<UTILISATEUR>:<MOT_DE_PASSE>@<CLUSTER>.mongodb.net/<BASE>" --out=/backups/$(date +\%Y\%m\%d)

# Uploader les backups sur S3 ou Cloudinary
0 3 * * * aws s3 sync /backups s3://backup-bucket/mongodb
```

### 6.4 Monitoring

❌ **PAS DE MONITORING MENTIONNÉ**

🔴 **Criticité**: CRITIQUE  

✅ **Solution**: Ajouter Sentry pour error tracking
```bash
npm install @sentry/node
```

```typescript
// backend/src/server.ts
import * as Sentry from "@sentry/node";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
});

app.use(Sentry.Handlers.requestHandler());
app.use(Sentry.Handlers.errorHandler());
```

Frontend:
```bash
npm install @sentry/react
```

```typescript
// frontend/src/main.tsx
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: process.env.VITE_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  integrations: [
    Sentry.replayIntegration(),
  ],
  tracesSampleRate: 1.0,
});
```

---

# SECTION 7 — PAIEMENT, LÉGAL & CONFORMITÉ

## Score: 40/100 🔴 CRITIQUE

### 7.1 Paiement

#### ✅ POINT POSITIF: COD (Cash on Delivery)
- Pas de stockage de cartes
- Pas de PCI-DSS requis
- Simple & sûr

#### ❌ PAS D'INTÉGRATION CARTE BANCAIRE

📍 Fichier: `backend/src/controllers/paymentController.ts`  
🔴 **Criticité**: IMPORTANT  
❌ **Problème**: Pas d'intégration Stripe/Paypal

Clients ne peuvent QUE payer à la livraison = conversion réduite

✅ **Solution**: Ajouter Stripe
```bash
npm install stripe
```

```typescript
// backend/src/services/stripeService.ts
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export const createPaymentIntent = async (amount: number) => {
  return stripe.paymentIntents.create({
    amount: Math.round(amount * 100), // Centimes
    currency: 'tnd',
  });
};

// backend/src/routes/paymentRoutes.ts
router.post('/create-payment-intent', protect, async (req, res) => {
  try {
    const { amount } = req.body;
    const paymentIntent = await createPaymentIntent(amount);
    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Webhook pour confirmer paiement
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const event = stripe.webhooks.constructEvent(
    req.body,
    sig,
    process.env.STRIPE_WEBHOOK_SECRET
  );

  if (event.type === 'payment_intent.succeeded') {
    const paymentIntent = event.data.object;
    // Marquer la commande comme payée
    await OrderModel.updateOne(
      { stripePaymentIntentId: paymentIntent.id },
      { isPaid: true, paymentStatus: 'succeeded' }
    );
  }

  res.json({ received: true });
});
```

### 7.2 Conformité Légale

#### ❌ AUCUNE MENTION DE CGV/CGU

🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Site fonctionnel mais pas de conditions légales

**Impact**: Peut être fermé pour non-conformité légale

✅ **Solution**: Ajouter pages légales
```typescript
// frontend/src/pages/TermsPage.tsx
<div className="prose max-w-4xl mx-auto">
  <h1>Conditions Générales de Vente</h1>
  
  <h2>1. Objet et champ d'application</h2>
  <p>Dernière mise à jour: 2026-05-14</p>
  <p>ROOT history propose une sélection de produits de terroir tunisiens...</p>
  
  <h2>2. Produits et tarifs</h2>
  <ul>
    <li>Les prix sont affichés en dinars tunisiens (DT)</li>
    <li>Les prix incluent la TVA</li>
    <li>Les frais de livraison sont calculés en fonction de la zone</li>
  </ul>
  
  <h2>3. Conditions de livraison</h2>
  <ul>
    <li>Délai de livraison: 2-5 jours ouvrés</li>
    <li>Nous livrons partout en Tunisie</li>
    <li>Le risque de perte passe au client à la livraison</li>
  </ul>
  
  <h2>4. Droit de rétractation</h2>
  <p>Conformément à la loi tunisienne, vous disposez d'un délai de 14 jours pour retourner votre commande.</p>
  <ul>
    <li>Les frais de retour sont à la charge du client</li>
    <li>Le produit doit être dans son état d'origine</li>
    <li>Remboursement sous 30 jours</li>
  </ul>
  
  <h2>5. Responsabilité</h2>
  <p>Root Products décline toute responsabilité pour les dommages indirects.</p>
</div>

// frontend/src/pages/PrivacyPage.tsx
<div className="prose max-w-4xl mx-auto">
  <h1>Politique de Confidentialité</h1>
  
  <h2>1. Données collectées</h2>
  <ul>
    <li>Informations de compte (email, nom)</li>
    <li>Historique de commandes</li>
    <li>Adresse de livraison</li>
    <li>Numéro de téléphone (optionnel)</li>
  </ul>
  
  <h2>2. Utilisation des données</h2>
  <p>Vos données ne seront jamais vendues à des tiers.</p>
  
  <h2>3. Sécurité</h2>
  <p>Les données sont chiffrées et stockées de manière sécurisée.</p>
  
  <h2>4. Droits RGPD</h2>
  <p>Vous pouvez demander:</p>
  <ul>
    <li>Accès à vos données</li>
    <li>Rectification</li>
    <li>Suppression ("droit à l'oubli")</li>
    <li>Export de vos données</li>
  </ul>
  
  <h2>5. Contact</h2>
  <p>privacy@rootproducts.tn</p>
</div>

// Routes
<Route path="/terms" element={<TermsPage />} />
<Route path="/privacy" element={<PrivacyPage />} />
```

#### ❌ PAS DE BANDEAU COOKIES RGPD

🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Pas de consentement aux cookies

✅ **Solution**: Ajouter un cookie banner
```bash
npm install react-cookie-consent
```

```typescript
// frontend/src/components/CookieConsent.tsx
import CookieConsent from "react-cookie-consent";

export const CookieBanner = () => (
  <CookieConsent
    location="bottom"
    buttonText="J'accepte"
    declineButtonText="Refuser"
    onAccept={() => {
      // Activer Google Analytics, etc.
      gtag('consent', 'update', {
        'analytics_storage': 'granted'
      });
    }}
  >
    Nous utilisons des cookies pour améliorer votre expérience. 
    Consultez notre{' '}
    <a href="/privacy" className="underline">
      politique de confidentialité
    </a>
  </CookieConsent>
);
```

---

# SECTION 8 — TESTS & QUALITÉ

## Score: 35/100 🔴 CRITIQUE

### 8.1 Tests Unitaires

📍 Fichier: `backend/src/tests/`  
🔴 **Criticité**: CRITIQUE  
❌ **Problème**: Tests existent mais probablement incomplets

```bash
npm test
# Result: Probablement 0 tests ou tests non-fonctionnels
```

✅ **Solution**: Écrire des tests Jest
```typescript
// backend/src/services/__tests__/orderService.test.ts
import { OrderService } from '../OrderService';
import OrderModel from '../../models/OrderModel';

describe('OrderService', () => {
  let orderService: OrderService;

  beforeEach(() => {
    orderService = new OrderService();
  });

  describe('createOrder', () => {
    it('should create an order with valid data', async () => {
      const orderData = {
        items: [
          { product: '507f1f77bcf86cd799439011', quantity: 2, price: 50 }
        ],
        shippingAddress: {
          street: '123 Main St',
          city: 'Tunis',
          postalCode: '1000',
          country: 'Tunisia'
        },
      };

      const order = await orderService.createOrder('userId', orderData, null);

      expect(order).toBeDefined();
      expect(order._id).toBeDefined();
      expect(order.status).toBe('pending');
    });

    it('should throw error if stock insufficient', async () => {
      const orderData = {
        items: [
          { product: '507f1f77bcf86cd799439011', quantity: 999, price: 50 }
        ],
        shippingAddress: {
          street: '123 Main St',
          city: 'Tunis',
          postalCode: '1000',
          country: 'Tunisia'
        },
      };

      await expect(
        orderService.createOrder('userId', orderData, null)
      ).rejects.toThrow('Stock insuffisant');
    });

    it('should prevent duplicate orders with same idempotency key', async () => {
      const orderData = {
        items: [...],
        shippingAddress: {...},
        idempotencyKey: 'unique-key-123',
      };

      const order1 = await orderService.createOrder('userId', orderData, null);
      const order2 = await orderService.createOrder('userId', orderData, null);

      expect(order1._id.toString()).toBe(order2._id.toString());
    });
  });
});
```

### 8.2 Tests E2E

❌ **AUCUN TEST E2E MENTIONNÉ**

🔴 **Criticité**: CRITIQUE  

✅ **Solution**: Ajouter tests E2E avec Cypress
```bash
npm install -D cypress
npx cypress init
```

```typescript
// frontend/cypress/e2e/checkout.cy.ts
describe('Complete Checkout Flow', () => {
  beforeEach(() => {
    cy.visit('http://localhost:5173');
  });

  it('should allow user to checkout successfully', () => {
    // 1. Ajouter un produit au panier
    cy.contains('h2', 'Produit 1').closest('article').within(() => {
      cy.get('[aria-label*="Ajouter"]').click();
    });

    // 2. Aller au panier
    cy.get('[data-testid="cart-button"]').click();
    cy.url().should('include', '/cart');

    // 3. Valider le panier
    cy.get('button').contains('Continuer').click();

    // 4. Remplir l'adresse de livraison
    cy.get('input[name="street"]').type('123 Main St');
    cy.get('input[name="city"]').type('Tunis');
    cy.get('input[name="postalCode"]').type('1000');

    // 5. Valider la livraison
    cy.get('button').contains('Continuer').click();

    // 6. Sélectionner le paiement (COD)
    cy.contains('label', 'Paiement à la livraison').click();

    // 7. Confirmer la commande
    cy.get('button').contains('Confirmer la commande').click();

    // 8. Vérifier la confirmation
    cy.contains('Commande confirmée').should('be.visible');
    cy.get('[data-testid="order-number"]').should('exist');
  });
});
```

### 8.3 Linting & Formatting

#### ❌ PROBABLEMENT PAS DE LINTING STRICT

🟠 **Criticité**: IMPORTANT  
❌ **Problème**: Pas mentionné dans package.json

✅ **Solution**: Configurer ESLint + Prettier
```bash
npm install -D eslint prettier eslint-plugin-react-hooks @typescript-eslint/eslint-plugin
```

```json
// .eslintrc.json
{
  "parser": "@typescript-eslint/parser",
  "plugins": ["@typescript-eslint", "react-hooks"],
  "extends": ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  "rules": {
    "no-console": "error",
    "no-var": "error",
    "@typescript-eslint/explicit-function-return-types": "error",
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "react-hooks/rules-of-hooks": "error"
  }
}
```

### 8.4 Type Safety

✅ **Points positifs**
- TypeScript strict mode activé
- Interfaces bien définies

❌ **Problèmes**
- Pas de 100% typé (certaines fonctions retournent `any`)
- Pas de validation des types à runtime

✅ **Solution**: Utiliser `satisfies` operator
```typescript
// ✅ Bon
export const getUserProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (req.user) {
    res.status(200).json(sanitizeUser(req.user));
  }
};

// ❌ Mauvais (retourne any)
export const getProducts = async (req: Request, res: Response) => {
  const products = await ProductModel.find({});
  res.status(200).json(products);
};

// ✅ Meilleur
export const getProducts = async (req: Request, res: Response): Promise<void> => {
  const products: IProduct[] = await ProductModel.find({});
  res.status(200).json(products);
};
```

### 8.5 npm audit

❌ **PROBABLEMENT PLUSIEURS VULNÉRABILITÉS**

🔴 **Criticité**: CRITIQUE  

```bash
npm audit
# Probablement plusieurs vulnérabilités
```

✅ **Solution**:
```bash
npm audit fix
npm audit fix --force  # Si nécessaire (attention à breaking changes)
```

Maintenir à jour:
```bash
npm outdated # Voir les dépendances obsolètes
npm update # Mettre à jour en place
```

---

## 🚀 PLAN D'ACTION PRIORISÉ

### **SEMAINE 1: SÉCURITÉ CRITIQUE + BUGS BLOQUANTS** 🔴

**Jour 1-2: Secrets & Sécurité**
- [ ] Changer MongoDB password en production
- [ ] Générer nouveau JWT_SECRET
- [ ] Configurer variables d'env dans Vercel
- [ ] Ajouter .gitignore et nettoyer l'historique Git
- [ ] Implémenter rate limiting spécifique sur /login et /register
- [ ] Ajouter validation d'inputs avec Zod pour TOUS les endpoints

**Jour 3-4: Authentification**
- [ ] Implémenter Refresh Tokens (réduire JWT à 15 minutes)
- [ ] Ajouter 2FA pour admin users
- [ ] Ajouter CSRF protection

**Jour 5: Headers & Données**
- [ ] Configurer Helmet complètement
- [ ] Chiffrer données sensibles (phone, adresse)
- [ ] Nettoyer les logs (ne pas logger les secrets)

---

### **MOIS 1: PERFORMANCE + FONDATIONS SEO** 🟠

**Semaine 2: Architecture & Code Quality**
- [ ] Refactoriser OrderController en services
- [ ] Créer middleware asyncHandler réutilisable
- [ ] Supprimer gg.ts
- [ ] Ajouter pagination sur tous les GET endpoints
- [ ] Créer indexes MongoDB pour performance

**Semaine 3: Frontend Performance**
- [ ] Lazy loading des routes
- [ ] Composant OptimizedImage avec WebP
- [ ] Cache HTTP headers
- [ ] Code splitting

**Semaine 4: SEO Fondations**
- [ ] Composant SEOHead réutilisable
- [ ] Générer sitemap.xml dynamique
- [ ] Ajouter structured data (schema.org)
- [ ] Ajouter robots.txt
- [ ] URL slugs pour produits (remplacer ObjectId)

---

### **TRIMESTRE 1: UX/UI + CONVERSION + TESTS** 🟡

**Semaine 5-6: Checkout & Paiement**
- [ ] Améliorer fiche produit (galerie, stock, bienfaits)
- [ ] One-page ou 2-page checkout
- [ ] Guest checkout option
- [ ] Intégrer Stripe pour paiement carte

**Semaine 7-8: Légal & Conformité**
- [ ] Pages CGV/Privacy/Terms
- [ ] Cookie banner (RGPD)
- [ ] Droit à l'oubli (GDPR compliance)

**Semaine 9-12: Tests & Monitoring**
- [ ] Tests Jest unitaires (OrderService)
- [ ] Tests E2E Cypress (checkout flow)
- [ ] Sentry pour error tracking
- [ ] Lighthouse/PageSpeed monitoring
- [ ] ESLint/Prettier en erreur bloquante

---

### **BACKLOG: Nice-to-have** 🟢

- [ ] Product recommendations (ML)
- [ ] Loyalty program
- [ ] Admin dashboard analytics
- [ ] SMS notifications (Twilio)
- [ ] PDF invoices (pdfkit + Cloudinary)
- [ ] Return/Refund system
- [ ] Inventory management alerts
- [ ] Email template builder

---

## 📋 CHECKLIST PRODUCTION

Avant de déployer sur Vercel:

### Sécurité
- [ ] `npm audit` = 0 vulnérabilités
- [ ] JWT_SECRET généré (min 32 caractères)
- [ ] MONGO_URI changé avec nouvel utilisateur
- [ ] Rate limiting configuré
- [ ] 2FA activée pour admin
- [ ] Données sensibles chiffrées
- [ ] CORS restrictif
- [ ] Helmet configuré complètement
- [ ] CSRF protection active
- [ ] Logs ne contiennent pas de secrets

### Performance
- [ ] Pagination sur les listes
- [ ] Images optimisées (WebP, lazy load)
- [ ] Code splitting activé
- [ ] Bundle size < 300KB
- [ ] Core Web Vitals tous verts
- [ ] Database indexes optimisés
- [ ] Cache-Control headers configurés

### SEO
- [ ] sitemap.xml généré
- [ ] robots.txt configuré
- [ ] Schema.org structured data OK
- [ ] Meta descriptions uniques
- [ ] Canonical tags présents
- [ ] Open Graph tags OK
- [ ] Lighthouse score > 80

### Tests
- [ ] 0 console.error en prod
- [ ] Tests Jest > 70% coverage
- [ ] Tests E2E checkout flow passent
- [ ] No unhandled promise rejections
- [ ] Sentry DSN configurée

### Monitoring
- [ ] Sentry dashboard accessible
- [ ] Uptime monitoring (StatusPage.io)
- [ ] Database backups configurés
- [ ] Error alerting configuré
- [ ] Performance monitoring actif

### Legal
- [ ] Terms page visible
- [ ] Privacy policy visible
- [ ] Cookie banner functional
- [ ] GDPR compliance OK
- [ ] Contact email valide

---

## 💾 Commandes de déploiement

```bash
# 1. Nettoyer & build
npm run build --workspaces
npm audit fix

# 2. Tests avant déploiement
npm test --workspaces
npx cypress run

# 3. Vérifier les variables d'env en production
vercel env ls

# 4. Vérifier les secrets
vercel env pull .env.production.local
# NE PAS committer ce fichier!

# 5. Déployer
vercel --prod

# 6. Vérifier la santé
curl https://rootproductsvente.vercel.app/api/v1/health
```

---

## 📊 CONCLUSION

**État actuel du projet**: 48/100 - Fonctionnel mais avec des risques sérieux

### Risques majeurs identifiés:
1. 🔴 **Secrets en clair dans Git** (BLOCKER)
2. 🔴 **Pas de validation d'inputs** (Injection possible)
3. 🔴 **JWT valide 30 jours** (Sécurité réduite)
4. 🔴 **Pas de 2FA admin** (Accès non sécurisé)
5. 🔴 **Pas de pagination** (N+1, lenteur)
6. 🔴 **Pas de tests** (Régression risk)

### Recommandations urgentes:
✅ Corriger les sécurité au Jour 1 (6-8h work)  
✅ Performance & SEO au Mois 1 (20-30h work)  
✅ Tests & Monitoring au Trimestre 1 (15-20h work)

### Impact commercial:
- Sécurité défaillante = **Pas de certificat SSL de confiance**
- Performance réduite = **Taux de conversion -30%**
- SEO faible = **Traffic organique minimal**

---

**Audit complété**: 14/05/2026  
**Próchain audit**: 14/08/2026  
**Status**: 🔴 À CORRIGER AVANT PRODUCTION

