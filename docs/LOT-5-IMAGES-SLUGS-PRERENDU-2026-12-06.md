# Lot 5 — Images, URL lisibles, aperçus de partage (P1 restants)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : P1-21 (images), P1-22 (slugs), P1-23 (pré-rendu / Open Graph).

---

## 1. P1-21 — Images

### Ce qui n'allait pas

- Les URL Cloudinary étaient utilisées **telles quelles** : aucune transformation
  `f_auto,q_auto,w_`, donc un fichier calibré pour l'écran le plus large servi
  aussi sur une vignette de 48 px.
- Trois photos locales de **237 à 264 kB** (`public/images/produits/*.jpg`,
  1672×941) n'avaient pas de variante légère.
- La plupart des `<img>` n'avaient **ni `width` ni `height`** : décalage de mise
  en page pendant le chargement (CLS).
- Le logo de l'en-tête était un PNG de **150 kB** pour un affichage de 64–80 px.

### Ce qui est fait

| Fichier | Rôle |
| --- | --- |
| `frontend/src/utils/productImage.ts` | `cloudinaryUrl()` insère `f_auto,q_auto,w_<largeur>` dans le chemin (et remplace une transformation existante au lieu de l'empiler) ; `productImage()` bascule les JPEG locaux vers leurs variantes WebP ; `productImageSrcSet()` ne renvoie **rien** quand aucune variante n'existe (l'attribut n'est pas écrit) ; `productImageSize()` fournit les dimensions intrinsèques ; `PRODUCT_IMAGE_PLACEHOLDER` centralise le visuel de repli. |
| `frontend/src/components/ProductImage.tsx` | Un seul composant pour les photos produits (accueil, fiche, panier, paiement) : `src` optimisé, `srcSet` si disponible, `width`/`height`, `loading="lazy"`, `decoding="async"`. |
| `public/images/produits/*-{480,960}.webp` | Variantes générées depuis les trois JPEG existants : **264 kB → 21 kB** (480) et **62 kB** (960). Les JPEG d'origine sont conservés. |
| `public/images/logo-{160,320}.webp` | Logo : **150 kB → 4 kB / 10 kB**. |
| Blog, producteurs, ateliers, commandes, en-tête | `width`/`height` + `loading`/`decoding` explicites, image de repli centralisée. |

`frontend/src/utils/productImage.test.ts` (13 tests) vérifie les transformations
Cloudinary, la bascule WebP, l'absence de `srcset` inventé, **et que chaque
fichier annoncé existe réellement dans `public/`**.

> Ce qui n'est pas fait : aucune photo produit supplémentaire n'a été inventée.
> Les familles sans visuel gardent le fond marron uni, comme décidé au lot 3.

---

## 2. P1-22 — URL lisibles

### Ce qui n'allait pas

- Fiches produits en `/product/<uuid>`, articles en `/blog/<uuid>`, dans les
  liens **et** dans le sitemap. Les slugs existaient déjà en base pour les
  produits (`202611280002`) mais n'étaient utilisés nulle part.
- Aucune redirection : changer d'URL maintenant aurait cassé les liens partagés.

### Ce qui est fait

- **API** : `GET /api/products/:id` accepte désormais le **slug** ou
  l'**identifiant** (contrôle de forme UUID ; recherche par slug d'abord). Les
  routes d'écriture (`PUT`/`DELETE`) restent strictement par identifiant.
  Un produit de démonstration n'est jamais servi par cette voie.
- **Articles** : `GET /api/blogs/:id` accepte le slug avec repli sur
  l'identifiant ; la création d'un article calcule le slug **côté serveur**
  (accents retirés), comme pour les produits. Migration additive
  `202612060005_blog_slugs.sql` : colonne `slug`, remplissage des articles
  existants, index unique partiel, contrainte de format, retour arrière
  documenté. Le contrôleur tolère l'absence de la colonne tant qu'elle n'est
  pas appliquée.
- **Front** : `productPath()` / `blogPath()` dans `frontend/src/utils/` —
  le slug est utilisé quand il existe, l'identifiant sinon. **Aucun slug n'est
  calculé dans le navigateur** (le serveur fait autorité, un slug local créerait
  une seconde adresse pour la même fiche). Appliqué aux cartes produits,
  à l'en-tête, à la page Origines, à la liste du journal, aux URL canoniques et
  au JSON-LD.
- **Sitemap** : publie les slugs ; si `blog_posts.slug` n'existe pas encore, il
  retombe sur les identifiants **sans erreur 500** (vérifié par test).
- **SEO API** (`/api/seo/product/:id/schema|meta`) accepte aussi le slug.

---

## 3. P1-23 — Aperçus de partage

Le site est une SPA : les balises Open Graph sont posées par react-helmet-async
après le chargement, donc les robots sociaux ne lisaient que `index.html`.

- `frontend/scripts/prerender.mjs` (nouveau) écrit, après `vite build`, un
  `index.html` par route publique dans `dist/<route>/index.html`, avec
  `<title>`, description, `canonical`, `og:*`, `twitter:*` et, pour les fiches
  produits, un JSON-LD `Product` (prix et disponibilité réels).
- Les pages fixes sont générées même sans API. Les fiches produits et articles
  ne sont générées **que si l'API répond** : sinon on ne produit pas de page
  vide, le site retombe sur le comportement SPA.
- Scripts : `npm run prerender`, `npm run build:prod` (= `vite build` +
  pré-rendu). Le build de vérification reste `npm run build`.
- **Vercel** : la règle de repli finale envoyait *toutes* les URL vers
  `frontend/$1`, ce qui interceptait les fichiers de `dist/` (dont les pages
  pré-rendues) ; elle exclut désormais `/api/*` et renvoie vers
  `frontend/index.html`.

Vérifié ici : le script tourne sur le `dist/` réel (API indisponible dans cet
environnement) et produit **8 pages statiques** avec les bonnes balises. Non
vérifié : le rendu effectif sur Vercel et l'aperçu dans Facebook/WhatsApp.

---

## 4. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, **11 avertissements** (inchangé) |
| Front `npx vitest run` | ✅ **368/368** (22 fichiers), +18 vs lot 4 |
| Front `npx vite build` | ✅ `index-B_V1vqs0.js` **225,71 kB** / 64,28 kB gzip |
| Front `node scripts/prerender.mjs` | ✅ 8 pages générées (API indisponible → aucune fiche produit) |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **232/232** (15 suites), +7 vs lot 4 |

Nouveaux tests : `productImage.test.ts` (13, front) et
`backend/src/tests/seoSlugs.test.ts` (7 : sitemap par slug, repli identifiant,
migration absente, refus d'un slug inconnu, refus des produits démo).

Non vérifié ici : rendu navigateur (Chromium ne démarre pas), aperçus sociaux
réels, comportement Vercel, et les migrations **non appliquées**.

---

## 5. Ordre de déploiement (à faire par vous)

1. `202612060001_order_recipient_and_shipping.sql` (lot 1)
2. `202612060002_product_reviews_moderation.sql` (lot 2)
3. `202612060003_product_legal_details.sql` (lot 4)
4. `202612060004_newsletter_subscribers.sql` (lot 4)
5. `202612060005_blog_slugs.sql` (lot 5) — **avant** de déployer le backend
6. Backend, puis frontend avec `npm run build:prod`

Après déploiement, à contrôler par vous :

- une fiche produit s'ouvre sur `/product/<slug>` et l'ancienne URL
  `/product/<uuid>` fonctionne toujours ;
- `/sitemap.xml` contient des slugs ;
- coller une URL produit dans WhatsApp/Facebook affiche titre et image ;
- les images produits servies par Cloudinary portent `f_auto,q_auto,w_` ;
- les produits sans slug en base continuent d'utiliser leur identifiant
  (aucun lien cassé).

---

## 6. Décisions prises

- **Pas de slug calculé côté navigateur.** Deux sources de slug = deux URL pour
  la même fiche. Le back-office enregistre, le serveur applique.
- **Pas de page pré-rendue si l'API ne répond pas** : mieux vaut la SPA
  actuelle qu'une page vide indexée.
- **Les JPEG d'origine sont conservés** à côté des WebP : le retour arrière ne
  dépend d'aucune conversion.

---

## 7. Reste

- **P1-16** système de design public (182 tailles de texte, 62 rayons).
- **P1-24** marque « Root Products » encore dans les e-mails et l'admin.
- **P1-25** le sélecteur de langue a été retiré (lot 3) ; l'i18n réelle reste à faire.
- **Back-office** : exposer les champs allergènes/conservation/DDM et le slug
  d'article ; aperçu de l'image optimisée avant enregistrement.
- **P2** : historique de statut de commande, analytics sans consommateur, N+1.
- **Données à fournir** : photos des familles, 15 allégations santé (§7),
  coordonnées légales (`company.ts`), numéro WhatsApp.
