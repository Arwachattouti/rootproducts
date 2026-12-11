# Lot 3 — Navigation, catégories et accessibilité (P1)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : découverte du catalogue, en-tête/pied de page, contrastes, focus, bundle.

---

## 1. Le problème constaté (audit du 6 décembre 2026)

| Constat | Preuve avant correction |
| --- | --- |
| **3 familles du menu ne renvoyaient aucun produit** | `Header.tsx` envoyait « Céréales » vers `grains`, « Produits de saison » vers `saison`, « Divers » vers `divers` : aucune de ces valeurs n'existe en base |
| **10 produits sur 17 inatteignables par le menu** | `plantes aromatiques`, `produits céréaliers`, `pâtes traditionnelles`, `kit`, `fruits secs`, `produit de la saison`, `graines` absents des entrées |
| **Trois listes de catégories différentes** | en-tête, accueil (3 blocs) et boutique (6 blocs) chacune sa propre liste, avec des encodages d'URL différents (`join('%2C')` vs `join(',')` vs `?_=date`) |
| **Cartes de catégories non cliquables** | `Home.tsx` : des `<div>`, aucun lien |
| **H1 sans objet** | « L'excellence de la tradition tunisienne » ; CTA « Découvrir » |
| **Carrousel sans contrôle** | défilement auto 3 s sur mobile, sans pause, sans flèches, `prefers-reduced-motion` absent du front (0 occurrence) |
| **Tri inaccessible sur mobile** | `<select>` de tri en `hidden lg:block` |
| **Recherche qui « devine »** | `Header.tsx` : premier produit dont le nom contient le mot → navigation directe, sans voir les autres résultats |
| **Menus au survol seulement** | `group-hover` sans `aria-expanded`, sans focus, inutilisable au clavier |
| **Pas de lien d'évitement** | `<main>` sans `id`, 0 « Aller au contenu » |
| **Contrastes sous AA** | `text-gray-400` 2,54:1, `text-gray-300` 1,47:1, étoiles `#FACC15` 1,53:1, `#4B2E05/50` 2,88:1 |
| **55 `outline-none` sans anneau** | focus clavier invisible |
| **`/atelier-producteurs` indexable** | page de démonstration liée depuis 2 pages, présente au sitemap backend |
| **Sélecteur de langue trompeur** | 6 langues proposées, aucune traduction réelle ; le HOC envoyait chaque nœud de texte à `api.mymemory.translated.net` |
| **Bundle monolithique** | 586 kB (149 kB gzip) : toutes les pages publiques importées statiquement |
| **Marque incohérente** | « Root Products » dans les données structurées et titres SEO vs « ROOT history » partout ailleurs |

---

## 2. Ce qui a été livré

### 2.1 Une seule source de familles — `src/utils/productFamilies.ts` *(nouveau)*

6 familles + « Toute la collection », couvrant **les 13 catégories réelles** et donc **100 % du catalogue** :

| Famille | Catégories couvertes |
| --- | --- |
| Épices & condiments | `condiments`, `sauce`, `poudre` |
| Huiles & miels | `huile`, `miel` |
| Douceurs & confitures | `confiture` |
| Céréales & pâtes | `graines`, `pâtes traditionnelles`, `produits céréaliers` |
| Plantes & infusions | `plantes aromatiques`, `kit` |
| Fruits secs & saison | `fruits secs`, `produit de la saison` |

- consommée par l'**en-tête** (desktop + tiroir mobile), l'**accueil** et la **boutique** : plus de divergence possible ;
- `familyHref()` centralise l'encodage d'URL (`/products?category=epices`) ;
- `productsInFamilyId()` **accepte encore les anciennes URLs** (`?category=condiments,sauce,poudre`) : les liens partagés ou en cache continuent de fonctionner ;
- test dédié `src/utils/productFamilies.test.ts` (12 tests) : couverture des 13 catégories, absence des valeurs fantômes, aucune famille vide, compatibilité des anciennes URLs.

### 2.2 En-tête (`Header.tsx`)

- « Nos produits » : **vrai menu accessible** — `<button aria-expanded aria-controls>`, ouverture au clic **et** au survol, fermeture sur `Échap` et clic extérieur, liens réels (plus de `navigate()` calculé).
- **Recherche avec suggestions** (desktop et mobile) : liste des produits correspondants, puis « Voir tous les résultats » vers la boutique filtrée. Fin du clic deviné.
- **Menu compte** : `aria-expanded`, `aria-controls`, fermeture sur `Échap` / clic extérieur, libellé accessible.
- **Burger** : `aria-expanded`, `aria-controls`, libellé « Ouvrir/Fermer le menu ».
- **Tiroir mobile** : `role="dialog"`, `aria-modal`, accordéon « Nos produits » avec `aria-expanded`/`aria-controls`, liens familles.
- **Sélecteur de langue retiré** (avec le HOC `withAutoTranslation` et le contexte de traduction) : il ne traduisait rien durablement et envoyait le texte du site à un tiers.
- Navigation : « Notre histoire » entre dans l'en-tête, « Contact » en sort (il vit dans la colonne Aide du pied de page).

### 2.3 Accueil (`Home.tsx`)

- **H1 explicite** : « Épices, huiles, miels et douceurs du terroir tunisien » ; sous-titre factuel ; CTA « Voir la boutique ».
- **Cartes de catégories cliquables** : 6 familles (`Link` réels) au lieu de 3 blocs décoratifs, avec description et « Voir la famille ». Les visuels existants sont conservés ; les familles sans visuel reçoivent un fond marron uni (aucune image inventée).
- Titre de section : « Nos familles de produits ».

### 2.4 Boutique (`Products.tsx`)

- filtre de catégorie **par identifiant de famille** via la source unique ;
- **tri accessible sur mobile** (`Trier` + `select` étiqueté) au lieu de `hidden lg:block` ;
- **récapitulatif des filtres actifs** en pastilles supprimables + « Tout effacer » ;
- **compteur annoncé** (`role="status" aria-live="polite"`) ;
- **filtre « En promotion » retiré** : aucun produit n'a d'`originalPrice`, il ne pouvait que vider la page ;
- **bug corrigé** : `searchTerm` manquait dans les dépendances du `useMemo` — taper une recherche ne recalculait pas la grille ;
- la recherche est conservée lors d'un changement de famille (avant, elle était écrasée).

### 2.5 Carrousel (`FeaturedProductsCarousel.tsx`) — P1-5

Défilement automatique encadré : **bouton pause/reprise**, **flèches précédent/suivant**, **arrêt au survol et au focus**, **désactivation totale si `prefers-reduced-motion: reduce`**, région nommée pour les lecteurs d'écran.

### 2.6 Contrastes et focus

- `text-gray-300` / `text-gray-400` en texte → **`gray-500`** (4,83:1 sur blanc) dans toutes les pages publiques et composants partagés ;
- `text-[#4B2E05]/45|50|55|60` → **`/70`** (4,69:1 sur crème) ;
- étoiles : `#FACC15` (1,53:1) → **`#A34A06`** (5,93:1 sur blanc, 5,30:1 sur crème) ;
- **anneau de focus global** `:focus-visible` (olive, 2 px, offset) dans `index.css` ;
- **`prefers-reduced-motion` global** (aucune occurrence n'existait) ;
- **lien « Aller au contenu »** en premier élément focusable + `<main id="contenu" tabIndex={-1}>`.

> Les contrastes ne sont pas déclarés « corrigés » sur parole : `src/utils/contrast.test.ts` (16 tests) **recalcule les rapports WCAG** depuis les codes hexadécimaux (en confirmant les mesures de l'audit) puis vérifie que les classes fautives ne sont plus utilisées en texte dans 12 pages/composants.

### 2.7 Référencement et contenu de démonstration

- `/atelier-producteurs` : **plus liée** depuis `/producteurs` ni `/ateliers`, **retirée du plan du site**, **`noindex, nofollow`**, **retirée du sitemap backend**. La route reste accessible par URL directe pour l'équipe.
- **Marque unifiée** : `backend/src/config/brand.ts` (`BRAND_NAME = 'ROOT history'`) remplace « Root Products » dans `SeoService` et `SeoController`.
- Pied de page recomposé en **5 colonnes** : Contact · **Boutique** (les 6 familles) · **Aide** (FAQ, livraison et retours, suivi, contact, ateliers, journal, plan du site) · Réseaux · Informations. Le texte « Rejoignez notre communauté » n'apparaît que si un réseau est réellement renseigné.

### 2.8 Performance — P1-20

Découpage du routeur : seuls **Accueil, Boutique et Fiche produit** (le parcours d'achat) sont chargés d'emblée ; tout le reste (panier, tunnel, compte, carte/Leaflet, journal, producteurs, ateliers, pages légales, authentification, 404) passe en `lazy` avec un repli unique.

| Mesure | Avant (lot 2) | Après (lot 3) |
| --- | --- | --- |
| `index-*.js` | **611,15 kB** (156,21 kB gzip) | **221,84 kB** (62,81 kB gzip) |
| Carte Leaflet | dans le chunk initial | chunk séparé `MapView` (156,48 kB) |
| Gain | — | **−389 kB (−93,4 kB gzip), −64 %** |

---

## 3. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ **0 erreur, 11 avertissements** (15 au lot 2 : les 4 warnings de dépendances de `Products.tsx` ont disparu avec le bug corrigé) |
| Front `npx vitest run` | ✅ **320/320** tests (17 fichiers), +29 vs lot 2 |
| Front `npx vite build` | ✅ `index-*.js` **221,84 kB** / 62,81 kB gzip |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **216/216** tests (13 suites), +4 vs lot 2 |

Nouveaux tests : `src/utils/productFamilies.test.ts` (12), `src/utils/contrast.test.ts` (16), contrat P1-8 dans `producersContracts.test.ts`, 2 tests SEO/plan du site côté backend.

Ce qui n'est **pas** vérifié ici : le rendu navigateur (Chromium ne démarre pas dans cet environnement), le rendu réel des menus au clavier, et le ressenti visuel des cartes de familles (3 familles n'ont pas de photo). Les tests couvrent la logique, les contrats de fichiers et les calculs de contraste, pas l'aspect.

---

## 4. Points à valider par vous

1. **Familles sans visuel** : « Céréales & pâtes », « Plantes & infusions » et « Fruits secs & saison » s'affichent sur fond marron uni. Envoyer 3 photos et je les branche (aucune image inventée n'a été générée).
2. **Photos de familles existantes** : les 3 visuels Cloudinary réutilisés viennent de l'ancien accueil — vérifier qu'ils correspondent bien aux familles (ils n'ont pas été changés).
3. **« Contact » hors de l'en-tête** : décision d'encombrement de l'audit §5. Il reste dans la colonne Aide du pied de page et sur `/contact`.
4. **Réseaux sociaux** : aucun lien n'est renseigné dans `config/company.ts`, le pied de page l'annonce honnêtement. À compléter le jour où les comptes existent.

---

## 5. Ce qui reste dans le lot 4 (P1 restants)

- **P1-7** fiche produit : prix au kg/litre, « Bienfaits » → « À savoir », colonnes `allergens` / `storage` / `best_before`, remplacement de l'`alert()`.
- **P1-9** carte : geocoder les 7 origines ou masquer la carte (aujourd'hui tous les produits au même point).
- **P1-10** ateliers : badge « complet » sur les cartes.
- **P1-11** compte client : carnet d'adresses, « Commander à nouveau », demande de retour.
- **P1-12** newsletter : désinscription réelle (promesse actuelle non tenue, obligation légale).
- **P1-13** WhatsApp (seulement si un numéro est fourni).
- **P1-16** système de design public (182 tailles de texte, 62 rayons arbitraires).
- **P1-21** images (Cloudinary `f_auto,q_auto,w_`, `width`/`height`).
- **P1-22** URLs par slug au lieu d'UUID.
- **P1-23** pré-rendu pour les aperçus de partage.
- **P2** back-office (historique de statut, analytics sans consommateur, N+1 sur les commandes).
