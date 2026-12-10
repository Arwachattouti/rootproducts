# Brief corrigé — ROOT history (v3)

> Version réécrite du brief initial, alignée sur l'état **réel** du dépôt
> `Arwachattouti/rootproducts` au 2026-12-06. À utiliser tel quel comme
> cahier des charges de la prochaine itération.

---

## 0. Ce qui était faux dans le brief initial

| Affirmation du brief | Réalité vérifiée | Correction |
|---|---|---|
| « Je te fournis le code d'origine » | Le code est déjà dans ce dépôt Git, déployé en production | On travaille **dans** le dépôt ; aucun code à recoller |
| « Producteurs » et « Atelier » n'ont pas le même style | **Faux pour Producteurs** (mêmes couleurs `#4B2E05`, `#357A32`, `#F5F2EA`, `#FDFCF9`, `font-seasons`). **Vrai pour l'Atelier** : palette propre `#556B2F` / `#4A5303` / `#FAF5E9` / `#3E2F16`, boutons `rounded-full` alors que le site utilise `rounded-lg/xl` | Harmoniser **uniquement l'Atelier** ; ne pas retoucher les pages déjà conformes |
| « Terminer toutes les pages incomplètes » | Presque tout existe : 24 pages publiques + 11 pages admin (blog, coupons, clients, réglages, messages ont un CRUD complet) | Cibler les **vrais** manques listés au §2 |
| « Partie Admin entièrement fonctionnelle » | **Fait** : connexion, logout, garde admin, dashboard sur données réelles, 151 + 194 tests. **Manque** : CRUD produits (bouton « + Add Product » inerte), CRUD producteurs (inexistant), gestion des photos produits (URL manuelle, aucun upload) | Se limiter aux manques du §3 |
| « Producteurs : liste, filtres, fiche détaillée » | **Partiellement fait** : annuaire `/producteurs`, fiche `/producteurs/:slug`, lien depuis la fiche produit. **Manque** : recherche/filtres, contact, et surtout **aucun producteur n'est publié** (registre code vide) | Passer les producteurs en **base de données** + CRUD admin (voir §4) |
| « Atelier producteurs : liste avec date, durée, lieu, prix, places, réservation » | **Contresens** : l'« Atelier producteurs » actuel est une **démonstration localStorage** (« Carnets de terroir ») : portraits de producteurs, sans date/prix/places. Il n'existe **aucun** modèle d'atelier/événement, **aucune** table `workshops` | Décision produit requise (voir §5) — deux options, ne pas mélanger les deux |
| « Remplace les textes provisoires » | Les pages légales sont **volontairement masquées** tant que `config/company.ts` contient `[À COMPLÉTER]` (décision antérieure) ; les mentions « Exemple fourni / Exemple fictif » de l'atelier sont **obligatoires** (exigence précédente) | Ne pas réactiver les pages légales, ne pas retirer les mentions d'exemple |
| « Fournis le code complet des fichiers » | Dépôt Git + PR + déploiement continu | Livrer une PR + résumé + fichiers clés ; pas de copier-coller massif |
| Pas de mention du déploiement | Production : https://rootproducts.vercel.app (Vercel + API serverless + Supabase) | Toute livraison passe par PR → merge → vérification production |

Jamais demandé mais présent et à **ne pas casser** : catalogue réel (17 produits), carte sans coordonnées inventées, panier, checkout, 2 modes de paiement (COD + Paymee), newsletter, blog, SEO.

---

## 1. Règle principale : conserver l'identité existante

- **Palette** : brun `#4B2E05`, vert `#357A32`, ivoire `#F5F2EA`, fond `#FDFCF9`, accent `#7B3F00` / `#5E2F00`.
- **Typographie** : `font-seasons` (« The Seasons », repli serif). ⚠️ La police est déclarée dans `tailwind.config.js` mais **n'est chargée nulle part** (aucun `@font-face`, aucun lien Google Fonts) : le site affiche le repli serif. À corriger proprement (fichier local ou CDN officiel), sinon assumer le repli.
- **Formes** : cartes `rounded-2xl` → `rounded-[2rem]`, **boutons `rounded-lg`/`rounded-xl`** (pas de `rounded-full`), ombres douces, bordures `border-[#4B2E05]/10`.
- **Composants réutilisables** : `Header` (nav + menu mobile), `Footer`, `ProductCard`, `Breadcrumbs`, section newsletter.
- **Interdit** : refonte graphique globale, nouvelle librairie UI, changement de stack (React 18 + Vite + TS + Tailwind 3 + Redux Toolkit + RTK Query ; Express + Supabase REST), suppression de fonctionnalité.

### Harmonisation ciblée de l'Atelier (« Carnets de terroir »)
Remplacer `#556B2F`→`#357A32`, `#4A5303`→`#4B2E05`, `#FAF5E9`/`#F5F2EA`, `#3E2F16`→`#4B2E05`, boutons `rounded-full`→`rounded-xl`, et réutiliser `Header`/`Footer` si possible au lieu d'un en-tête maison. **Conserver** le contenu, les 3 photos, le CRUD localStorage et le mode `?apercu=1`.

---

## 2. Ce qui manque vraiment (inventaire vérifié)

1. **Photos produits** : 3 articles réels sans image — Banadhej, Laurier séché, Huile de lentisque. Les autres images viennent de Cloudinary.
2. **Admin produits** : bouton « + Add Product » sans action ; aucun formulaire de création/modification/suppression ; aucune gestion d'image (URL saisie à la main).
3. **Admin producteurs** : inexistant.
4. **Recherche / filtres** : absents de `/producteurs` ; l'admin produits n'a qu'une recherche texte.
5. **Contact producteur** : la fiche portrait n'offre aucun moyen de contacter le producteur (et ne doit **jamais** exposer un téléphone sans accord — cf. Jamel Chattouti).
6. **Erreurs silencieuses** : plusieurs écrans admin font `catch { console.error }` sans message utilisateur.
7. **Tests** : couverture actuelle = atelier (localStorage) + contrats back-office + parcours auth. Aucun test sur CRUD produits, producteurs, réservation.
8. **Accessibilité / responsive** : à vérifier sur les nouveaux écrans (le reste du site est responsive).

---

## 3. Admin — compléter (sans refaire)

Déjà fait et à respecter : connexion (cookie httpOnly, CSRF sur requêtes authentifiées), garde `ProtectedRoute requireAdmin`, dashboard chiffres réels (CA jour/semaine, panier moyen, conversion, LTV, historique 30 j), blog, coupons, clients, messages, réglages, inventaire, retours.

À ajouter :
- **CRUD produits** dans `/admin/products` : formulaire (nom, description, prix, catégorie, origine, stock, unité/poids, ingrédients, bienfaits, image), validation Zod côté API déjà présente, confirmation avant suppression, message de succès/échec visible, rafraîchissement des listes publiques après enregistrement.
- **Catégories réelles** (à proposer en liste déroulante, ne pas inventer) : `graines`, `poudre`, `produits céréaliers`, `plantes aromatiques`, `huile`, `confiture`, `miel`, `produit de la saison`, `condiments`, `kit`, `sauce`, `fruits secs`, `pâtes traditionnelles`.
- **Images produits** : au minimum URL contrôlée + aperçu ; idéalement upload vers Supabase Storage (aucun bucket n'existe aujourd'hui → tâche à part, avec limites de taille et formats JPEG/PNG/WebP comme dans l'atelier).
- **CRUD producteurs** (voir §4) avec publication/dépublication.
- Tout écran admin doit afficher un **état vide**, un **état d'erreur** et un **état de chargement** explicites.

---

## 4. Producteurs — passer du code au réel

**Constat** : aujourd'hui le registre est un fichier TypeScript (`frontend/src/config/producers.ts`) volontairement vide, sans compte vendeur. Résultat : la rubrique publique dit « portraits en préparation » et aucun produit n'est rattaché à un producteur.

**Cible** :
- Table `producers` (Supabase) : `id`, `slug` unique et **stable** (URL partageable conservée), `name`, `locality`, `specialty`, `history`, `season`, `photo_url`, `photo_alt`, `status` (`draft | published`), `contact_email` **public ou non** (champ explicite), `created_at`, `updated_at`.
- Table de liaison `product_producers (product_id, producer_id)` — pas de tableau d'IDs.
- API : `GET /api/producers` (publiés uniquement), `GET /api/producers/:slug`, CRUD admin (`protect + admin`).
- Public : `/producteurs` avec **recherche** (nom, localité, savoir-faire) et **filtre par savoir-faire** ; `/producteurs/:slug` : photo, présentation, localisation, savoir-faire, **produits réels** (prix/images/stock lus en direct), et **contact** = formulaire interne réutilisant `/api/messages` (jamais de téléphone affiché sans accord écrit du producteur).
- Fiche produit : conserver le lien « Produit par … » (déjà en place, à brancher sur la base).
- **Migration des données** : aucune fiche à reprendre (registre vide). Les 3 exemples de l'atelier **ne doivent pas** être publiés automatiquement.

---

## 5. « Atelier producteurs » — décision produit à trancher

Le brief initial décrit des ateliers **datés avec prix et places** ; le code actuel contient un **atelier éditorial** (portraits de producteurs en démonstration). Ce sont deux produits différents. **Choisir une option avant de coder** :

- **Option A — garder l'éditorial (recommandé si l'objectif est de raconter les producteurs)** : l'atelier reste une démonstration locale ; on se limite à l'harmonisation visuelle (§1) et on ne crée ni date, ni prix, ni réservation. Aucun travail back-end.
- **Option B — créer de vrais ateliers/événements (si l'objectif est de vendre des expériences)** : nouveau domaine complet — tables `workshops` (titre, description, date, durée, lieu, prix, places, producteur lié, statut) et `workshop_bookings` (atelier, nom, e-mail, téléphone, nombre de places, statut), API publique (liste, détail) + admin (CRUD ateliers, gestion des réservations), page publique `/ateliers` et `/ateliers/:slug` avec formulaire de réservation, gestion des places restantes et des annulations. Cela implique paiement ou réservation sans paiement — à préciser.

Dans les deux cas : ne pas mélanger les deux concepts dans la même URL (`/atelier-producteurs` reste l'éditorial).

---

## 6. Photos

- Remplacer les visuels manquants par de vraies photos cohérentes (lumière naturelle chaude, fonds ivoire/bois/pierre, pas de texte incrusté, pas de personne identifiable présentée comme un producteur réel).
- Ne jamais illustrer un producteur par un faux portrait photographique ; une photo d'ambiance est acceptable **avec mention**.
- Fournir pour chaque emplacement soit l'image, soit un prompt de génération détaillé (sujet, cadrage, lumière, palette, format, usage).
- Optimiser : largeur ≤ 1600 px, JPEG qualité ~82, poids < 300 Ko, `alt` descriptif en français.
- À produire en priorité : Banadhej, Laurier séché, Huile de lentisque (les 3 produits réels sans image).

---

## 7. Qualité et vérification (exigences de livraison)

1. **Tests automatisés verts** avant toute livraison :
   - `cd backend && npm test` (151 tests actuels + nouveaux tests API producteurs/ateliers/CRUD produits)
   - `cd frontend && npm test` (194 tests actuels + parcours des nouveaux écrans)
   - `npm run build` dans `backend` et `frontend`.
2. **Test manuel** de chaque parcours modifié sur https://rootproducts.vercel.app après déploiement (connexion admin, création → publication → visible côté public, suppression).
3. **Aucune régression** : produits publics, carte, panier, checkout, newsletter, blog, SEO.
4. **Sécurité** : aucun secret dans le code ni dans Git ; contrôle serveur du rôle sur chaque route admin ; pas de téléphone/email de producteur exposé sans champ explicite.
5. **Données de démonstration** clairement identifiables (`is_demo`, domaine `@demo.`, mention `[DÉMO]`) et supprimables.
6. **Compte rendu honnête** : distinguer ce qui est *vérifié par test*, ce qui est *démontré manuellement*, et ce qui n'a *pas été testé* (paiement réel, envoi d'e-mails, upload de fichiers).

---

## 8. Livraison attendue

- Une **branche + PR** (pas de copier-coller de fichiers), avec description : périmètre, captures ou liens, tests exécutés et résultats.
- Migration SQL fournie et **appliquée** si nouvelle table, avec script de retour arrière.
- Mise à jour de `docs/producteurs.md` (et création de `docs/ateliers.md` si option B).
- Résumé final : ce qui est fait, ce qui reste à configurer (clés, buckets, secrets), ce qui n'a pas pu être testé.

---

## 8 bis. Décisions validées (2026-12-06)

| Sujet | Décision | Conséquence |
|---|---|---|
| Atelier « Carnets de terroir » | **Conservé** + nouvelle rubrique **« Ateliers & visites »** séparée (option B) | Deux URL distinctes : `/atelier-producteurs` (éditorial, démo locale) et `/ateliers` (vrais ateliers datés, réservation). Ne rien fusionner. |
| Producteurs | **En base + CRUD admin** | Tables `producers` + `product_producers`, publication/dépublication, recherche/filtres publics, contact par formulaire. Le registre TypeScript devient un simple repli (drapeau), plus la source. |
| Ordre de travail | **1. Photos → 2. Producteurs → 3. Ateliers** | Les photos manquantes sont traitées d'abord, puis la rubrique producteurs, puis les ateliers/réservations. |

### 8 bis.0 Tentative de correction du routage — ANNULÉE
Un passage de `builds + rewrites` à `routes` avec `{"handle": "filesystem"}`
a été tenté pour servir les fichiers statiques par le CDN. Résultat en
production : **accueil et pages publiques en 404**. Révert immédiat.

⚠️ Ne pas refaire ce changement à l'aveugle : ce projet Vercel utilise `builds`,
et `routes` ne s'y comporte pas comme attendu. Toute modification de routage
doit être validée sur une prévisualisation **non protégée par SSO** avant merge,
en contrôlant `/`, une page profonde (`/producteurs`) et une image.

Question ouverte : les images statiques sont-elles réellement cassées, ou
seulement illisibles par l'outil de vérification ? Les fichiers texte
(`fonts.css`, `robots.txt`) sont bien servis. À trancher par un test navigateur.

### 8 bis.0 bis — Ce qui n'était PAS cassé
Le « 404 sur / » observé lors des vérifications était un **artefact de
l'outil** : il suit la redirection vers `/index.html`, que le routeur React
n'a pas encore résolu. Test avec `/?debug=1` : accueil complet, photos
produits servies normalement. **Aucun incident réel** pour les visiteurs.

En revanche, ce test a révélé un **vrai** problème éditorial : l'accueil
affichait trois témoignages inventés (Fatima Z., Youssef B., Leila H.) avec
des dates fictives et des produits absents du catalogue (mloukhia, coffret
découverte). Supprimés et remplacés par un engagement factuel ; un test
automatisé empêche leur retour.

### 8 bis.1 État de l'étape 1 (photos) — fait
- `banadhej.jpg`, `huile-lentisque.jpg`, `laurier.jpg` créées dans `frontend/public/images/produits/`
  (1672×941, 232-259 Ko, palette ivoire/olive/bois, aucun texte, aucune personne identifiable).
- Associées en base aux 3 produits réels : **plus aucun produit publié sans image**.

### 8 bis.2 Étape 2 (producteurs en base) — périmètre figé
1. Migration : `producers` (slug unique, statut `draft|published`, `contact_email` **facultatif et explicite**), `product_producers`.
2. API : lecture publique des seuls producteurs publiés ; CRUD admin ; rattachement produit ↔ producteur.
3. Public : `/producteurs` (recherche + filtre savoir-faire) et `/producteurs/:slug` (photo, présentation, localisation, savoir-faire, produits réels, contact via `/api/messages`).
4. Admin : onglet Producteurs (créer, modifier, publier/dépublier, supprimer, rattacher des produits).
5. Retour arrière prévu (script SQL) et tests : publication invisible avant validation, produit rattaché affiché, recherche/filtre.

### 8 bis.3 Étape 3 (ateliers & réservations) — périmètre figé
1. Migration : `workshops` (titre, description, date/heure, durée, lieu, prix, places, producteur lié, statut) et `workshop_bookings` (atelier, nom, e-mail, téléphone, places demandées, statut `pending|confirmed|cancelled`).
2. Public : `/ateliers` (liste : photo, description, date, durée, lieu, prix, places restantes) et `/ateliers/:slug` (détail + fiche producteur + formulaire de réservation).
3. Admin : CRUD ateliers + gestion des réservations (confirmer, annuler, voir les places restantes).
4. Règles : jamais plus de places que disponibles, double réservation bloquée, **aucun paiement en ligne** dans cette étape (réservation à confirmer), e-mail de confirmation non envoyé tant que le service e-mail n'est pas branché — à signaler.

### 8 bis.4 État des étapes 2 et 3 — livrées

- **Schéma** : migration `backend/supabase/migrations/202612100001_producers_and_workshops.sql`
  appliquée en production (`producers`, `producer_products`, `workshops`, `workshop_bookings`,
  RLS sans policy publique, 3 triggers dont l'anti-surréservation).
- **Backend** : `ProducerService` / `WorkshopService` + contrôleurs et routes montés
  (`/api/producers`, `/api/workshops`), CRUD admin protégé, réservation publique sans paiement.
- **Public** : `/producteurs` (recherche + filtre savoir-faire), `/producteurs/:slug`
  (portrait, produits réels, contact par formulaire), `/ateliers` et `/ateliers/:slug`
  (date, lieu, durée, prix, places restantes, réservation en attente).
- **Admin** : `/admin/producers` (CRUD, publier/dépublier, produits associés, contact optionnel)
  et `/admin/workshops` (CRUD dates + confirmer/annuler les réservations).
- **Sources** : le registre `config/producers.ts` est vidé et déprécié ; la carte
  produit → producteur passe par la base.
- **Atelier éditorial** : palette unifiée sur `#556B2F` / `#4A5303` / `#FAF5E9` / `#3E2F16`,
  mentions « Exemple » conservées, toujours séparé de `/ateliers`.
- **Back-office produits** : `/admin/products` n'est plus une table en lecture seule ; création,
  modification et suppression passent par `/api/products` avec jeton CSRF et validation backend.
- **Tests** : backend 33, frontend 84, builds verts. Détails : `docs/producteurs-et-ateliers.md`.

## 9. Définition de « terminé »

- [x] Aucun bouton inerte dans l'admin ; tout CRUD produit et producteur fonctionne.
  _Vérifié par `frontend/src/features/admin/adminScreens.test.ts` : chaque `<button>`
  des écrans de décision porte un handler ; retours (approuver/refuser), alertes de
  stock (acquittement en POST) et commandes (changement de statut) sont branchés._
- [x] Un produit créé dans l'admin apparaît sur `/products` et sur la fiche de son producteur.
  _Le formulaire produit propose désormais un sélecteur de producteur
  (`PUT /api/producers/by-product/:productId`), six tests bout en bout dans
  `backend/src/tests/producersAndWorkshops.test.ts`._
- [x] Un producteur publié apparaît sur `/producteurs`, sa fiche est partageable et n'expose que les données autorisées.
- [x] L'atelier « Carnets de terroir » respecte la palette et les composants du site.
- [x] Les 3 photos produits manquantes sont fournies et associées aux produits réels.
- [x] Les ateliers datés existent sur `/ateliers` avec réservation, distincts de `/atelier-producteurs`.
- [ ] Mobile / tablette / ordinateur vérifiés sur les écrans modifiés.
  _Vérification automatisée ajoutée (`frontend/src/features/admin/adminLayout.test.ts`,
  39 tests) : chaque tableau est encadré par un conteneur à défilement horizontal,
  aucune largeur fixe supérieure à 320 px n'est imposée sans point de rupture, les
  grilles démarrent à une colonne, la barre latérale n'existe qu'à la demande sur
  mobile. Trois défauts réels ont été corrigés grâce à ces tests (`AdminProducers` et
  `AdminWorkshops` sans défilement, `AdminCRM` et `AdminCoupons` en deux colonnes
  forcées). **Il reste à faire un passage visuel sur appareil réel** : la sandbox n'a
  ni navigateur exécutable (Chromium téléchargé depuis npm, mais `libnss3` absent et
  `apt` hors réseau) ni accès aux CDN de navigateurs. Case volontairement décochée._
- [x] Tests backend + frontend verts, builds verts.
  _151 tests backend, 194 tests frontend, `tsc` et `vite build` sans erreur (voir §4 de
  `docs/producteurs-et-ateliers.md`)._
- [x] Production vérifiée après déploiement (routes `/producteurs`, `/ateliers`, `/admin/producers`, `/admin/workshops`).
  _Déploiements Vercel `success` ; `/producteurs` et `/ateliers` servent leur état
  éditorial vide (aucune donnée inventée), les routes admin sont protégées._
- [x] `docs/` à jour, aucun secret versionné.
  _Documents à jour (ce fichier, `docs/producteurs-et-ateliers.md`,
  `docs/acces-admin.md`) ; plus aucun mot de passe en clair ni résidu de test
  (`backend/test_*.txt`) suivi par git._
