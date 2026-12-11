# Audit technique et produit — ROOT history

> **⚠️ Audit du 24 novembre 2026 — partiellement périmé.**
> Les corrections effectuées le 11 décembre 2026 sont détaillées dans
> [`docs/RAPPORT-CORRECTIONS.md`](docs/RAPPORT-CORRECTIONS.md) : 76 → 0 erreur
> TypeScript, 90 → 0 erreur ESLint, tunnel de commande réparé, couche Mongoose
> morte supprimée, sitemap/robots et paiement Paymee rendus fonctionnels.
> Les constats ci-dessous décrivent l'état du dépôt **avant** ces corrections ;
> ils sont conservés comme historique.
# Audit technique et produit — ROOT history

**Date de l’audit : 24 novembre 2026**  
**Périmètre :** dépôt local `rootproducts` (code, configuration, routes, pages, styles, assets et dépendances verrouillées). Audit statique ; aucune modification applicative n’a été faite. Les notes reflètent le code observé et ne valent pas validation juridique ni test en production.

## Synthèse

**Note globale : 44/100.** Le projet possède une boutique fonctionnelle en apparence, un back-office conséquent, une API découpée en routes/services, des validations et des tests automatisés. Plusieurs lacunes bloquent toutefois une mise en ligne professionnelle : identifiant Paymee embarqué dans le code serveur et configuration en environnement sandbox, pages juridiques contenant des données d’entreprise fictives, suivi tiers sans consentement et parcours paiement/contact qui doivent être validés de bout en bout.

| Catégorie | Note /100 | État observé |
|---|---:|---|
| Structure et pages | 58 | Boutique et administration présentes ; 404 dédié absent, quelques routes et écrans redondants/inutilisés. |
| UX/UI | 62 | Identité visuelle reconnaissable et nombreuses pages responsive ; cohérence/retours de formulaire à vérifier en situation. |
| Responsive | 68 | Styles mobile et breakpoint repérés ; pas de test navigateur/appareil réalisé. |
| Contenu | 35 | Bon positionnement terroir ; textes juridiques contiennent des données présentées comme réelles mais manifestement génériques/fictives. |
| SEO | 48 | Sitemap/robots et métadonnées existent ; sitemap statique incomplet, icône Vite, SPA non rendue côté serveur. |
| Performance | 39 | Images JPEG jusqu’à 17,4 Mo, chargement d’images à optimiser ; métriques réelles non mesurées. |
| Accessibilité | 47 | Langue et quelques labels/ARIA présents ; aucune validation WCAG, focus/erreurs et contrastes non vérifiés exhaustivement. |
| Sécurité | 30 | Helmet/rate limiting/auth/validation présents, mais secret de paiement codé en dur, CSRF à confirmer sur endpoints, audits npm sévères. |
| Conformité légale | 20 | Politique et CGV visibles, mais données fictives et absence de bandeau de consentement alors qu’un tag tiers est chargé. |
| Qualité du code | 48 | Typescript, services et tests présents ; fichiers d’essai dupliqués, contenu de debug/logs, scripts incohérents et anomalies d’encodage. |
| Conversion / marketing | 42 | Panier/checkout, contact, newsletter et analytics interne existent ; email, paiement, analytics et réseaux sociaux non vérifiés en production. |
| Fonctionnalités professionnelles | 38 | Catalogue/commandes/admin présents ; pages FAQ, livraison/retours et gestion consentement/avis à consolider. |

## Inventaire réalisé

L’arborescence a été parcourue récursivement, hors `.git`, `node_modules` et sorties de build. Elle contient environ 187 fichiers. Les sources et configurations ont été inventoriées par répertoires, puis analysées par routes, appels, recherches ciblées et lecture de fichiers représentatifs. **Cette phase ne constitue pas une lecture ligne par ligne de chaque fichier source** : plusieurs gros composants/pages et services n’ont pas été relus intégralement, donc les notes et le tableau sont un audit statique préliminaire, pas une certification exhaustive. Les images binaires n’ont pas été ouvertes visuellement. Cette limite est explicite afin de ne pas prétendre avoir vérifié ce qui ne l’a pas été. L’ancien rapport `DEBUGGING_REPORT.md`, les rapports historiques sous `.md/`, les journaux et fichiers texte de sortie de tests existent ; ils ne sont pas utilisés comme preuve des constats présents. Aucun secret de `backend/.env` n’est reproduit ici.

### Stack et déploiement

- **Frontend :** React 18, TypeScript, React Router 7, Redux Toolkit/RTK Query, Tailwind CSS 3, Vite 5 ; `frontend/package.json`, `frontend/vite.config.ts`, `frontend/src/main.tsx`.
- **Backend :** Node.js/Express 5, TypeScript 5, MongoDB/Mongoose, Zod, JWT, Jest/ts-jest ; `backend/package.json`, `backend/tsconfig.json`, `backend/jest.config.js`.
- **Paquets :** npm, avec lockfiles séparés frontend/backend ; le `package.json` racine ne définit pas de dépendances applicatives.
- **Déploiement déclaré :** Vercel avec une fonction `backend/src/server.ts` et build statique frontend ; `vercel.json`. Aucun fichier Docker, Nginx, Apache ou CI/CD n’a été trouvé dans l’inventaire.
- **Données/services :** MongoDB par `MONGO_URI`, Paymee codé vers sandbox dans le contrôleur, EmailJS côté navigateur pour le contact, Cloudinary chargé dans le document HTML. Aucun CMS détecté.
- **Configuration :** `.env.example` décrit MongoDB/JWT/SMTP/Cloudinary/Stripe. `backend/.env` existe localement, est ignoré par Git et non suivi (contrôlé avec Git) ; son contenu n’est pas audité ni reproduit. Vérifier séparément que les secrets de production ne sont pas exposés dans l’historique Git ou les journaux.

### Routes et pages recensées

- **Boutique** (`frontend/src/routes/AppRouter.tsx`) : `/`, `/products`, `/product/:id`, `/panier`, `/carte`, `/paiement`, `/order-success`, `/mes-commandes`, `/commande/:id`, `/about`, `/contact`, `/blog`, `/blog/:id`, `/account`, `/legal`, `/privacy`, `/terms`, `/order-confirmation`.
- **Authentification :** `/login`, `/register`.
- **Administration protégée :** `/admin`, `/admin/products`, `/admin/orders`, `/admin/customers`, `/admin/blog`, `/admin/analytics`, `/admin/coupons`, `/admin/crm`, `/admin/settings`.
- **API** (`backend/src/server.ts`) : `/api/products`, `/users`, `/orders`, `/cart`, `/blogs`, `/marketing`, `/analytics`, `/settings`, `/coupons`, `/messages`, `/inventory`, `/returns`, `/seo`, `/payments` ; endpoints racine `/sitemap.xml`, `/robots.txt`.
- **Autres pages présentes mais sans route active repérée :** `Hometest.tsx`, plusieurs pages admin (inventaire et retours) malgré des déclarations séparées dans `adminRoutes.tsx`, non montées par `AppRouter.tsx` ; `headertest.tsx` et `adminRoutes.tsx` semblent redondants/non utilisés. Cela reste à confirmer via build/linter et recherche d’imports complète.

### Composants, scripts et assets

Composants partagés : `Header`, `Footer`, `Breadcrumbs`, `BrandLogo`, `BrandMarquee`, `HeritageStory`, `MapView`, `Newsletter`, `ProductCard`, `ProductCardSkeleton`, `FeaturedProductsCarousel`, `ErrorBoundary`, `ProtectedRoute`, `AdminLayout` et composants admin dédiés. État global dans `state/` (store, API RTK Query et slices), hooks de tracking et scroll, utilitaires SEO/meta et service worker. Backend structuré en `routes/`, `controllers/`, `services/`, `models/`, `middleware/`, `utils/`, `validations/` et tests. Des logos existent en plusieurs copies/formats sous `frontend/src/components` et `frontend/public/images`.

## Problèmes et corrections recommandées

| ID | Gravité | Catégorie | Fichier:ligne | Constat fondé sur le code | Correction proposée | Effort |
|---|---|---|---|---|---|---|
| SEC-01 | 🔴 critique | Sécurité / paiement | `backend/src/controllers/paymentController.ts:6-8,32,63` | Un jeton Paymee est incorporé dans le contrôleur ; l’URL cible est Paymee sandbox. Un secret de fournisseur ne doit pas être livré dans le dépôt. | Révoquer/renouveler le jeton auprès du fournisseur et le déplacer dans une variable d’environnement serveur ; confirmer le mode, le compte et les URL callback de production. Ne pas réutiliser le secret existant. | faible à moyen |
| LEG-01 | 🔴 critique | Conformité / contenu | `frontend/src/pages/utilisateur/Terms.tsx:18-21` | CGV présentant un capital, numéro de registre et siège social précis ; ces éléments ressemblent à des valeurs d’exemple et leur exactitude n’est pas vérifiable. Le document affirme aussi une conformité alimentaire à `Terms.tsx:45`. | Remplacer par des champs `[À COMPLÉTER]` à partir des justificatifs réels et faire valider les CGV par un conseil compétent avant publication. | moyen |
| LEG-02 | 🔴 critique | Conformité / vie privée | `frontend/index.html:9-16`; `frontend/src/hooks/usePageTracker.ts:15-20`; `frontend/src/pages/utilisateur/Privacy.tsx:87-100` | Google Analytics est initialisé avec un identifiant placeholder sans mécanisme de consentement visible ; le suivi interne génère et conserve un identifiant visiteur en `localStorage`. La politique présente des catégories de cookies marketing/performance sans preuve de choix préalable ni liste précise. | Ajouter un gestionnaire de consentement adapté, bloquer les traceurs non essentiels avant choix, documenter finalités/durées/destinataires et vérifier l’obligation applicable en Tunisie et pour les visiteurs concernés. | moyen |
| SEC-02 | 🔴 critique | Sécurité / paiement | `backend/src/controllers/paymentController.ts:14-39,53-82`; `backend/src/routes/paymentRoutes.ts:7-8` | La création/validation Paymee est liée au mode sandbox ; la réponse fournisseur complète est renvoyée au navigateur. La vérification emploie un jeton de route et authentifie par session, mais la liaison du paiement à une commande/au montant de référence doit être démontrée. | Côté serveur, associer le paiement à une commande et vérifier état, montant, devise, propriétaire et signature/réponse fournisseur avant de marquer payé ; ne renvoyer que les champs nécessaires. Tester les callbacks sandbox puis production. | élevé |
| SEC-03 | 🟠 important | Sécurité / dépendances | `backend/package-lock.json`; `frontend/package-lock.json` | `npm audit --json` signale backend : 31 avis (3 critiques, 14 élevés, 12 modérés, 2 faibles) ; frontend : 30 (19 élevés, 9 modérés, 2 faibles). Les arbres contiennent notamment des dépendances directes à risque dont `mongoose`, `zod`, `axios`, `nodemailer`, `vite`, `react-router-dom`, `postcss`. Les corrections proposées par npm semblent disponibles, mais aucune mise à jour n’a été appliquée. | Examiner les avis et chemins de dépendance, mettre à jour en lots compatibles, puis exécuter build/lint/tests et re-auditer. Ne pas appliquer une mise à niveau majeure à l’aveugle. | moyen |
| SEC-04 | 🟠 important | Sécurité / CSRF | `backend/src/server.ts:24-28,45-64,78-87`; `backend/src/middleware/CsrfMiddleware.ts:22-110`; `backend/src/routes/UserRoutes.ts:23-49`; `backend/src/routes/OrderRoutes.ts:33-50` | CORS autorise credentials et l’authentification s’appuie sur cookie JWT. Un middleware CSRF existe, mais il n’est pas visiblement monté dans `server.ts` ni appliqué sur les routes mutatives listées. `SameSite=Strict` réduit certains risques sans remplacer une vérification CSRF explicite dans une configuration cross-origin. | Tracer les origines et cookies réels en production ; appliquer une protection cohérente aux opérations mutatives authentifiées ou documenter/valider une stratégie équivalente, puis tester les requêtes intersites. | moyen |
| SEC-05 | 🟠 important | Sécurité / contact | `frontend/src/pages/utilisateur/Contact.tsx:79-87`; `backend/src/routes/MessageRoutes.tsx` | Le navigateur envoie le même message au backend puis à EmailJS. Si le second envoi échoue, l’utilisateur reçoit un échec alors que le message a déjà été sauvegardé. Identifiants EmailJS présents dans le code client. | Choisir une source de vérité (backend) pour stockage et notification, traiter la notification asynchrone avec un statut clair, ajouter anti-spam et validation serveur. Les identifiants EmailJS publics doivent être restreints à l’origine et à leurs quotas. | moyen |
| STR-01 | 🟠 important | Structure / navigation | `frontend/src/routes/AppRouter.tsx:72-124` | Aucune route `*` ou page 404 ne termine les routes imbriquées ; l’API a son middleware 404, mais il ne couvre pas le routeur React. | Ajouter une page 404 accessible avec liens vers boutique, panier et accueil ; tester URL inconnue et rafraîchissement des routes Vercel. | faible |
| SEO-01 | 🟠 important | SEO | `frontend/index.html:4-7`; `frontend/src/App.tsx:16-23`; `frontend/public/robots.txt:1-3`; `frontend/public/sitemap.xml:1-23`; `vercel.json:1-20` | L’HTML initial utilise une icône Vite (`/vite.svg`) et un titre générique. Le sitemap statique ne liste que cinq pages, omet pages juridiques/catégories/produits/blogs, et fixe le domaine `rootproductsvente.vercel.app`. React produit des metas client côté SPA, mais les crawlers ne recevant que l’HTML statique peuvent voir une page générique. | Aligner domaine/canonical/sitemap sur le domaine réel, publier favicon/logo, générer URLs produits/articles valides, et choisir un rendu/prérendu SEO compatible avec la stack. Vérifier avec Search Console et un crawler. | moyen à élevé |
| SEO-02 | 🟡 mineur | SEO / contenu | `frontend/src/pages/utilisateur/Home.tsx:66-70`; `frontend/src/pages/utilisateur/Products.tsx:356-360`; `frontend/src/pages/utilisateur/ProductDetail.tsx:177-182`; `frontend/src/utils/MetaTags.ts` | Métadonnées par page existent pour quelques vues, mais pas de couverture démontrée de toutes les routes (auth, panier, contenu légal, blog), ni de hreflang pour un site seulement français. | Inventorier les metas sur toutes pages indexables, définir canonical et `noindex` pour compte/checkout/admin, structurer les produits/articles et garder un seul jeu de metas par page. | moyen |
| PERF-01 | 🟠 important | Performance | `frontend/public/images/home.jpg` (4,19 Mo), `homme.jpg` (4,55 Mo), `IMG_9868.jpg` (17,36 Mo), `arbre.jpeg` (474 Ko) | Assets raster lourds fournis dans `public/images`; le hero de `Home.tsx` est déclaré lazy à `Home.tsx:89`, ce qui peut retarder l’image principale au-dessus de la ligne de flottaison. Dimensions et rendu réels non mesurés. | Convertir/servir des variantes AVIF/WebP dimensionnées, définir `width/height`, charger le hero en priorité et laisser lazy les images hors écran ; mesurer LCP/CLS/INP sur mobile. | moyen |
| A11Y-01 | 🟠 important | Accessibilité | `frontend/src/pages/utilisateur/Contact.tsx:267-305`; `frontend/src/pages/authentification/Register.tsx:121-197`; `frontend/src/index.css` | Plusieurs formulaires disposent de labels, mais labels d’inscription sans `htmlFor` visible et aucun audit global clavier/lecteur d’écran/contraste n’a été fait. Le menu mobile, le focus et l’annonce des erreurs/succès doivent être validés. | Associer chaque label à son champ, rendre erreurs/confirmation programmatiquement lisibles, vérifier focus visible, contraste, cibles tactiles, navigation et reduced motion avec tests manuels/automatisés WCAG. | moyen |
| UX-01 | 🟠 important | Conversion / panier | `frontend/src/pages/utilisateur/Paiement.tsx`; `backend/src/services/OrderService.ts`; `backend/src/controllers/paymentController.ts` | Le tunnel existe mais ce contrôle de code ne démontre pas le parcours complet paiement accepté/refusé, confirmation idempotente, emails reçus ou reprise après erreur. Le code de retour utilisateur seul ne prouve pas le paiement. | Tester commande réelle en sandbox : stock/prix calculés serveur, double soumission, paiement refusé, callback dupliqué, email facture et statut final. | élevé |
| UX-02 | 🟡 mineur | Marketing / confiance | `frontend/src/components/HeritageStory.tsx:66`; `frontend/src/pages/utilisateur/Contact.tsx:225`; `frontend/src/components/Footer.tsx` | La section témoignage emploie des avatars `pravatar.cc` avec alt générique « Customer » ; lien carte/contact générique vers Google Maps. Des coordonnées, réseaux sociaux et avis vérifiés ne peuvent pas être confirmés par le code seul. | Employer de vrais avis autorisés ou supprimer la preuve sociale factice ; renseigner coordonnées exactes, lien de carte et profils officiels. | faible |
| CONTENT-01 | 🟠 important | Contenu / conformité | `frontend/src/pages/utilisateur/Privacy.tsx:12-30,37-60,87-100,154`; `frontend/src/pages/utilisateur/Terms.tsx:18-21,45` | La politique présente des traitements/finalités et droits de façon générique, sans durées, base légale détaillée, identité du responsable vérifiée ni procédures concrètes. Certains caractères accentués apparaissent mal décodés dans le texte source affiché. | Vérifier encodage UTF-8, cartographier les traitements réellement activés, compléter responsable/contact/durée/destinataires/droits, faire valider légalement. | moyen |
| PERF-02 | 🟡 mineur | Performance / chargement | `frontend/index.html:9-18`; `frontend/src/routes/AppRouter.tsx`; `frontend/src/routes/adminRoutes.tsx` | Le script analytics et le widget Cloudinary sont chargés depuis le document global. Certaines routes admin sont lazy dans `adminRoutes.tsx`, mais ce registre semble non consommé par le routeur actif qui importe les pages directement. | Ne charger que les scripts nécessaires après consentement et par fonctionnalité ; vérifier le découpage du bundle après build. | moyen |
| CODE-01 | 🟡 mineur | Qualité / maintenance | `frontend/src/pages/utilisateur/Hometest.tsx`; `frontend/src/components/headertest.tsx`; `frontend/src/routes/adminRoutes.tsx`; `backend/src/models/gg.ts`; `backend/migrateData.js` et `.ts` | Fichiers de test/essai et versions JS/TS du même outil de migration sont présents ; statut actif/inutilisé à confirmer par recherche complète des imports et scripts. `backend/package.json` pointe `seed` vers `src/seeder.ts`, fichier absent de l’inventaire. | Confirmer les consommateurs, décider avec le propriétaire avant toute suppression, remplacer scripts incohérents et documenter les commandes réellement supportées. | faible |
| CODE-02 | 🟡 mineur | Qualité / dépôt | `backend/logs/combined.log`, `backend/logs/error.log`, `backend/test_error.txt`, `backend/test_fail_details.txt`, `backend/test_output.txt`; racine `DEBUGGING_REPORT.md` | Journaux et sorties de tests se trouvent dans l’arborescence. Leur présence dans Git et l’absence de données personnelles/secrets doivent être vérifiées ; le dépôt contient actuellement des changements non validés et des suppressions préexistantes. | Vérifier l’historique et le statut Git avant commit ; retirer des artefacts du suivi selon décision du propriétaire, purger les données sensibles si nécessaires. Rien n’a été supprimé pendant cet audit. | faible à moyen |
| LEG-03 | 🟠 important | Conformité / consentement | `frontend/src/pages/utilisateur/Privacy.tsx:87-100`; `frontend/index.html:9-18` | Aucun composant de bandeau/gestion de choix de cookies n’a été trouvé dans les routes/composants inventoriés ; présence d’un tag GA et d’un suivi interne. | Ajouter une interface de choix et une page de préférences ; définir la conservation et prouver qu’aucun traceur non essentiel ne part avant choix. | moyen |
| FUNC-01 | 🟡 mineur | Fonctionnalités | `frontend/src/routes/AppRouter.tsx`; `frontend/src/pages/utilisateur` | Pas de route FAQ, page dédiée livraison/retours, page plan de site HTML ni parcours de réinitialisation de mot de passe observés. Politique/CGV existent mais doivent être finalisées. | Ajouter une FAQ orientée livraison, paiement, conservation/retours des produits alimentaires et vendeurs partenaires ; proposer une page livraison/retours et récupération d’accès si le modèle le nécessite. | moyen |

## Vérification des thèmes demandés

- **Structure :** accueil, catalogue, détail produit, panier, commande, contact, à propos, blog, compte, login/register et textes légaux sont routés. 404/FAQ/plan de site HTML manquent. La route inconnue n’a pas de composant de repli explicite.
- **Design / UX :** palette terre/vert et composants réutilisés ; les pages ont une identité commune mais les styles admin/public diffèrent. Le comportement réel hover/focus/chargement/vide ne peut pas être entièrement validé sans navigateur.
- **Responsive :** breakpoint mobile explicite dans `frontend/src/index.css:729` et classes responsives abondantes. Aucun test visuel mobile/tablette n’a été lancé.
- **Contenu :** positionnement « terroir tunisien » est explicite (`Home.tsx:66-70`). Données juridiques de CGV à vérifier impérativement. Quelques indices de contenu générique : avis/avatars externes avec texte alt générique (`HeritageStory.tsx:66`). Aucun relevé d’orthographe exhaustif n’est fourni.
- **SEO :** title/description Open Graph dans document et certaines pages ; robots/sitemap présents. Canonical est pris en charge par utilitaire `MetaTags.ts`, mais son invocation par chaque page n’est pas établie. Pas de hreflang requis tant que le site reste uniquement en français.
- **Performance :** bundle non mesuré ; Vite minifie Terser et retire console en production (`frontend/vite.config.ts`). Images très lourdes, chargement différé du hero à revoir. Core Web Vitals à mesurer sur site déployé.
- **Accessibilité :** `lang="fr"`, `main`, breadcrumb avec aria-label et labels de contact présents. Niveau WCAG AA non certifié ; audit de contraste, clavier, erreurs et lecteur d’écran nécessaire.
- **Sécurité :** Helmet, HSTS, CORS à origine contrôlée, rate limiting global et par routes, JWT httpOnly, Zod/validations existent. Une validation de vulnérabilité statique a été faite avec `npm audit` sur les deux lockfiles ; ce contrôle de dépendances n’est pas un test d’intrusion. L’upload n’a pas été établi comme actif côté API ; vérifier en déploiement. Aucun audit n’a exposé le contenu de `.env`.
- **Légal :** présence de pages ne signifie pas conformité. Les textes et collectes doivent refléter l’activité réelle et être confirmés par conseil local, notamment le régime tunisien de protection des données et les ventes transfrontalières éventuelles.
- **Qualité :** TypeScript strict côté backend, ESLint configuré côté frontend et tests Jest présents. Aucun build, linter ou test n’a été exécuté : la phase 3 ne démarre qu’après validation du rapport selon ta consigne.
- **Conversion :** panier et checkout présents ; contact sauvegarde au backend puis EmailJS. Livraison effective des messages, email transactionnel, Paymee, analytics et réseaux sociaux doivent être vérifiés dans les comptes/outils réels. Pas de pixels Meta repérés dans les fichiers d’entrée ciblés.

## Pages/sections à ajouter ou finaliser

1. **404** : « Cette page n’existe pas ou a été déplacée. » Boutons vers la boutique, l’accueil et le panier.
2. **FAQ** : commande, paiement, zones/délais/frais de livraison, conservation, allergènes et ingrédients, origine des produits, retours/réclamations, vendeurs partenaires. Réponses validées par l’entreprise avant publication.
3. **Livraison et retours** : zones réellement desservies, frais, transporteur, délais indicatifs, procédure et exceptions applicables aux produits alimentaires. Marquer toute information inconnue `[À COMPLÉTER]`.
4. **Mentions légales / CGV** : identité et adresse vérifiées, matricule fiscal/registre, coordonnées, hébergeur, prix/frais, modalités de paiement, livraison, rétractation/retours et médiation selon les obligations applicables. Les éléments non fournis doivent porter `[À COMPLÉTER]`.
5. **Préférences de confidentialité** : catégories, retrait du consentement, durée de conservation et contact du responsable de traitement.
6. **Plan du site HTML** : catégories et contenus réellement publiés, liens accessibles.

## Améliorations priorisées

1. **P0 — secrets et paiements :** révoquer le secret Paymee présent dans le contrôleur, sortir la configuration du code, confirmer sandbox/production et sécuriser la validation du paiement contre une commande serveur.
2. **P0 — juridique et consentement :** corriger les informations juridiques non vérifiées, mettre en place le blocage préalable des traceurs non essentiels et documenter les traitements réellement présents.
3. **P1 — dépendances :** trier les avis npm par exposition production, appliquer mises à jour correctives compatibles et revalider les flux.
4. **P1 — parcours commercial :** corriger le double envoi du contact, réaliser un achat sandbox complet, tester confirmation, stock, facture et notifications.
5. **P1 — indexation :** corriger favicon/domaine/sitemap, définir metadata par page et pré-rendu compatible avec les routes produits/articles.
6. **P2 — expérience et performance :** convertir et dimensionner images, mesurer Web Vitals, tester les vues mobiles et l’accessibilité.
7. **P2 — maintenance :** clarifier fichiers inutilisés, données de debug et scripts morts après validation des changements Git existants.

## Plan d’action ordonné

### Immédiat
- Révoquer et remplacer le secret de paiement intégré au serveur ; vérifier l’historique du dépôt sans exposer de secrets.
- Suspendre la mise en production du paiement tant que vérification serveur/commande et environnement réel ne sont pas prouvés.
- Remplacer les assertions juridiques non vérifiées par des `[À COMPLÉTER]` jusqu’à validation métier/légale.
- Désactiver les appels analytics non consentis ou les placer derrière un choix de consentement conforme.

### Court terme
- Traiter les avis npm élevés/critiques en priorité avec mises à jour compatibles ; build, lint, tests et nouvelle analyse.
- Ajouter 404, pages FAQ/livraison/retours et plan de site, puis harmoniser favicon, domaine, sitemap et métadonnées.
- Tester en sandbox les parcours commande, paiement, retours, formulaire contact, newsletter, mobile et accessibilité.
- Mesurer performance réelle et corriger images, LCP/CLS/INP.

### Long terme
- Mettre en place surveillance dépendances, tests automatisés de parcours de vente, sauvegardes/restauration MongoDB et alertes.
- Formaliser preuves de consentement, durées de conservation, demandes de droits et processus incident.
- Piloter acquisition/SEO/analytics avec identifiants réels, consentement, objectifs e-commerce, Search Console et avis clients authentifiés.

## Vérifications différées après validation

Aucun build/linter/test applicatif ou test navigateur n’a été lancé dans cette phase. Après validation du rapport et corrections, vérifier : `npm run build` frontend, `npm run lint` frontend, `npm test` et `npm run build` backend selon environnement ; parcours navigateur mobile/desktop ; envoi effectif des emails ; paiement sandbox ; statut réel des formulaires ; rendu crawlable et Core Web Vitals sur l’URL déployée. Ne pas utiliser de données de paiement réelles pour les essais.

## Checklist avant mise en ligne

- [ ] Pages boutique complètes et contenus juridiques validés, avec toutes les valeurs `[À COMPLÉTER]` résolues
- [ ] Liens internes, menu, breadcrumbs, 404 et rafraîchissement des routes testés
- [ ] Formulaires testés : erreurs, succès, anti-spam, message reçu et absence de double traitement
- [ ] Achat testé en sandbox : prix/stock serveur, paiement, confirmation, facture, email, doublons et échec
- [ ] Mobile, tablette, clavier, lecteur d’écran, contrastes et focus vérifiés
- [ ] SEO de base : favicon, titres/descriptions, canonical, sitemap, robots, données structurées et indexabilité
- [ ] Performance mesurée : poids des images, LCP, CLS, INP sur mobile
- [ ] Dépendances et sécurité vérifiées ; secrets seulement côté serveur et renouvelés ; en-têtes/cookies/CSRF validés
- [ ] Consentement cookies fonctionnel et documenté ; politique de confidentialité conforme aux traitements réels
- [ ] Sauvegarde MongoDB et procédure de restauration vérifiées
- [ ] Analytics/Search Console configurés avec consentement et événement achat contrôlé

---

**Statut : rapport seulement.** Conformément à la consigne, aucune correction du site n’a été faite. Les changements déjà présents dans le working tree (dont des fichiers supprimés/modifiés avant cet audit) ont été préservés.

