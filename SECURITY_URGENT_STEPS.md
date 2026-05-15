# 🚨 SÉCURITÉ D'URGENCE - ÉTAPES IMMÉDIATES

**Statut**: À faire AVANT tout déploiement en production  
**Temps estimé**: 2-3 heures  
**Criticité**: 🔴 BLOCKER - Ne pas ignorer!

---

## ✅ ÉTAPE 1: GÉNÉRER LES SECRETS (15 min)

### 1.1 Générer JWT_SECRET
```bash
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
```
**Output**: `JWT_SECRET=abc123def456...` (copier cette ligne entière)

### 1.2 Générer JWT_REFRESH_SECRET
```bash
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
```

### 1.3 Générer ENCRYPTION_KEY
```bash
node -e "console.log('ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
```

### 1.4 Noter les valeurs générées
Créer un fichier temporaire `/tmp/secrets.txt` (JAMAIS commiter!):
```
JWT_SECRET=xxx
JWT_REFRESH_SECRET=xxx
ENCRYPTION_KEY=xxx
```

---

## ✅ ÉTAPE 2: CONFIGURER MONGODB EN PRODUCTION (30 min)

### 2.1 Créer un nouvel utilisateur MongoDB (IMPORTANT!)
1. Aller sur [MongoDB Atlas](https://cloud.mongodb.com)
2. Se connecter avec le compte admin
3. Sélectionner le cluster `rootproducts`
4. Aller à: **Database Access** > **Add New Database User**
5. Créer un nouvel utilisateur avec:
   - **Username**: `rootproducts_prod`
   - **Password**: Générer une clé très forte (min 32 chars)
     ```bash
     node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
     ```
   - **Role**: `Built-in role` > `readWriteAnyDatabase`
   - **Database User Privileges**: Admin
6. Cliquer **Create Database User**

### 2.2 Obtenir la connection string
1. Aller à: **Clusters** > **Connect**
2. Sélectionner: **Connect your application**
3. Choisir: **Node.js** > **3.6 or higher**
4. Copier la connection string
5. Remplacer `<username>` et `<password>` par les identifiants créés
6. Exemple:
```
mongodb+srv://rootproducts_prod:PASSWORD@rootproducts.mongodb.net/rootproducts_db?retryWrites=true&w=majority
```

### 2.3 Tester la connexion
```bash
node -e "
const uri = 'mongodb+srv://rootproducts_prod:PASSWORD@...';
const mongoose = require('mongoose');
mongoose.connect(uri).then(() => {
  console.log('✅ Connexion MongoDB OK');
  process.exit(0);
}).catch(e => {
  console.error('❌ Erreur:', e.message);
  process.exit(1);
});
"
```

---

## ✅ ÉTAPE 3: CONFIGURER LES VARIABLES D'ENV DANS VERCEL (20 min)

### 3.1 Accéder à Vercel Dashboard
1. Aller sur [Vercel Dashboard](https://vercel.com/dashboard)
2. Sélectionner le projet `rootproductsvente`
3. Aller à: **Settings** > **Environment Variables**

### 3.2 Ajouter les variables (production)
Ajouter chacune avec `Environment: Production`:

| Variable | Valeur | Source |
|----------|--------|--------|
| `NODE_ENV` | `production` | Littéral |
| `PORT` | `5000` | Littéral |
| `MONGO_URI` | Votre URI depuis Step 2.2 | MongoDB Atlas |
| `JWT_SECRET` | Généré step 1.1 | Crypto |
| `JWT_REFRESH_SECRET` | Généré step 1.2 | Crypto |
| `ENCRYPTION_KEY` | Généré step 1.3 | Crypto |
| `SMTP_HOST` | `smtp.gmail.com` | Votre config |
| `SMTP_PORT` | `587` | Votre config |
| `SMTP_USER` | Votre email Gmail | Votre config |
| `SMTP_PASS` | App password Gmail | Voir step 3.3 |
| `EMAIL_FROM` | `noreply@rootproducts.tn` | Votre branding |
| `LOG_LEVEL` | `info` | Littéral |

### 3.3 Obtenir Gmail App Password (pour SMTP)
1. Aller à [Google Account Security](https://myaccount.google.com/security)
2. Activer **2-Step Verification** si pas déjà fait
3. Aller à: **App passwords**
4. Sélectionner **Mail** et **Windows Computer**
5. Générer un mot de passe d'app
6. Copier: `SMTP_PASS=votre_app_password`

### 3.4 Vérifier la sauvegarde
Cliquer **Save** pour chaque variable. Vous devriez voir une notification "✅ Saved"

---

## ✅ ÉTAPE 4: VÉRIFIER LE .GITIGNORE (5 min)

```bash
# S'assurer que .gitignore existe et contient:
grep -E "^\.env" .gitignore

# Output attendu:
# .env
# .env.local
# .env.*.local
```

Si manquant, le fichier a déjà été créé dans le repo.

---

## ✅ ÉTAPE 5: VÉRIFIER LE DEPLOYMENT LOCAL (20 min)

### 5.1 Installer les dépendances de sécurité
```bash
cd backend
npm install crypto-js    # Optionnel, déjà en dépendance
npm audit fix            # Corriger les vulnérabilités connues
```

### 5.2 Créer le .env local (DEV ONLY)
```bash
cd backend
cat > .env << EOF
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://arwachattouti_db_user:chattouti123@rootproducts.edahbuf.mongodb.net/rootproducts_db?retryWrites=true&w=majority
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
JWT_REFRESH_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
ENCRYPTION_KEY=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=noreply@rootproducts.tn
LOG_LEVEL=debug
EOF
```

### 5.3 Tester le serveur
```bash
npm run dev
# Doit afficher: 🚀 Serveur local : http://localhost:5000
# Sans erreurs de connexion
```

### 5.4 Tester la validation
```bash
# Test register sans validation (DOIT échouer)
curl -X POST http://localhost:5000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"test"}'

# Output attendu: 400 avec erreur de validation

# Test login avec rate limiting (DOIT échouer après 5 tentatives)
for i in {1..6}; do
  curl -X POST http://localhost:5000/api/users/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@test.com","password":"invalid"}'
done

# La 6ème devrait retourner: 429 Too Many Requests
```

---

## ✅ ÉTAPE 6: COMMIT ET PUSH (10 min)

### 6.1 Vérifier les fichiers modifiés
```bash
git status

# Ne DOIT PAS contenir:
# - backend/.env
# - .env.production
# - Secrets en clair

# DOIT contenir:
# - .gitignore (nouveau)
# - backend/.env.example (nouveau)
# - Les fichiers de validation et middleware
```

### 6.2 Ajouter et commiter
```bash
git add .gitignore backend/.env.example \
  backend/src/validations/ \
  backend/src/middleware/ \
  backend/src/utils/EncryptionService.ts

git commit -m "🔒 Security: Add input validation, rate limiting, encryption service

- Add Zod validation schemas for users and orders
- Implement strict rate limiting on auth endpoints
- Add encryption service for sensitive data
- Add CSRF protection middleware
- Improve AuthMiddleware with proper error handling
- Add .gitignore to prevent secret leaks
- Create .env.example template

This is CRITICAL for production security."
```

### 6.3 Push vers le repo
```bash
git push origin main
```

---

## ✅ ÉTAPE 7: DÉPLOYER EN PRODUCTION (15 min)

### 7.1 Déclencher le déploiement
1. Aller sur [Vercel Dashboard](https://vercel.com/dashboard)
2. Sélectionner `rootproductsvente`
3. Cliquer **Deployments** > **Redeploy**
4. Sélectionner le commit de sécurité
5. Cliquer **Redeploy**

### 7.2 Attendre la compilation
- Doit montrer "✅ Production Deployment" en vert
- Ne doit PAS contenir de warnings sur les secrets

### 7.3 Tester en production
```bash
# Tester une requête
curl https://rootproductsvente.vercel.app/api/v1/health

# Doit retourner 200 OK avec du JSON
```

---

## ✅ ÉTAPE 8: SÉCURISER LE REPOSITORY (30 min)

### 8.1 Activer les protections GitHub
1. Aller sur [GitHub Repository Settings](https://github.com/USERNAME/rootproducts/settings)
2. Aller à: **Branch protection rules**
3. Ajouter une règle pour `main`:
   - ✅ Require a pull request before merging
   - ✅ Require approval from a code owner
   - ✅ Dismiss stale pull request approvals

### 8.2 Configurer Secret Scanning
1. Aller à: **Security & Analysis**
2. Activer: **Secret scanning** (si disponible)
3. Activer: **Dependabot alerts**

### 8.3 Ajouter un CODEOWNERS
Créer le fichier `CODEOWNERS`:
```bash
cat > .github/CODEOWNERS << EOF
# Security
*.env* @yourname
backend/src/middleware/ @yourname
backend/src/utils/EncryptionService.ts @yourname

# All files
* @yourname
EOF

git add .github/CODEOWNERS
git commit -m "Add CODEOWNERS for security review"
git push
```

---

## ✅ ÉTAPE 9: VÉRIFICATION FINALE (30 min)

### 9.1 Checklist sécurité
- [ ] ✅ Secrets générés (JWT, ENCRYPTION_KEY)
- [ ] ✅ MongoDB nouvel utilisateur créé
- [ ] ✅ Variables Vercel configurées
- [ ] ✅ .env.example visible dans le repo (pas .env!)
- [ ] ✅ .gitignore a .env
- [ ] ✅ Code deployé en production
- [ ] ✅ Tests de validation réussis
- [ ] ✅ Rate limiting testé
- [ ] ✅ Aucun secret dans les logs
- [ ] ✅ HTTPS forcé en production

### 9.2 Auditer avec npm audit
```bash
npm audit --audit-level=moderate

# DOIT montrer: "found 0 vulnerabilities" ou juste des LOW
# Ne DOIT PAS montrer: "CRITICAL" ou "HIGH"
```

### 9.3 Vérifier les headers de sécurité
```bash
curl -I https://rootproductsvente.vercel.app

# Doit contenir:
# - Strict-Transport-Security: max-age=31536000
# - Content-Security-Policy: ...
# - X-Frame-Options: DENY
# - X-Content-Type-Options: nosniff
```

---

## 🚨 SI QUELQUE CHOSE EST MAL CONFIGURÉ

### Symptôme: "MONGO_URI is not set"
```bash
# Vérifier Vercel
vercel env ls

# Doit montrer MONGO_URI dans la liste
# Si absent: go to Vercel > Settings > Environment Variables > Add
```

### Symptôme: "JWT_SECRET is not properly configured"
```bash
# Vérifier le .env local (dev)
cat backend/.env | grep JWT_SECRET

# Doit montrer une clé de 128+ caractères hex
# Si vide: Régénérer avec le command step 1.1
```

### Symptôme: "Connection timeout to MongoDB"
```bash
# Tester la connexion
node -e "
const uri = process.env.MONGO_URI;
const mongoose = require('mongoose');
mongoose.connect(uri).then(() => console.log('✅ OK')).catch(e => console.error('❌', e.message));
"

# Si échoue:
# 1. Vérifier que URI est correcte
# 2. Vérifier que username/password sont corrects
# 3. Vérifier que MongoDB Atlas permet les IPs (whitelist)
```

---

## 📋 CHECKLIST COMPLÈTE AVANT PRODUCTION

```markdown
## Sécurité Secrets
- [ ] JWT_SECRET généré et configuré dans Vercel
- [ ] JWT_REFRESH_SECRET généré et configuré
- [ ] ENCRYPTION_KEY généré et configuré
- [ ] Aucun secret en clair dans Git
- [ ] .env dans .gitignore
- [ ] .env.example visible dans repo (sans secrets)

## Base de données
- [ ] Nouvel utilisateur MongoDB créé (production)
- [ ] Ancien utilisateur n'est plus utilisé
- [ ] Connection string testée avec npm run dev
- [ ] MongoDB URI configurée dans Vercel

## Validation & Rate Limiting
- [ ] Zod validation active sur /register
- [ ] Zod validation active sur /login
- [ ] Rate limiting: max 5 login/15min
- [ ] Rate limiting: max 3 register/1h
- [ ] Tests de validation réussis

## Middleware sécurité
- [ ] AuthMiddleware amélioration deployée
- [ ] CSRF protection middleware déployé (si utilisé)
- [ ] Helmet configuré avec CSP, HSTS, etc.
- [ ] Aucun console.log de secrets
- [ ] EncryptionService déployé

## Headers HTTP
- [ ] Strict-Transport-Security: max-age=31536000
- [ ] Content-Security-Policy configurée
- [ ] X-Frame-Options: DENY
- [ ] X-Content-Type-Options: nosniff
- [ ] Referrer-Policy configurée

## Monitoring
- [ ] Logs en production ne contiennent pas de secrets
- [ ] Error handling amélioration en place
- [ ] Rate limit errors loguées correctement

## Code
- [ ] npm audit: zéro vulnérabilités critiques/hautes
- [ ] ESLint sans erreurs
- [ ] TypeScript compile sans erreurs
- [ ] Tous les tests passent

## Déploiement
- [ ] Commit de sécurité sur main
- [ ] Vercel déployé avec succès
- [ ] Production health check: 200 OK
- [ ] HTTPS forcé
```

---

## 📞 EN CAS DE PROBLÈME

1. **Lire les logs Vercel**: Settings > Deployments > Logs
2. **Vérifier npm audit**: `npm audit`
3. **Tester localement**: `npm run dev`
4. **Vérifier les variables**: `vercel env ls`
5. **Nettoyer le cache**: `npm cache clean --force` puis `npm install`

---

**Statut**: 🟢 Prêt pour production une fois ces steps complétées  
**Temps total**: ~3 heures  
**Criticité**: 🔴 NE PAS IGNORER
