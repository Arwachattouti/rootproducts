# Rapport de correction — 11 décembre 2026

Ce document remplace les constats périmés de `AUDIT.md` (24 novembre 2026) pour
les points traités ci-dessous. Il liste **ce qui a été corrigé**, **comment
c'est vérifié**, et **ce qui reste à faire — et par qui**.

## 1. Résultat mesuré

| Contrôle | Avant | Après |
|---|---|---|
| Erreurs TypeScript — frontend (`tsc -p tsconfig.app.json`) | **76** | **0** |
| Erreurs TypeScript — backend (`tsc --noEmit`) | 0 | **0** |
| Erreurs ESLint — frontend (`eslint .`) | **90** | **0** (15 avertissements dev uniquement, voir ci-dessous) |
| Tests frontend (`vitest run`, 13 fichiers) | 252 | **255** |
| Tests backend (`jest`, 10 suites) | 151 | **171** |
| Build production frontend (`vite build`) | OK | **OK** |
| `node scripts/check-admin-types.mjs` | 76 | **0** |

Commandes de vérification :

```bash
cd backend  && npx tsc --noEmit && npm test
cd frontend && npx tsc -p tsconfig.app.json --noEmit && npx eslint . && npx vitest run && npx vite build
```

## 2. Bugs fonctionnels corrigés (visibles par un utilisateur)

1. **Aucune commande ne pouvait aboutir.** La validation du serveur exigeait un
   identifiant produit de type ObjectId MongoDB (24 caractères hexadécimaux)
   alors que Supabase renvoie des `uuid` ; elle exigeait aussi
   `shippingAddress.street` alors que le tunnel d'achat envoie `address`.
   Résultat : `POST /api/orders` répondait 400 à chaque validation de panier.
   → `backend/src/validations/OrderValidation.ts`, verrouillé par
   `src/tests/orderValidation.test.ts` (8 tests).
2. **`/sitemap.xml` et `/robots.txt` renvoyaient 500** : ils interrogeaient
   Mongoose, jamais connecté en production. De plus, le sitemap listait des URL
   `/products/:id/:slug` qui n'existent pas (le routeur expose `/product/:id`).
   → `backend/src/services/SeoService.ts`, `controllers/SeoController.ts`.
3. **Le paiement en ligne Paymee ne pouvait jamais s'exécuter** (même code
   Mongoose : commande introuvable, webhook muet). Réécrit sur Supabase, avec
   vérification du propriétaire de la commande et du checksum du webhook.
   → `backend/src/controllers/paymentController.ts`.
4. **`/api/analytics/*` et `/api/inventory/*` renvoyaient 500** (Mongoose).
   Réécrits sur les données Supabase réellement utilisées par le back-office.
5. **Numéro de commande vide sur la page de confirmation** : l'API répond
   `{ success, data }` et le front lisait `result.orderId`.
6. **Page de confirmation perdue au rafraîchissement** (l'identifiant ne
   survivait que dans l'état de navigation). Conservé en session, et affiché
   sous une forme lisible `CMD-XXXXXX` au lieu d'un uuid brut.
7. **Détail de commande vide** : la page lisait `item.name/image/price` sur des
   objets `CartItem` alors que l'API renvoie des lignes `OrderItem`.
8. **Page « Mon espace »** : `shippingAddress` non optionnel pouvait faire
   planter le rendu, et le bloc de débogage (6 `console.log` avec les données
   personnelles du client) tournait en production.
9. **Prix affiché faux dans le récapitulatif** : le prix de la variante choisie
   n'était pas utilisé (`item.product.price` au lieu du prix de la ligne).
10. **Liens morts dans le pied de page** (`/faq`, `/livraison-retours`) : routes
    non montées → 404 depuis toutes les pages. Les pages légales (mentions,
    CGV, confidentialité) sont désormais publiées, routées dans `vercel.json`,
    et liées depuis le pied de page et le plan du site.
11. **« [À COMPLÉTER] » visible par les visiteurs** dans les mentions légales,
    la confidentialité, les CGV, la FAQ et la page livraison. Les valeurs non
    renseignées sont maintenant masquées en production (et signalées en
    développement), avec un contenu rédigé à la place.
12. **Service worker dangereux** : il mettait en cache les réponses
    `GET /api/*` (panier, commandes, profil) et ne s'enregistrait jamais. Il est
    maintenant enregistré en production **et** n'ignore plus aucune donnée
    privée : HTML en « réseau d'abord », API jamais mise en cache.
13. **`npm run seed` cassé** : le script pointait vers `src/seeder.ts`, supprimé.
    Remplacé par `backend/scripts/seed-supabase.js` (migrations + seeds réels,
    `--dry-run` disponible), vérifié par test.
14. **Téléversement d'images Cloudinary non typé** (back-office blog et logo) :
    contrat `window.cloudinary` déclaré, erreurs silencieuses corrigées.

Les 15 avertissements restants sont des conseils `react-refresh/only-export-components`
et `react-hooks/exhaustive-deps` : ils n'affectent ni la compilation, ni le
comportement en production (le Fast Refresh ne sert qu'en développement). Les
corriger supposerait de découper `components/admin/ui/index.tsx` et les deux
contextes ; c'est un choix d'architecture, pas une erreur.

## 3. Dette technique supprimée

- **Toute la couche Mongoose morte est retirée** : 16 modèles, `InventoryService`,
  `InventoryController`, `DatabaseIndexes`, ainsi que les routes qui les
  utilisaient. Un test (`seoService.test.ts`) échoue si un fichier de production
  réimporte un modèle Mongoose.
- **`frontend/src/routes/adminRoutes.tsx`** (jamais importé, dupliquait le
  routeur réel) supprimé.
- Dépendances inutilisées retirées du backend : `react-redux`, `stream-to-array`,
  et la section Stripe de `.env.example` (aucun code Stripe n'existe).
- **Identifiants réels retirés des documents versionnés** (`MONGO_URI` avec
  utilisateur et mot de passe dans deux fichiers `.md`). ⚠️ Ces identifiants
  restent dans l'historique Git : **ils doivent être révoqués côté MongoDB Atlas**
  (voir §5).
- Commit précédent : `jsdom` n'était pas nécessaire, `@types/leaflet` manquant
  (cause de TS7016).

## 4. Tests ajoutés (non-régression)

| Fichier | Ce qu'il protège |
|---|---|
| `backend/src/tests/orderValidation.test.ts` (8) | Le tunnel de commande accepte uuid + `address`, refuse les identifiants douteux |
| `backend/src/tests/seoService.test.ts` (10) | Sitemap Supabase, URL `/product/:id`, slugs accentués, absence de Mongoose, script `seed` existant |
| `frontend/src/routes/AppRouter.links.test.ts` (3) | Aucun lien interne mort, pages légales présentes, aucun « [À COMPLÉTER] » public |

## 5. Ce qui reste à faire — et qui doit le faire

### Propriétaire (bloquant pour une mise en ligne « expertise »)

1. **Révoquer l'utilisateur MongoDB** exposé dans l'historique Git.
2. **Renseigner les informations d'entreprise** dans
   `frontend/src/config/company.ts` : raison sociale, forme juridique, capital,
   registre de commerce, identifiant fiscal, adresse, e-mail, téléphone,
   hébergeur, contact données personnelles, zones/délais/frais de livraison,
   politique de retour. Idem `backend/.env` (`COMPANY_*`) pour les factures.
3. **Faire valider les pages légales** (mentions, CGV, confidentialité) par un
   conseil juridique : le contenu est rédigé mais reste un brouillon.
4. **Fournir les variables d'environnement de production** : `SUPABASE_URL`,
   `SUPABASE_SECRET_KEY`, `JWT_SECRET`, `DATABASE_URL` (pour `npm run seed`),
   `PAYMEE_*`, `SMTP_*`, `CLOUDINARY_*`.

### Technique (non vérifiable dans cet environnement)

- **Rendu navigateur réel** : aucun navigateur n'est installé ici
  (`npx playwright install chromium` échoue). Les pages ont été vérifiées par
  tests jsdom, rendu statique React et lecture du HTML produit.
- **Paiement Paymee réel** : le code est correct au regard de la documentation
  (checksum MD5, montants en centimes, vérification du domaine de redirection),
  mais aucun appel réel n'a pu être fait (pas de réseau sortant).
- **Envoi d'e-mails et de SMS** : non testé en conditions réelles.
  `backend/src/utils/smsService.ts` contient encore
  `// TODO: Intégrer Twilio SDK réelle` — l'envoi est journalisé, pas expédié.
- **`npm audit`** : impossible hors ligne. Les dépendances n'ont pas été auditées
  contre la base publique.
- **Backend non démarré** ici (pas d'accès réseau vers Supabase) : seul le
  démarrage à froid a été vérifié (l'API démarre en mode dégradé sans erreur
  fatale, `dist/server.js` charge correctement l'application Express).

## 6. Points d'attention restants (connus, non bloquants)

- `frontend/src/pages/admin/UnifiedDashboard.tsx` : l'onglet « Mouvement
  clients » et « Meta Ads » s'appuie sur des champs (`abandonedCarts`,
  `undecidedCustomers`, `impressions`…) que le backend ne renvoie pas encore
  systématiquement. L'écran ne plante pas (replis explicites) mais affiche des
  états vides : le calcul côté serveur reste à brancher.
- Les routes `/api/analytics/*` sont authentifiées admin et fonctionnent, mais
  aucun écran ne les consomme encore (l'écran Analyse utilise
  `/api/orders/admin/analytics`).
- `backend/src/__tests__/**` (10 fichiers) et `legacy-stock-management.test.ts.txt`
  reposent sur MongoDB : hors périmètre de `npm test` (volontairement), à
  supprimer ou à réécrire si l'on veut un historique de tests unique.
