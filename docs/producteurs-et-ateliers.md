# Producteurs & ateliers datés — mode d'emploi

Documentation de livraison pour la rubrique « Nos producteurs » (base de données)
et la rubrique « Ateliers & visites » (ateliers datés avec réservation).
L'atelier éditorial **« Carnets de terroir »** (`/atelier-producteurs`) reste une
démonstration locale, séparée : rien n'y est publié.

---

## 1. Producteurs partenaires

### URLs publiques

| URL | Rôle |
| --- | --- |
| `/producteurs` | Annuaire : recherche libre (nom, localité, savoir-faire) + filtre par savoir-faire. |
| `/producteurs/:slug` | Portrait : photo, présentation, localisation, savoir-faire, produits réels du catalogue, formulaire de contact. |

Seuls les producteurs au statut `published` sortent de l'API publique.
Un brouillon n'est visible ni dans l'annuaire, ni par URL directe.

### Administration — `/admin/producers`

- **Créer / modifier** : nom, localité (commune + gouvernorat, jamais d'adresse
  précise), savoir-faire, histoire, saison, photo, ordre d'affichage, slug.
- **Publier / dépublier** : bascule le statut sans rien supprimer. Un producteur
  dépublié disparaît immédiatement du site public.
- **Produits associés** : cases à cocher sur le catalogue réel. Le prix, l'image
  et le stock restent ceux du produit : rien n'est recopié dans la fiche
  producteur (`producer_products` ne contient que des identifiants).
- **Contact** : l'e-mail est facultatif. Il n'est renvoyé par l'API que si la case
  « afficher cet e-mail » est cochée ; le formulaire public passe par
  `/api/messages` et ne révèle jamais d'adresse par défaut.

### API

| Méthode | Route | Accès |
| --- | --- | --- |
| GET | `/api/producers` | Public — publiés uniquement |
| GET | `/api/producers/:slug` | Public — 404 si brouillon/inexistant |
| GET | `/api/producers/by-product/:productId` | Public — lien « Produit par … » |
| GET | `/api/producers/admin/all` | Admin — tout, brouillons inclus |
| POST | `/api/producers` | Admin |
| PUT | `/api/producers/:id` | Admin |
| DELETE | `/api/producers/:id` | Admin |

---

## 2. Ateliers & visites (ateliers datés)

### URLs publiques

| URL | Rôle |
| --- | --- |
| `/ateliers` | Calendrier : ateliers à venir (les passés sont masqués par défaut), places restantes, prix. |
| `/ateliers/:slug` | Fiche + formulaire de réservation (nom, e-mail, téléphone facultatif, places, message). |

Un slug inconnu (ou dépublié) renvoie un écran « introuvable » en `noindex`,
distinct d'une panne passagère (« indisponible », avec bouton Réessayer).

**Aucun paiement en ligne.** Une demande part en statut `pending` ; ROOT history
confirme ou annule depuis l'administration. Le règlement se fait sur place.

### Administration — `/admin/workshops`

- Créer / modifier une date : titre, date et heure, lieu, capacité, durée, prix
  (0 = gratuit), producteur associé, résumé, déroulé, photo, slug, statut.
- **Réservations** : liste filtrable (en attente / confirmées / annulées) avec
  nom, e-mail, téléphone, places et message ; boutons **Confirmer**, **Annuler**,
  **Remettre en attente**.

### Garde-fous (testés en base et en unitaire)

- Impossible de dépasser la capacité : refus `NOT_ENOUGH_SEATS` (409) côté API,
  erreur `23514` côté PostgreSQL via `workshop_bookings_guard_seats`.
- Impossible de réduire la capacité sous les places déjà prises
  (`CAPACITY_BELOW_BOOKINGS`, trigger `workshops_guard_capacity`).
- Une annulation libère les places ; une réactivation revérifie la capacité.
- Un atelier passé, non publié ou annulé n'accepte aucune réservation.
- La réduction de capacité est de nouveau possible une fois les places libérées.

### API

| Méthode | Route | Accès |
| --- | --- | --- |
| GET | `/api/workshops` | Public — publiés |
| GET | `/api/workshops/:slug` | Public — 404 si non publié |
| POST | `/api/workshops/:slug/bookings` | Public — réservation (1 à 10 places) |
| GET | `/api/workshops/admin/all` | Admin |
| GET | `/api/workshops/admin/bookings?workshopId=` | Admin |
| PATCH | `/api/workshops/admin/bookings/:id` | Admin — `pending`/`confirmed`/`cancelled` |
| POST / PUT / DELETE | `/api/workshops[/:id]` | Admin |

---

## 2 bis. Catalogue produits (`/admin/products`)

L'écran pilote directement `/api/products` (POST / PUT / DELETE) :

- champs alignés sur `backend/src/validations/ProductValidation.ts` : nom, prix
  (TND), description, images (une URL par ligne → tableau), catégorie, stock,
  poids/format, ingrédients, bienfaits, origine, référence ;
- une fiche sans image ou sans description valide est refusée, avec le message
  exact renvoyé par l'API ;
- les produits démo (`is_demo`) restent invisibles côté public et hors de cet
  écran ; cet écran ne pilote que le catalogue réellement vendu ;
- les écritures passent par `frontend/src/utils/csrf.ts` : dès qu'un cookie de
  session existe, le jeton CSRF (`/api/csrf-token` + en-tête `x-csrf-token`)
  est ajouté, sinon l'API répondrait 403.

## 3. Base de données

Migration versionnée : `backend/supabase/migrations/202612100001_producers_and_workshops.sql`
(déjà appliquée en production sur le projet Supabase `kpboobxievokmvqmnkwi`).

Tables : `producers`, `producer_products`, `workshops`, `workshop_bookings`.
RLS activée sans policy publique : seul le service backend (clé secrète) accède
aux données ; le navigateur passe par l'API.

### Retour arrière (script manuel)

En cas de besoin, exécuter dans l'éditeur SQL Supabase :

```sql
-- 1. Vérifier ce qui disparaîtrait
SELECT count(*) FROM producers;
SELECT count(*) FROM workshops;
SELECT count(*) FROM workshop_bookings;

-- 2. Supprimer les triggers puis les tables (les dépendances suivent)
DROP TRIGGER IF EXISTS workshop_bookings_guard_seats ON workshop_bookings;
DROP TRIGGER IF EXISTS workshops_guard_capacity ON workshops;
DROP TRIGGER IF EXISTS producers_touch_updated_at ON producers;
DROP TRIGGER IF EXISTS workshops_touch_updated_at ON workshops;
DROP TRIGGER IF EXISTS workshop_bookings_touch_updated_at ON workshop_bookings;

DROP TABLE IF EXISTS workshop_bookings;
DROP TABLE IF EXISTS producer_products;
DROP TABLE IF EXISTS workshops;
DROP TABLE IF EXISTS producers;
```

Le code peut ensuite être reverté (`git revert`) : les pages publiques
`/producteurs`, `/producteurs/:slug`, `/ateliers`, `/ateliers/:slug` renvoient
alors leur état « en préparation » ou « introuvable », sans erreur serveur.

---

## 4. Tests

| Commande | Portée |
| --- | --- |
| `npm --prefix backend test` | 151 tests : API (producteurs, ateliers, catalogue, commandes, tableau de bord, retours), contrats d'URL et cohérence avec le schéma SQL |
| `npm --prefix frontend test` | 194 tests : contrats back-office, navigation, mise en page, formatage, rendu |
| `npm --prefix backend run build` / `npm --prefix frontend run build` | Compilation TypeScript + build Vite |

`frontend/src/pages/utilisateur/ProducersWorkshops.test.tsx` rend les rubriques
publiques avec un jeu de données simulé (deux producteurs, un atelier à venir,
un atelier passé, un complet) : recherche, filtre par savoir-faire, places
restantes, masquage des ateliers passés et états vides sont ainsi couverts sans
réseau ni fiche fictive publiée.

Garde-fous notables : `frontend/src/features/producteurs/producersContracts.test.ts`
empêche de rebrancher le registre TypeScript comme source des portraits, et
`backend/src/tests/producersAndWorkshops.test.ts` couvre publication, contact
privé, capacités et réservations.

**Parcours catalogue → fiche producteur** (couvert par six tests backend dans
`producersAndWorkshops.test.ts`) : un produit créé dans `/admin/products` peut
être rattaché à un producteur directement dans sa fiche, via
`PUT /api/producers/by-product/:productId` avec `{ "producerId": "<id>" }`
(ou `null` pour détacher). Le produit apparaît alors sur `/producteurs/:slug`
si le producteur est publié, et la fiche produit affiche « Produit par … ».
La route est déclarée avant `/:slug` et exige une session administrateur.

Les écrans du back-office sont verrouillés par
`frontend/src/features/admin/adminScreens.test.ts` : aucun bouton sans handler,
un état de chargement / d'erreur / vide par écran, un seul layout par page, et
**parité routes ↔ menu** (chaque route enfant de `/admin` est atteignable depuis
la barre latérale ; aucun lien du menu ne pointe vers une page supprimée —
c'est ce qui a révélé `/admin/inventory` et `/admin/returns` inaccessibles).
`backend/src/tests/adminOrdersFilters.test.ts` vérifie que
`GET /api/orders?status=&search=` filtre et pagine côté serveur.

**Mise en page** : `frontend/src/features/admin/adminLayout.test.ts` (39 tests) vérifie,
faute de navigateur exécutable dans l'environnement de développement, les causes classiques
de casse responsive : tableau large sans conteneur `overflow-x-auto`, largeur fixe en pixels
non conditionnée, grille à plusieurs colonnes sur téléphone, barre latérale non repliable.
Trois défauts réels y ont été trouvés et corrigés.

**Catalogue** : `backend/src/tests/productCatalog.test.ts` (12 tests) verrouille ce que
l'admin enregistre réellement — slug généré, `isDemo` forcé à `false`, **SKU conservé**
(il était silencieusement supprimé par le schéma de validation), produit visible dans la
boutique juste après création, fiche consultable par slug, suppression, et absence de
perte de champs lors d'une modification.

---

## 5. Limites assumées

- **Pas d'e-mail automatique** de confirmation : le service d'envoi n'existe pas
  dans la pile actuelle. La confirmation est manuelle depuis l'administration.
- **Pas de paiement en ligne** pour les ateliers (décision propriétaire).
- Les pages légales restent masquées tant que `frontend/src/config/company.ts`
  contient `[À COMPLÉTER]`.

## 6. Ce qu'il reste à fournir par le propriétaire

Ces éléments ne peuvent pas être inventés (raison sociale, immatriculation, adresse
du siège, hébergeur, médiateur de la consommation, zones et frais de livraison).
Ils sont regroupés dans **un seul fichier**, `frontend/src/config/company.ts` :
tant qu'une valeur vaut `[À COMPLÉTER]`, la page qui en dépend (mentions légales,
CGV, livraison et retours) reste masquée et le lien correspondant n'est pas
affiché — aucun texte juridique faux n'est donc publié.

Pour activer les pages légales : remplacer les 18 valeurs du fichier, puis réactiver
leurs routes dans `frontend/src/routes/AppRouter.tsx` (les composants `Legal`,
`Privacy`, `Terms`, `FAQ` et `DeliveryReturns` sont déjà écrits, simplement non
montés ; leurs imports et leurs routes sont regroupés en commentaire à l'endroit
prévu).
