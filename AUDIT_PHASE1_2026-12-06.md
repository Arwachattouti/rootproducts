# Audit Phase 1 — ROOT history (rootproducts)

**Date :** 6 décembre 2026 · **Branche auditée :** `arena/9f150b80-rootproducts` (base `main` @ `d42069c`, commit unique squashed) · **Site :** https://rootproducts.vercel.app/ · **Base :** Supabase `rootproducts` (`kpboobxievokmvqmnkwi`, eu-west-1, PostgreSQL 17)

**Nature de cette phase : lecture seule.** Aucun code applicatif ni aucune donnée de production n'ont été modifiés. Seul ce rapport est ajouté au dépôt. Les `node_modules`/`dist` générés pour les tests ont été ignorés par Git et le `package-lock.json` touché par l'installation a été restauré.

## Décisions du propriétaire (intégrées au plan)
1. **Paiement : COD + Paymee réparé** (migration du paiement vers Supabase).
2. **Catalogue : les vrais produits seront fournis** par le propriétaire (la démo actuelle n'est pas le catalogue final).
3. **Légal : masquer les pages légales** tant que les informations d'entreprise sont « [À COMPLÉTER] ».
4. **Méthode : audit complet d'abord** (ce document), corrections seulement après revalidation.

## Méthode et outils
- Exploration complète du dépôt (frontend Vite/React/TS, backend Express 5/TS, migrations SQL, config Vercel).
- **Build réel** : frontend `vite build` OK (16,5 s) ; backend `tsc` **en échec** (voir A-03) ; **ESLint** : 163 problèmes (147 erreurs) ; **tests Jest backend : non exécutables** (voir A-05) ; **`npm audit`** : frontend prod = 7 vulns (5 high, 0 critical), backend prod = 13 vulns (2 critical, 9 high).
- **Supabase (connecteur, lecture seule)** : `list_projects`, `list_migrations` (vide), `get_project_health` (sain), `get_auth_config`, `list_edge_functions` (0), `list_branches` (0), requêtes `SELECT` sur tables/indexes/contraintes/déclencheurs/fonctions/politiques RLS/buckets/comptages. Équivalent manuel des *Supabase Advisors* (l'UI Advisors n'est pas accessible via le connecteur).
- **Site en ligne** : consultation externe le 06/12/2026 — la page d'accueil se charge mais affiche « Erreur lors du chargement des produits phares » ; `/products`, `/about`, `/api/products`, `/sitemap.xml`, `/robots.txt` n'ont pas répondu (voir A-01/A-02).
- **Limites honnêtes** : Lighthouse **non exécuté** (le sandbox n'a pas d'accès navigateur/réseau vers le site) ; parcours d'achat réel **non testé** (API en erreur + 0 utilisateur en base — créer des comptes en production exigerait votre accord) ; logs Vercel non accessibles (l'hypothèse A-01 doit être confirmée dans vos logs) ; plan Supabase/sauvegardes non visibles via le connecteur.

---

# A. Code et architecture

### A-01 🔴 Critique — L'API de production semble hors service (boutique invendable)
- **Où :** `backend/src/server.ts:28` (`assertProductionPaymentConfig()`), `:95-104` (`connectDB()` → `process.exit(1)`), `backend/src/config/payment.ts`.
- **Constat :** au démarrage, le serveur **plante** si la configuration Paymee est incomplète en production, et appelle `process.exit(1)` si le healthcheck Supabase échoue. En serverless Vercel, une exception au chargement de la fonction = toutes les routes `/api/*`, `/sitemap.xml`, `/robots.txt` en erreur. C'est cohérent avec les échecs observés en ligne le 06/12 et le message d'erreur « produits phares » sur la home.
- **Impact :** aucun produit chargé, aucune commande possible, SEO technique mort. C'est le blocage n°1.
- **Solution :** vérifier les variables d'environnement Vercel (sans les afficher) ; rendre le contrôle Paymee **non bloquant** (log + désactivation propre de `/api/payments/*` en 503, jamais un crash global) ; retirer `process.exit` au profit d'un healthcheck dégradé. Tester en preview avant production.
- **Effort/Gain :** S / Critique.

### A-02 🔴 Critique — Migration MongoDB → Supabase inachevée : 5 modules encore sur Mongoose
- **Où :** `backend/src/controllers/paymentController.ts` (entier), `AnalyticsController.ts`, `SeoController.ts:55,101,157,184+`, `InventoryController.ts:163`, `backend/src/services/InventoryService.ts`, `ReturnService.ts`, `SeoService.ts:16,19,304` ; modèles `backend/src/models/*.ts` (Mongoose).
- **Constat :** `server.ts` ne connecte **que** Supabase (healthcheck `store_settings`). Aucune connexion MongoDB n'est établie. Pourtant analytics, SEO (sitemap inclus), inventaire, retours et **paiement Paymee** utilisent encore `ProductModel.find()`, `OrderModel.aggregate()`, `Types.ObjectId.isValid()`… Sur des identifiants Supabase (UUID texte), `ObjectId.isValid()` rejette les commandes réelles : le paiement en ligne est structurellement mort, indépendamment des clés.
- **Impact :** sitemap/robots, dashboard analytics, alertes de stock, retours clients et Paymee cassés ou en timeout en production.
- **Solution :** terminer la migration module par module vers `supabaseRest.ts` (patron déjà utilisé par `ProductService`/`OrderService`) : 1) `paymentController` (décision propriétaire : COD + Paymee), 2) `SeoService`/`SeoController`, 3) `InventoryService`, 4) `ReturnService`, 5) `AnalyticsController` (agrégations → requêtes SQL/vues). Supprimer ensuite `mongoose` et les modèles.
- **Effort/Gain :** L / Critique.

### A-03 🟠 Majeur — Le build backend échoue (`tsconfig.json`)
- **Où :** `backend/tsconfig.json:8` — `"ignoreDeprecations": "6.0"` rejeté par TypeScript 5.9 (`error TS5103`). Preuve : `npm --prefix backend run build` → exit 2. Avec substitution temporaire en audit, le code hors tests typecheck (seules 3 erreurs dans les tests, voir A-05).
- **Impact :** impossible de valider localement ; le déploiement Vercel passe probablement par transpilation sans contrôle de types → les erreurs restent invisibles.
- **Solution :** corriger en `"5.0"` (ou retirer l'option), ajouter le build au script racine et à la CI.
- **Effort/Gain :** S / Élevé.

### A-04 🟠 Majeur — Le build frontend ne vérifie pas les types ; lint rouge (147 erreurs)
- **Où :** `frontend/package.json` (`"build": "vite build"` sans `tsc -b`) ; ESLint mesuré : **163 problèmes (147 errors, 16 warnings)** — `any` massifs (`apiService.ts`, pages), variables inutilisées, dépendances de hooks manquantes (`Products.tsx:51,153`).
- **Impact :** régressions de types silencieuses ; dette qui ralentit toute évolution.
- **Solution :** `"build": "tsc -b && vite build"` ; corriger par vagues (d'abord les `any` des types API `frontend/src/types/index.ts`, puis le reste) ; bloquer la CI sur lint.
- **Effort/Gain :** M / Élevé.

### A-05 🟠 Majeur — Tests backend non exécutables et obsolètes
- **Où :** `backend/src/__tests__/setup.ts` (référence Mongo `MONGO_URI_TEST`, secret de test codé en dur `test-secret-key-12345`), import de `server.ts` dans les tests → `connectDB()` → `process.exit(1)` sans env Supabase (observé : la suite meurt immédiatement), `OrderService.test.ts:230,245,262` référence une méthode `applyCoupon` supprimée (3 erreurs TS), seuils de couverture 60 % inatteignables, fichiers `backend/test_*.txt` committés.
- **Solution :** extraire l'app Express de la connexion DB (le healthcheck ne doit pas `exit` en test), mocker `supabaseRest`, supprimer le setup Mongo, réaligner les tests sur les services actuels.
- **Effort/Gain :** M / Élevé.

### A-06 🟡 Mineur — Code mort et doublons nombreux
- **Où :** `frontend/src/pages/utilisateur/Hometest.tsx` (25 Ko), `frontend/src/components/headertest.tsx` (17 Ko), `backend/src/models/gg.ts`, `frontend/src/routes/adminRoutes.tsx` (jamais importé), `frontend/src/utils/MetaTags.ts` (~330 lignes, jamais importé), `frontend/src/utils/ServiceWorkerManager.ts` (jamais instancié), `backend/src/config/DatabaseIndexes.ts` (Mongoose, jamais appelé), `backend/migrateData.ts` **et** `migrateData.js` (doublon), deux `AdminLayout.tsx` (`components/` utilisé par le routeur, `components/admin/` utilisé par les pages admin legacy), pages `AdminDashboard`/`AdminInventory`/`AdminReturns` non routées (voir C-07), ~15 rapports contradictoires dans `.md/` + `AUDIT.md` + `DEBUGGING_REPORT.md` à la racine.
- **Impact :** confusion mainteneur, bundle et revues pollués, risque de modifier le mauvais fichier.
- **Solution :** suppression après vérification d'inutilisation (grep d'imports), archivage des anciens rapports dans `docs/archive/`.
- **Effort/Gain :** S-M / Moyen.

### A-07 🟠 Majeur — Dépendances mortes et vulnérables
- **Constat (mesuré) :** frontend prod : `axios` **direct, jamais importé** dans `frontend/src` (high), `bcryptjs`/`jsonwebtoken`/`@emailjs/browser` également inutilisés côté client ; `react-router-dom` high (correctif disponible). Backend prod : `mongoose` **critical** (devient inutile après A-02), `axios` high direct (utilisé pour Paymee), `nodemailer` high direct, `pg`, `@reduxjs/toolkit`, `react-redux`, `stream-to-array` **jamais importés** côté backend. Au total (dev inclus) : 31 vulns frontend, 41 backend — l'essentiel est transitif/outillage, mais la surface prod est réelle.
- **Solution :** retirer les dépendances mortes, `npm audit fix` ciblé, épingler des versions maintenues, audit en CI.
- **Effort/Gain :** S-M / Élevé.

### A-08 🟡 Mineur — Client Supabase « maison » fragile (`supabaseRest.ts`)
- **Où :** `backend/src/db/supabaseRest.ts` — fetch REST sans timeout ni retry ; les valeurs de filtres sont interpolées brutes (`eq.${value}`) : une valeur contenant virgule/parenthèse casse la requête PostgREST ; conversion snake↔camel maison (risque sur les acronymes) ; aucun type généré (`database.types.ts` absent) ; les dépendances `@supabase/supabase-js`/`@supabase/ssr` du `package.json` racine ne sont utilisées nulle part.
- **Solution :** à court terme : encoder les valeurs (`encodeURIComponent` sur les opérateurs), timeout via `AbortSignal` ; à moyen terme : passer au client officiel `@supabase/supabase-js` côté backend avec types générés par CLI.
- **Effort/Gain :** M / Moyen.

### A-09 🟡 Mineur — Échecs silencieux généralisés
- **Où :** emails : `emailService.ts` retourne `false` en silence si SMTP absent (le reset de mot de passe affiche un succès générique sans envoyer de mail) ; SMS : `smsService.ts` est un **mock** (« SMS would be sent », TODO Twilio) qui retourne pourtant `true` si la config est présente ; newsletter : **simulation** `setTimeout` (voir C-08) ; facture : écriture sur disque local (voir C-09).
- **Impact :** l'exploitant croit les notifications envoyées ; les clients ne reçoivent rien.
- **Solution :** journaliser en erreur visible + alerte admin quand un envoi transactionnel échoue ; ne marquer `sms_notifications_sent` que sur envoi réel.
- **Effort/Gain :** S-M / Élevé.

### A-10 🔵 Détail — Hygiène dépôt
- **Constat :** aucun secret trouvé dans les fichiers trackés (scan de motifs `sk_live`, JWT `eyJ…`, clés) — **bon point**. Mais : historique Git réduit à **1 commit squashed** (impossible d'auditer l'ancien code ; l'`AUDIT.md` du 24/11/2026 mentionnait un token Paymee en dur à l'époque → par précaution, **rotation des tokens Paymee/JWT recommandée** si l'un a été commité avant le squash) ; `.env.example` backend **incomplet** (absents : `SUPABASE_SECRET_KEY`/`SUPABASE_SERVICE_ROLE_KEY` réellement lues par le code, `TWILIO_*` ; présents : `STRIPE_*` obsolète) ; pas de CI (`.github/` absent) ; pas de README racine ; script racine `build:backend` = simple `npm install`.
- **Effort/Gain :** S / Moyen.

---

# B. Base de données et Supabase

### B-01 🔴 Critique — La base de production ne contient que de la démo
- **Preuve (SELECT le 06/12/2026) :** 6 produits, **tous `is_demo=true`**, `slug`/`sku` null ; **0 utilisateur** (donc **aucun compte admin** : le back-office est inaccessible) ; 0 commande ; 2 articles de blog, **0 publié** ; coupons démo désactivés ; 32 visites. Le schéma, lui, est conforme aux fichiers de migration (12 tables).
- **Impact :** la boutique ne peut ni vendre ni être administrée en l'état.
- **Solution :** catalogue réel fourni par le propriétaire (décision actée) ; création du premier admin = opération explicite à valider (script SQL transactionnel, mot de passe fort, hors Git). Ne jamais « réactiver » la démo en production sans relecture.
- **Effort/Gain :** M (dépend des données) / Critique.

### B-02 🟠 Majeur — Migrations non tracées par Supabase
- **Preuve :** `list_migrations` → liste vide, alors que `backend/supabase/migrations/202611280001…` et `…0002…` existent dans le dépôt. Le schéma a été appliqué via le SQL Editor, hors CLI.
- **Impact :** aucune garantie d'absence de dérive code↔base ; rollback impossible ; `list_branches` vide = pas d'environnement de test Supabase.
- **Solution :** `supabase link` + `migration repair`/baseline pour aligner l'historique distant sur les fichiers, puis tout changement futur via CLI. Tester les migrations sur un projet Supabase séparé (dev) — jamais en production directe. Documenter le plan de sauvegarde (vérifier PITR/sauvegardes selon le plan dans le dashboard).
- **Effort/Gain :** S-M / Élevé.

### B-03 🟡 Mineur — RLS activé mais **0 politique**
- **Preuve :** `rowsecurity=true` sur les 12 tables, `pg_policies` vide. Le backend (service_role, qui contourne la RLS) fonctionne ; tout accès `anon`/`authenticated` est refusé par défaut.
- **Impact :** sûr aujourd'hui, mais fragile : un futur accès direct (client Supabase, Edge Function) échouera silencieusement, et les Advisors remonteront des alertes. La stratégie doit être écrite.
- **Solution :** soit documenter « backend-only, aucun accès direct » (acceptable), soit ajouter des politiques minimales (ex. lecture des produits publiés pour `anon`) si un accès direct est prévu. Ne jamais ouvrir `app_users`/`orders`.
- **Effort/Gain :** S / Moyen.

### B-04 🟡 Mineur — Supabase Auth dormant et incohérent
- **Preuve (`get_auth_config`) :** `site_url=http://localhost:3000`, inscriptions activées, mot de passe min. 6 caractères, captcha désactivé, HIBP désactivé. L'application n'utilise **pas** Supabase Auth (auth maison sur `app_users`).
- **Impact :** confusion future ; si quelqu'un active Supabase Auth tel quel, les redirections partent vers localhost et la politique de mot de passe est faible.
- **Solution :** trancher la stratégie (recommandation court terme : conserver l'auth maison, **désactiver les inscriptions Supabase Auth** et aligner `site_url` sur le domaine final) ; documenter la décision.
- **Effort/Gain :** S / Moyen.

### B-05 🔴 Critique — Annulation/suppression de commande : le stock n'est jamais restauré
- **Où :** `backend/src/services/OrderService.ts` (`updateOrderStatus`, transitions `pending→cancelled`, `confirmed→cancelled` sans restock), `OrderController.ts` (`deleteOrder` : suppression dure sans restock).
- **Impact :** chaque annulation détruit définitivement du stock vendable (perte sèche, faux « rupture »).
- **Solution :** dans la même transaction que le changement de statut vers `cancelled` : ré-incrémenter produits/variantes ; interdire la suppression dure d'une commande (soft-delete/archivage). À implémenter en RPC/fonction SQL pour rester atomique.
- **Effort/Gain :** M / Élevé.

### B-06 🟠 Majeur — Double source de vérité pour le stock (produit vs variantes)
- **Où :** schéma `products.count_in_stock` + `products.variations[].countInStock` ; fonction `create_order` : décrémente **l'un ou l'autre**, jamais les deux. Le seed met les deux à la même valeur → divergence dès la première commande avec variante. Preuve DB : les 6 produits démo ont `product_stock == variations_stock_total` aujourd'hui, donc l'écart se créera à l'usage.
- **Solution (migration, sans perte) :** table `product_variants` normalisée (id, product_id FK, sku, prix, stock) alimentée par backfill depuis le JSONB, `create_order` réécrite dessus, `count_in_stock` devient une vue/somme. À défaut, variante « minimale » : recalculer systématiquement le stock produit = somme des variantes dans la RPC.
- **Effort/Gain :** L / Élevé.

### B-07 🟠 Majeur — Modèle commande incomplet pour la comptabilité
- **Constat :** `orders` n'a ni devise, ni montant TVA, ni frais de livraison, ni ventilation (`subtotal`, `shipping_cost`, `tax_amount`) : `create_order` insère `total = sous-total − remise`, **sans aucun frais de port**. Les lignes de commande sont un JSONB (`items`) sans clé étrangère vers `products` (snapshot prix/nom présent — bon point — mais reporting SQL pénible, d'où les agrégations Mongoose de l'ancien analytics).
- **Impact :** impossible de produire une facture/comptabilité correcte ; frais de livraison jamais encaissés (voir C-02).
- **Solution :** migration additive : colonnes `currency`, `subtotal`, `shipping_cost`, `tax_amount`, `discount_amount` ; conserver le snapshot JSONB ; brancher `store_settings` (voir C-02).
- **Effort/Gain :** M / Élevé.

### B-08 🟡 Mineur — Index de clés étrangères manquants
- **Preuve :** FK sans index : `products.user_id`, `contact_messages.user_id`, `returns.order_id`, `returns.approved_by`, `inventory_alerts.product_id`, `visits.user_id`. (Les index présents sont bons : GIN recherche, uniques slug/SKU/email, composés commandes/retours.)
- **Solution :** migration `CREATE INDEX` sur ces 6 colonnes.
- **Effort/Gain :** S / Moyen.

### B-09 🟠 Majeur — Requêtes inefficaces : `limit 1000` + filtrage en mémoire, `select *`, N+1
- **Où :** `ProductService.getProducts` (récupère 1000 produits, filtre/recherche/trie en JS, pagine ensuite — **au-delà de 1000 produits, le catalogue est tronqué silencieusement**) ; `OrderService.getUserOrders/getAllOrders` (même patron) ; `CartController.hydrateCart` (1 requête par article) ; `OrderService.populateUsers` (1 requête par commande) ; `getAdminStats` (1000 commandes agrégées en JS) ; `selectRows` par défaut `select=*` (gros JSONB inclus partout). L'index GIN `products_search_idx` n'est **jamais utilisé** par le code.
- **Solution :** pagination réelle PostgREST (`limit`/`offset` + `count`), recherche via l'index GIN ou `ilike`, projections explicites, jointures via vues/`embed` PostgREST pour panier/commandes.
- **Effort/Gain :** M / Élevé.

### B-10 🟡 Mineur — Avis stockés en JSONB dans `products`
- **Où :** `ProductService.addProductReview` : lit `reviews[]`, ajoute `{name: ''}` (**nom vide**), recalcule la moyenne, réécrit le tableau — course critique (read-modify-write) et aucun contrôle d'achat vérifié ni d'unicité par client.
- **Solution :** table `product_reviews` (FK produit/utilisateur, contrainte unique par couple, `verified_purchase`), note moyenne en colonne maintenue par trigger ou vue.
- **Effort/Gain :** M / Moyen.

### B-11 🟡 Mineur — Suppressions dures, pas de soft-delete
- **Où :** `deleteProduct`, `deleteUser`, `deleteOrder`, `deleteBlog` → `deleteRows` définitif. Les FK protègent partiellement (`orders.user_id RESTRICT`), mais une commande supprimée perd son historique et son stock n'est pas restauré (B-05).
- **Solution :** colonnes `deleted_at` + filtres par défaut sur les listes publiques ; suppression dure réservée au RGPD.
- **Effort/Gain :** M / Moyen.

### B-12 🟡 Mineur — Emails : unicité sensible à la casse, normalisation incohérente
- **Où :** contrainte `unique(email)` sur texte brut ; `UserValidation.ts` ne met **pas** en minuscules à l'inscription/connexion, alors que `requestPasswordReset` force `.toLowerCase()`. Conséquence : un compte inscrit en `Alice@X.fr` ne peut pas se connecter en `alice@x.fr`, et sa réinitialisation ne le retrouve pas ; des doublons `Alice@`/`alice@` sont possibles.
- **Solution :** normaliser en minuscules partout (validation) + index unique sur `lower(email)` (migration), contrainte de format côté DB en défense en profondeur.
- **Effort/Gain :** S / Moyen.

### B-13 🟠 Majeur — Stockage : 0 bucket, images sur Cloudinary en upload non signé
- **Preuve :** `storage.buckets` vide ; le widget admin utilise un **preset non signé** codé en dur (`cloudName: 'dxk2lvcjy'`, `uploadPreset: 'Root_products'` dans `AdminBlog.tsx:100-101`, `AdminSettings.tsx:92`) : toute personne pouvant lire le JS peut téléverser sur votre compte Cloudinary (coûts, contenu abusif, réputation du domaine).
- **Solution :** upload signé via le backend (signature serveur) ou migration vers un bucket Supabase Storage privé/public selon le cas, avec validation de type/taille. Révoquer/restreindre le preset actuel.
- **Effort/Gain :** M / Élevé.

### B-14 🔵 Détail — Divers base
- `set_updated_at` exécutable par `anon`/`authenticated` (ACL par défaut) : révoquer `EXECUTE` public (les triggers n'en ont pas besoin). `visits` sans rétention ni index `user_id` : croissance infinie. `navigation_history` (PII) dans `app_users`. Aucune Edge Function (les factures/emails tournent dans l'API Express serverless, voir C-09).
- **Effort/Gain :** S / Faible.

---

# C. E-commerce, UX/UI et conversion

### C-01 🔴 Critique — Pas d'achat invité, pas de panier invité
- **Où :** `carts.user_id` NOT NULL + unique ; toutes les routes panier sous `protect` (`CartRoutes.ts`) ; `ProductDetail.tsx` affiche « Veuillez vous connecter pour gérer votre panier » ; `/paiement` sous `ProtectedRoute`.
- **Impact :** friction maximale au moment d'acheter — en Tunisie, le COD + commande invité est l'attendu standard. C'est le premier levier de conversion perdu.
- **Solution :** panier invité (token localStorage → ligne `carts` avec `guest_token` ou panier 100 % local synchronisé à la connexion) + checkout invité (la RPC `create_order` exige un `app_users` : créer le compte à la commande ou autoriser une commande avec email/téléphone et rattachement ultérieur). Décision schéma à valider en Phase 2.
- **Effort/Gain :** L / Critique.

### C-02 🔴 Critique — Livraison affichée « Gratuite » et jamais facturée
- **Preuve :** `Paiement.tsx` affiche « Gratuite » en dur (≈l.545) ; `total` front = sous-total − remise (l.47-54) ; la RPC ne facture aucun port ; pourtant `store_settings` (vérifié en base) prévoit **5 DT, gratuit dès 25 DT**, modifiable dans l'admin — sans aucun effet.
- **Impact :** perte de marge systématique et incohérence si l'admin change les réglages.
- **Solution :** brancher les réglages : calcul serveur dans `create_order` (seuil offert, coût standard/express), affichage front identique, jauge « plus que X DT pour la livraison offerte ».
- **Effort/Gain :** M / Critique.

### C-03 🟠 Majeur — Total affiché faux quand une variante a un prix différent
- **Où :** `Panier.tsx` et `Paiement.tsx` calculent avec `product.price` (prix de base), alors que la RPC facture `variation.price` le cas échéant. L'écart n'apparaît qu'après création de commande → perte de confiance/litiges COD.
- **Solution :** prix effectif de la ligne (variante sinon produit) partout, résumé serveur renvoyé par l'API de validation avant paiement.
- **Effort/Gain :** S / Élevé.

### C-04 🟠 Majeur — Recherche produit cassée
- **Où :** `Header.tsx:93-102` navigue vers `/products?search=…` si aucun produit ne correspond exactement, mais `Products.tsx:16` ne lit que `category` : le paramètre `search` est **ignoré** et la page boutique n'a pas de champ de recherche visible. La recherche/filtres/tri se font en mémoire sur les 1000 premiers produits (B-09).
- **Solution :** brancher `?search=` (état initial + champ visible), recherche serveur (index GIN), debounce.
- **Effort/Gain :** S-M / Élevé.

### C-05 🔴 Critique — Paymee annoncé par la configuration, inexistant en pratique
- **Où :** aucun appel front vers `/api/payments/*` (le checkout est COD-only, `Paiement.tsx:357-386`) ; le backend paiement est sur Mongoose (A-02) ; `store_settings.accept_credit_cards=true` contredit la réalité.
- **Solution (décision propriétaire : COD + Paymee) :** réécrire `paymentController` sur Supabase (mêmes contrôles : checksum webhook en comparaison constante — déjà bien fait —, contrôle du montant, idempotence), brancher le choix COD/Paymee au checkout, tester en sandbox Paymee.
- **Effort/Gain :** L / Critique.

### C-06 🟡 Mineur — Avis clients non fiables
- **Constat :** tout client connecté peut noter n'importe quel produit, autant de fois qu'il veut, sans achat vérifié ; le nom stocké est vide (B-10) donc l'affichage montre des avis anonymes sans auteur.
- **Solution :** avis liés à une commande livrée (`verified_purchase`), 1 avis par client/produit, modération admin.
- **Effort/Gain :** inclus en B-10 / Moyen.

### C-07 🟠 Majeur — Pages admin « Inventaire » et « Retours » inaccessibles
- **Où :** `AdminInventory.tsx` et `AdminReturns.tsx` existent mais ne sont **pas déclarées** dans `AppRouter.tsx` (seuls dashboard, produits, commandes, clients, blog, analytics, coupons, CRM, réglages le sont) ; `adminRoutes.tsx` qui les liste n'est jamais utilisé. Leurs APIs sont en outre sur Mongoose (A-02).
- **Impact :** l'exploitant ne peut ni voir les alertes de stock ni traiter les retours depuis l'UI.
- **Solution :** router ces pages (lazy) après migration de leurs APIs.
- **Effort/Gain :** S (routage) + M (APIs) / Élevé.

### C-08 🟠 Majeur — Newsletter factice
- **Où :** `Newsletter.tsx:16-20` — « Simulation d'inscription » : succès affiché après 1,5 s, **aucun envoi, aucune persistance**. Le visiteur croit être inscrit.
- **Solution :** endpoint + table `newsletter_subscribers` (consentement horodaté, désinscription) ou retrait du formulaire. Même traitement pour tout module « démo » visible.
- **Effort/Gain :** S / Élevé (confiance).

### C-09 🟠 Majeur — Factures/emails/SMS incompatibles avec le serverless
- **Où :** `invoiceService.ts:38` écrit les PDF dans `process.cwd()/invoices` (disque éphémère/lecture seule sur Vercel) puis `getOrderInvoice` les relit depuis le même disque ; génération « async » fire-and-forget après la réponse ; SMS = mock (A-09).
- **Impact :** factures perdues/404, notifications non délivrées.
- **Solution :** générer le PDF à la demande (stream direct sans disque) ou le stocker en Storage ; envois via file d'attente/Edge Function avec accusé de réception.
- **Effort/Gain :** M / Élevé.

### C-10 🟡 Mineur — Leviers de conversion absents
- **Constat :** pas de produits associés/recommandations sur la fiche produit, pas de barre de progression « livraison offerte dès 25 DT », pas de favoris, pas de relance de panier abandonné, page de confirmation qui ne relit pas la commande (`OrderSuccess.tsx` lit `location.state.orderId` : un rafraîchissement perd tout), pas de preuve sociale structurée (voir G-01).
- **Solution :** vague 3 du plan (fonctionnalités différenciantes, voir § Plan, vague 3).
- **Effort/Gain :** M-L / Moyen-Élevé.

### C-11 🔵 Détail — `alert()` natif et messages d'erreur hétérogènes
- **Où :** `ProductDetail.tsx` (`alert('Veuillez vous connecter…')`), `window.confirm` dans l'admin, messages API parfois en anglais.
- **Effort/Gain :** S / Faible.

---

# D. Mobile et performance

### D-01 🟠 Majeur — Bundle public lourd et mal découpé
- **Mesure (build du 06/12) :** chunk principal `index` = **504 Ko minifiés (130 Ko gzip)**, CSS global **121 Ko (23 Ko gzip)** dont le CSS Leaflet importé pour toutes les pages (`index.css:5`) alors que la carte ne sert que sur `/carte`. Seules les pages admin sont en `lazy()` ; tout le site public est chargé d'emblée. Vite avertit (« chunks larger than 500 kB »).
- **Solution :** `lazy()` sur les pages publiques secondaires (blog, carte, compte…), import du CSS Leaflet dans `MapView` uniquement, revue des chunks `vendor`/`ui` (framer-motion n'est utilisé que dans l'admin mais se retrouve dans le chunk `ui` partagé).
- **Effort/Gain :** M / Élevé.

### D-02 🟠 Majeur — La police de marque ne se charge jamais
- **Où :** `frontend/public/fonts.css` déclare `@font-face 'The Seasons'` vers `/fonts/TheSeasons-Regular.woff2` — **le fichier n'existe pas** dans `public/` et `index.html` ne lie même pas `fonts.css`. Toutes les classes `font-seasons` retombent donc sur `serif` système : le rendu premium varie selon les appareils et le CLS est garanti.
- **Solution :** fournir le fichier (licence vérifiée) dans `public/fonts/`, lier `fonts.css` (ou `@font-face` dans `index.css`), `font-display: swap`, preload du woff2.
- **Effort/Gain :** S / Élevé (image premium).

### D-03 🟡 Mineur — Images : le bon (hero) et le moins bon (catégories)
- **Constat :** hero bien traité (WebP responsive 480→1920, `preload` + `fetchpriority=high` dans `index.html`, 58 Ko en 1920) — à conserver comme patron. En revanche, les images de catégories de la home sont des PNG Cloudinary codés en dur (`Home.tsx:21,27,33`) sans `srcset` ni `loading="lazy"` ; 26 Mo d'originaux JPEG (dont un de 17 Mo) dorment dans `frontend/src/assets/originals/` (ils n'entrent pas dans le bundle s'ils ne sont pas importés, mais ils alourdissent le dépôt/les clones).
- **Solution :** convertir les catégories en WebP responsive + lazy ; sortir les originaux du dépôt (stockage externe ou `.gitignore` + LFS si besoin).
- **Effort/Gain :** S / Moyen.

### D-04 🟡 Mineur — Cache incohérent et dangereux pour le stock
- **Où :** `CacheHeadersMiddleware` met les réponses `/api/products` en `public, s-maxage=86400` (CDN 24 h) : prix/stock périmés servis par le cache partagé ; `ETag` régénéré à chaque requête (`Date.now()`) qui annule toute validation ; `compressionHeaders` pose `Content-Encoding: gzip` **sans compresser** (mort aujourd'hui, dangereux si activé).
- **Solution :** `private/no-store` ou TTL court (60 s) pour les produits, ETag réel (hash de contenu) ou suppression, retirer `compressionHeaders`.
- **Effort/Gain :** S / Moyen.

### D-05 🟠 Majeur — Traduction automatique du DOM : coût, qualité, SEO
- **Où :** `frontend/src/hocs/withAutoTranslation.tsx` parcourt tous les nœuds texte et appelle l'API gratuite **MyMemory** (`api.mymemory.translated.net`, l.144) texte par texte à chaque changement de langue/route.
- **Impact :** latence et requêtes externes par page (INP), traductions approximatives des termes terroir, contenu envoyé à un tiers, texte invisible pour Google (le DOM est réécrit côté client), risque de casse du DOM React.
- **Solution :** i18n réelle (fichiers de locales FR/AR/EN, clés dans les composants) ou retrait du sélecteur de langue. Le marché tunisien justifierait FR + AR soigné plutôt qu'une traduction automatique.
- **Effort/Gain :** M-L / Élevé.

### D-06 🟡 Mineur — Service worker mort et cassé
- **Où :** `public/service-worker.js` met en cache `/manifest.json`, `/404.html`, `/styles/main.css`, `/logo.png`, `/favicon.ico` — **inexistants** (`cache.addAll` échouera) ; `ServiceWorkerManager.ts` n'est jamais instancié ; s'il était enregistré, il mettrait en cache les réponses GET `/api/*` (y compris privées) sur l'appareil.
- **Solution :** soit le supprimer, soit le réécrire proprement (cache des seuls assets statiques fingerprinted, jamais l'API privée).
- **Effort/Gain :** S / Moyen.

### D-07 🔵 Détail — Ce qui n'a pas pu être mesuré
- Core Web Vitals (LCP/INP/CLS) et Lighthouse **non mesurés** dans cet audit (voir limites) : les scores et budgets devront être fixés en Phase 4 sur le site réel, mobile inclus. Le responsive visuel est globalement soigné (grilles adaptatives, drawer filtres mobile), ce qui est un bon point de départ.
- **Effort/Gain :** — / À mesurer.

---

# E. SEO

### E-01 🔴 Critique — SPA sans rendu serveur : le contenu produit/blog est invisible au premier passage
- **Constat :** React/Vite côté client uniquement (aucun SSR/prerender) ; les fiches produits et articles dépendent d'appels `/api/*` rendus après chargement JS. Google peut indexer après rendu, mais la découverte, les partages sociaux et la vitesse d'indexation en souffrent fortement.
- **Solution :** à court terme, prerender des pages clés (produits/blog) au build ; à moyen terme, migration vers un rendu hybride (SSG/SSR) — décision d'architecture Phase 3.
- **Effort/Gain :** L / Critique.

### E-02 🔴 Critique — Deep links probablement en 404 (à confirmer en urgence)
- **Preuve :** les URLs profondes consultées le 06/12 (`/products`, `/about`) n'ont pas répondu, alors que `/` fonctionne ; `vercel.json` réécrit `/(.*)` vers `frontend/$1` (schéma legacy `builds`), sans fallback SPA explicite vers `index.html`.
- **Impact si confirmé :** pages produits/blog inaccessibles en accès direct, en rafraîchissement et pour les robots ; seuls les liens internes après chargement initial fonctionnent.
- **Solution :** vérifier dans les logs Vercel/le dashboard ; configurer un fallback SPA moderne (`rewrites` vers `/index.html` après les routes API/assets) et tester les deep links en preview.
- **Effort/Gain :** S / Critique.

### E-03 🔴 Critique — Sitemap/robots générés par du code mort, domaine incohérent
- **Où :** `SeoService.generateSitemap` utilise `ProductModel.find()`/`BlogModel.find()` Mongoose (A-02) **sans filtre `isPublished`** (les brouillons partiraient dans le sitemap) ; `SeoController` retombe sur `https://rootproducts.tn` alors que le site réel est `rootproducts.vercel.app`.
- **Solution :** générer le sitemap depuis Supabase (produits non démo + articles publiés), domaine unique décidé par le propriétaire, cache court, ping Search Console.
- **Effort/Gain :** inclus A-02 / Critique.

### E-04 🟠 Majeur — Trois systèmes de métadonnées concurrents, canonicals/titres dupliqués
- **Où :** `RouteMetadata.tsx` (global, titre générique « Produit | ROOT history »), Helmet par page (`Home`, `Products`, `ProductDetail`, `Blog`, `BlogDetail` posent chacun leur `<title>`/canonical/OG), `App.tsx` (titre par défaut), et `utils/MetaTags.ts` mort. Deux canonicals peuvent coexister sur une même page (celui du routeur + celui de la page), et le titre « Produit » peut écraser le vrai titre selon l'ordre de montage.
- **Solution :** une seule source de vérité (Helmet par page, avec `data-rh-key` pour dédupliquer), RouteMetadata limité au `robots` privé/noindex.
- **Effort/Gain :** S-M / Élevé.

### E-05 🟡 Mineur — URLs produits par UUID malgré les slugs
- **Où :** routes `/product/:id` et `/blog/:id` ; colonnes `slug`/`sku` existent (index uniques partiels) mais sont **null en base** et jamais utilisées pour les URLs publiques.
- **Solution :** `/product/<slug>` (redirection 301 depuis l'UUID), génération du slug à la création (déjà amorcée dans `ProductService.createProduct`), backfill.
- **Effort/Gain :** M / Moyen.

### E-06 🟡 Mineur — Données structurées incomplètes
- **Constat :** le JSON-LD `Product` de `ProductDetail.tsx` est présent (bon point) mais sans `aggregateRating` (alors que les avis existent), sans `shippingDetails`/`hasMerchantReturnPolicy` ; l'`Organization` n'est que sur la home ; pas de `BreadcrumbList` sur les fiches (le composant `Breadcrumbs` n'émet pas de schema.org visible) ; pas d'`og:image` par défaut ni de Twitter Cards côté frontend.
- **Solution :** enrichir les JSON-LD une fois les avis vérifiés (B-10) et la politique de retour réelle (F-04) disponibles.
- **Effort/Gain :** S-M / Moyen.

### E-07 🔵 Détail — Divers SEO
- `index.html` : titre/description génériques corrects mais aucun `og:` par défaut (dépend de React) ; pas de `hreflang` malgré le sélecteur de langue ; le sitemap backend inclut des pages légales vouées à être masquées (décision propriétaire) → les retirer du sitemap le moment venu.
- **Effort/Gain :** S / Faible.

---

# F. Accessibilité, légal, sécurité web

### F-01 🔴 Critique — IDOR : n'importe quel client peut lire le profil d'autrui
- **Où :** `GET /api/users/:id` sous simple `protect` (`UserRoutes.ts`), `getUserById` retourne email, téléphone et **adresse complète** sans contrôle de propriétaire ni rôle admin. (Le contrôle existe pour les commandes dans `getOrderById` — le patron est donc connu, il manque juste ici.)
- **Impact :** fuite de données personnelles par simple énumération d'UUID.
- **Solution :** autoriser uniquement le propriétaire ou un admin ; limiter les champs pour un non-admin.
- **Effort/Gain :** S / Critique.

### F-02 🔴 Critique — Routes marketing ouvertes à tout client connecté
- **Où :** `MarketingRoutes.ts` : `GET`/`POST /api/marketing` sous `protect` **sans `admin`**. Tout client peut lire les dépenses/revenus marketing et **écrire de fausses métriques** (`upsertRow` sans validation).
- **Solution :** `protect, admin` sur les deux routes + validation Zod des entrées.
- **Effort/Gain :** S / Critique.

### F-03 🟠 Majeur — Brouillons de blog lisibles publiquement par ID
- **Où :** `BlogController.getBlogById` ne vérifie pas `isPublished` (la liste, elle, filtre correctement). Les 2 brouillons démo actuels sont accessibles à qui connaît leur ID.
- **Solution :** retourner 404 pour un non-publié sauf admin connecté.
- **Effort/Gain :** S / Élevé.

### F-04 🔴 Critique — Pages légales publiées avec des « [À COMPLÉTER] »
- **Où :** `frontend/src/config/company.ts` (raison sociale, RC, TVA, adresse, contacts…), répercutés dans `Legal.tsx`, `Terms.tsx`, `Privacy.tsx`, `DeliveryReturns.tsx`, `FAQ.tsx`, `Footer.tsx`, `Contact.tsx` (« Disponibilités : [À COMPLÉTER] »).
- **Impact :** non-conformité (mentions obligatoires, droit de la consommation tunisien, INPDP pour les données personnelles) et image non professionnelle. **Décision propriétaire : masquer ces pages** tant que les informations manquent — à exécuter en Phase 2 (retrait des routes + liens footer + sitemap), sans oublier qu'avant la première vente réelle, les mentions légales devront être publiées et les CGV validées.
- **Effort/Gain :** S (masquage) / Critique.

### F-05 🟡 Mineur — CSRF : angle mort sur les POST publics, coût par mutation
- **Où :** `CsrfMiddleware.ts` : la vérification est sautée quand il n'y a pas de cookie JWT (POST publics login/register/contact/track-visit non protégés — le contact est couvert par honeypot + rate-limit, le login reste exposé au *login CSRF*, risque faible) ; le frontend refait un `GET /csrf-token` **avant chaque mutation** (latence) ; comparaison « constante » maison.
- **Solution :** conserver le double-submit mais cacher le token en mémoire (renouvellement seulement si 403), utiliser `crypto.timingSafeEqual` natif.
- **Effort/Gain :** S / Moyen.

### F-06 🟡 Mineur — Rate limiting inopérant en serverless
- **Où :** `express-rate-limit` en mémoire d'instance (réinitialisé à chaque cold start Vercel, non partagé entre instances) ; le store custom de `RateLimitMiddleware.ts` n'est jamais branché (code mort). Les limites par route (login 5/15 min, register 3/h…) sont bien pensées mais contournables.
- **Solution :** store externe (Upstash Redis ou équivalent) ou limites au niveau WAF Vercel ; à défaut, documenter la limite et durcir les routes sensibles (coupon `validate` public sans limiteur dédié → énumération de codes possible, messages d'erreur distincts qui aident l'énumération).
- **Effort/Gain :** M / Moyen.

### F-07 🟡 Mineur — Session JWT longue sans révocation
- **Constat :** cookie 30 jours, `httpOnly` + `SameSite=Strict` + `Secure` en prod (bon), `isActive` revérifié en base à chaque requête (bon), mais pas de rotation/révocation de token : un token volé reste valide 30 jours même après changement de mot de passe (le reset ne révoque pas les sessions existantes).
- **Solution :** `token_version` en base invalidé lors des changements sensibles, durée réduite (7 jours) + refresh si besoin.
- **Effort/Gain :** S-M / Moyen.

### F-08 🟠 Majeur — Accessibilité (WCAG 2.2 AA) non tenue
- **Mesures statiques :** 54 `<input>` pour 12 `htmlFor` seulement ; 6 occurrences `aria-label` dans tout le frontend ; `outline-none` répandu sans `focus-visible` global (navigation clavier invisible sur la plupart des contrôles) ; micro-textes 8-10 px très fréquents (badge hero en 8 px) ; images produit majoritairement avec `alt` (bon point) mais manquants dans l'admin blog et les popups carte ; `MapView.tsx` construit du HTML par chaîne avec nom/image produit non échappés + `onerror` vers un placeholder externe (risque XSS stocké via un nom de produit, et dépendance tierce) ; contrastes des petits textes (vert `#357A32` sur blanc/crème) à mesurer — non affirmés ici.
- **Solution :** passe a11y dédiée : `focus-visible` global, labels associés, `aria-label` sur boutons icônes, taille minimale 12 px pour le texte informatif, échappement dans `MapView`, audit clavier/lecteur d'écran + contrastes mesurés en Phase 4.
- **Effort/Gain :** M / Élevé.

### F-09 🟡 Mineur — En-têtes de sécurité du site statique absents
- **Constat :** Helmet protège l'API, mais le frontend servi par Vercel n'a **aucun header** dans `vercel.json` (pas de CSP/HSTS côté pages) ; la CSP backend autorise encore `api.stripe.com` (obsolète) et ignore les tiers réellement utilisés (GA, MyMemory, Cloudinary) ; `X-XSS-Protection` déprécié encore émis.
- **Solution :** headers Vercel (CSP adaptée au front, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`), CSP API nettoyée.
- **Effort/Gain :** S / Moyen.

### F-10 🔵 Détail — Vie privée / tracking
- **Bon point :** GA et le tracking interne sont conditionnés au consentement opt-in (`trackingConsent.ts`, bandeau). **Points d'attention :** `visitorId` en `localStorage` persistant et table `visits` alimentée par un endpoint public sans limiteur dédié (empoisonnement d'analytics possible) ; `navigation_history` conservé en base pour les clients connectés (CRM) sans durée de conservation affichée dans la politique (à compléter, F-04).
- **Effort/Gain :** S / Faible.

---

# G. Confiance et marketing

### G-01 🟠 Majeur — Preuve sociale fabriquée
- **Où :** `Home.tsx` — les trois témoignages clients (Fatima Z., Youssef B., Leila H.) sont **codés en dur**, datés « il y a 2 jours », sans lien avec de vraies commandes. Les avis produits réels, eux, s'affichent sans nom (B-10).
- **Impact :** risque légal (publicité trompeuse) et de confiance si un visiteur vérifie.
- **Solution :** retirer les témoignages fictifs ; afficher de vrais avis vérifiés (B-10) et de vraies preuves (producteurs nommés avec accord, photos réelles).
- **Effort/Gain :** S / Élevé.

### G-02 🟡 Mineur — Signaux de confiance manquants
- **Constat :** footer avec coordonnées « [À COMPLÉTER] » et réseaux sociaux à `null` ; aucun badge paiement sécurisé (normal tant que Paymee est en panne, C-05) ; pas de page « nos producteurs » nommément documentée (la carte existe mais sans fiches producteurs vérifiées) ; promesses « 100 % naturels » sans certification/preuve affichée.
- **Solution :** une fois les vraies données fournies : coordonnées réelles, producteurs identifiés, labels/certifications seulement si détenus.
- **Effort/Gain :** M / Moyen.

### G-03 🟡 Mineur — Mesure d'audience sans événements de conversion
- **Où :** `useGoogleAnalytics.ts` ne fait qu'un `config` GA4 (pages vues automatiques) ; aucun événement `add_to_cart`, `begin_checkout`, `purchase` dans le code. Le tracking interne (`visits`) existe mais son dashboard analytics est cassé (A-02).
- **Solution :** plan de tracking e-commerce GA4 (événements standard, consentement conservé), rapprochement avec les commandes serveur.
- **Effort/Gain :** M / Moyen.

### G-04 🔵 Détail — Fidélisation absente
- **Constat :** pas de programme de fidélité, pas de relance panier abandonné, pas de compte client exploité (historique simple), newsletter cassée (C-08). À traiter en vague 3 après les fondations.
- **Effort/Gain :** L / Moyen.

---

# H. Contenu

### H-01 🟠 Majeur — Placeholders publics visibles
- **Preuve :** 36 occurrences de « [À COMPLÉTER] » dans `frontend/src` : FAQ (« Zones actuellement desservies : [À COMPLÉTER] »), Contact, Legal, DeliveryReturns, footer. En ligne, un visiteur peut les voir dès aujourd'hui.
- **Solution :** décision propriétaire = masquer les pages légales (F-04) ; la FAQ et la page Contact doivent aussi être nettoyées ou masquées en attendant les vraies informations (zones, frais, délais).
- **Effort/Gain :** S / Élevé.

### H-02 🟡 Mineur — Mélange FR/EN dans l'admin
- **Exemples :** « Promo Codes » / « NOUVEAU CODE » (`AdminCoupons.tsx:72,81`), « Total Orders », « Top Products » (`AdminAnalytics.tsx:165,192`), placeholders « Search… », « Search products… ». Le site public est, lui, en français cohérent.
- **Solution :** passe de traduction de l'admin (ou assumer un admin EN, mais pas les deux).
- **Effort/Gain :** S / Faible.

### H-03 🔵 Détail — Restes de gabarit et incohérences
- **Exemples :** `'TechHub'` dans la liste d'exclusion du HOC de traduction (vestige d'un autre projet) ; placeholder coupon « ROOTPRONTO20 » ; variables `STRIPE_*` dans `.env.example` alors que Stripe est abandonné ; commentaires backend en `/api/v1/…` alors que les routes sont sous `/api/…` ; service worker référençant d'anciens chemins.
- **Effort/Gain :** S / Faible.

### H-04 🟡 Mineur — Ton et promesses
- **Constat :** le positionnement « terroir premium, producteurs locaux » est clair et cohérent sur la home ; en revanche les promesses santé/qualité (« 100 % naturels », témoignages) ne sont étayées par aucune preuve visible, et les fiches produits démo disent honnêtement « à vérifier » — ce qui est sain, mais confirme que le catalogue réel (décision propriétaire) est le prérequis n°1 du contenu.
- **Effort/Gain :** M (avec les vraies données) / Moyen.

---

# Scores (Phase 1, avant corrections)

| Catégorie | Score /100 | Justification courte |
|---|---:|---|
| A. Code et architecture | **38** | Build backend cassé, lint 147 erreurs, tests non exécutables, migration Mongoose inachevée, code mort — mais structure claire (routes/services) et API Supabase saine sur le périmètre migré |
| B. Base de données / Supabase | **55** | Schéma propre, RPC atomique, index pertinents, RLS activée ; mais migrations non tracées, 0 politique RLS, pas de TVA/livraison, double stock, base en démo uniquement |
| C. E-commerce / UX / conversion | **35** | Parcours complet en apparence, mais pas d'invité, livraison jamais facturée, recherche cassée, Paymee mort, newsletter factice |
| D. Mobile / performance | **52** | Responsive soigné, hero WebP exemplaire ; mais bundle 504 Ko, CSS Leaflet global, police de marque jamais chargée (non mesuré en CWV) |
| E. SEO | **30** | SPA sans SSR, deep links suspects, sitemap sur code mort, domaine incohérent, métadonnées tripliquées ; JSON-LD produit présent |
| F. Accessibilité / légal / sécurité | **35** | Sécurité API plutôt bonne (Helmet, CSRF, rate-limit, bcrypt, cookies) ; mais IDOR, routes marketing ouvertes, légal placeholder, a11y faible |
| G. Confiance / marketing | **30** | Consentement GA propre ; mais témoignages fabriqués, newsletter factice, aucun événement de conversion |
| H. Contenu | **40** | Positionnement clair en FR ; placeholders publics et admin FR/EN |
| **Global (moyenne)** | **39 / 100** | (L'audit du 24/11/2026 donnait 44/100 avant la migration Supabase ; la dette s'est déplacée de « sécurité du paiement » vers « migration inachevée + boutique non lançable ».) |

---

# Top 10 des gains rapides (vague 1)

1. **Réparer le démarrage API** (A-01) : Paymee non bloquant + retirer `process.exit` ; vérifier les env Vercel. **S / critique.**
2. **Valider et corriger les deep links Vercel** (E-02) : fallback SPA + test `/products`, `/product/<id>`, `/blog/<id>` en navigation directe.
3. **Fermer l'IDOR profil** (F-01) et **passer le marketing en admin-only** (F-02), **protéger les brouillons blog** (F-03). **S / critique.**
4. **Masquer les pages légales et placeholders publics** (F-04/H-01) : routes, footer, FAQ/Contact, sitemap.
5. **Corriger `tsconfig.json`** (A-03) et brancher `tsc` dans le build frontend (A-04). **S / élevé.**
6. **Brancher la livraison réelle** (C-02) : seuil 25 DT / 5 DT de `store_settings` dans la RPC + affichage front (jauge de seuil).
7. **Prix de variante dans les totaux** Panier/Paiement (C-03). **S / élevé.**
8. **Brancher `?search=`** dans la boutique (C-04) + champ de recherche visible.
9. **Newsletter réelle ou retrait** (C-08) ; **retirer les témoignages fictifs** (G-01). **S / élevé (confiance).**
10. **Compléter `.env.example`** (A-10 : vraies variables Supabase lues par le code), retirer les dépendances mortes frontend (A-07) et restaurer la politique d'upload Cloudinary signé (B-13, à confirmer avec le propriétaire du compte Cloudinary).

---

# Plan d'action en 3 vagues

## Vague 1 — Urgent (avant toute vente)
- A-01 (API up), E-02 (deep links), F-01/F-02/F-03 (sécurité), F-04/H-01 (masquer le légal/placeholders), A-03/A-04 (builds vérifiés), A-10 (env example).
- **Catalogue réel** (données du propriétaire) + création encadrée du premier admin (B-01) ; décider du sort des 6 produits démo (suppression/archivage explicites).
- **C-02/C-03** (livraison + prix variantes cohérents) ; **B-05** (restock à l'annulation).
- **Baseline des migrations** dans Supabase (B-02) + procédure de test sur projet séparé ; aucune migration directe en production.
- *Critère de sortie :* site navigable en deep link, API verte en preview, admin capable de créer un vrai produit, une commande COD de bout en bout cohérente (prix + livraison) en environnement de test.

## Vague 2 — Important (fiabiliser)
- Terminer A-02 : paiement Paymee sur Supabase (décision « COD + Paymee », C-05), SEO/sitemap (E-03), inventaire + retours (C-07), analytics sur SQL/vues.
- C-01 (panier/checkout invité — décision schéma), C-04/B-09 (recherche serveur via l'index GIN, pagination réelle, fin du `limit 1000`), B-06 (variantes normalisées), B-07 (colonnes commande TVA/livraison/devise), B-08 (index FK), B-10/C-06 (avis vérifiés), B-12 (emails normalisés), C-09 (factures en Storage/stream, emails/SMS avec accusés réels), B-13 (uploads signés), B-03/B-04 (stratégie RLS/Auth écrite), A-05 (tests réparés), A-06/A-07 (nettoyage code/dépendances), F-05/F-06/F-07 (CSRF caché, rate-limit externe, révocation de sessions), F-08 (passe a11y), F-09 (headers Vercel), E-04 (source unique de métadonnées), E-05 (slugs).
- *Critère de sortie :* parcours complet invité + COD + Paymee sandbox, stock jamais divergent, sitemap propre, tests/lint verts en CI.

## Vague 3 — Continu (premium & croissance)
- Design : charger la vraie police (D-02), alléger le bundle (D-01), images catégories WebP (D-03), micro-interactions sobres, fiche produit enrichie (producteurs, recettes, accords), preuve sociale réelle.
- Conversion : livraison offerte par seuil affichée partout, produits associés, favoris, alertes de retour en stock, relance panier abandonné, fidélité simple.
- SEO/contenu : prerender/SSG des fiches (E-01), JSON-LD complet (E-06), stratégie de contenu (10 idées : recettes mloukhia/harissa, guide huile d'olive tunisienne, Deglet Nour, producteurs, conservation, coffrets cadeaux, saisons, etc.), i18n réelle FR/AR (D-05) plutôt que traduction DOM.
- Mesure : Lighthouse/CWV réels (D-07), événements GA4 e-commerce (G-03), revues Supabase Advisors en continu.
- *Différenciateurs possibles (à valider) :* carte des producteurs cliquable jusqu'à la fiche produit ; coffrets découverte/recettes avec ingrédients du site ; traçabilité récolte (producteur, date, lot) sur chaque fiche ; abonnement paniers saisonniers ; avis vérifiés liés aux commandes livrées.

---

# Ce qui est déjà bien fait (à conserver)
- **RPC `create_order`** : transaction atomique, verrouillage de stock, prix recalculés côté serveur, coupon en `FOR UPDATE`, idempotence — le meilleur élément du projet.
- **Hygiène secrets** : clé service_role jamais côté client (seules `VITE_SITE_URL`/`VITE_GA_ID` sont publiques), aucun secret dans les fichiers trackés, RLS activée partout.
- **Auth** : bcrypt 12, cookies `httpOnly`/`SameSite=Strict`, reset par token haché SHA-256 à expiration courte, réponses génériques anti-énumération, rate-limiters par route bien calibrés.
- **Webhooks/validation** : checksum Paymee comparé en temps constant (dans le code paiement, à porter sur Supabase), validations Zod sur users/commandes/produits/messages, honeypot anti-spam du formulaire de contact.
- **Schéma SQL** : contraintes `CHECK`, clés étrangères réfléchies, index GIN de recherche, uniques slug/SKU, déclencheurs `updated_at`.
- **Front** : hero WebP responsive avec preload (58 Ko en 1920), skeletons de cartes produits, admin en `lazy()`, consentement GA en opt-in, panier/confirmation en français clair, responsive globalement soigné.
- **Commandes** : transitions de statut contrôlées côté service (machine à états + verrou optimiste sur le statut).

---

*Fin du rapport Phase 1. Prochaine étape : revalidation du propriétaire, puis Phase 2 (corrections par vagues sur la branche `arena/9f150b80-rootproducts`, migrations SQL versionnées testées hors production, PR détaillée). Aucune correction n'a été appliquée à ce stade.*
