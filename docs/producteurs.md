# Producteurs — état actuel et passage futur au multi-vendeurs

## État actuel (v1, en production)

La rubrique publique **« Nos producteurs »** (`/producteurs`,
`/producteurs/:slug`) présente les partenaires validés par ROOT history.
Les données vivent dans un **registre éditorial typé** :
`frontend/src/config/producers.ts` (`publishedProducers`).

- Aucun compte vendeur n'existe ; un producteur publié n'a **aucun droit**
  d'accès à l'administration et ne peut rien modifier.
- Les prix, images, formats et disponibilités affichés sur un portrait sont
  lus **en direct depuis le catalogue réel** (API produits) : seuls les
  identifiants des produits associés (`productIds`) sont dans le registre.
- L'atelier **« Carnets de terroir »** (`/atelier-producteurs`) est une
  collection de démonstration 100 % locale (localStorage) : exemples
  illustrés par des photos (olives, miel/romarin, figues) modifiables, exportables en JSON, jamais publiés ni vendables.
  Mode aperçu lecture seule : `/atelier-producteurs?apercu=1`.
- Le lien « Produit par [nom] · [localité] » sur une fiche produit est
  dérivé du registre (`getProducerByProductId`).
- Sur la carte, aucun produit n'est placé à un point inventé : les
  coordonnées absentes/invalides sont ignorées et le produit reste dans la
  liste par origine.

## Passage futur au multi-vendeurs (non activé — à concevoir avant tout code)

### 1. Profils producteurs enregistrés en base, URL publiques conservées

- Nouvelle table `producers` : `id`, `slug` (unique, stable), `name`,
  `locality`, `specialty`, `history`, `season`, `photo_url`, `photo_alt`,
  `status` (`draft | pending_review | published | suspended`),
  `created_at`, `updated_at`.
- Les URL `/producteurs/:slug` restent inchangées : le registre typé est
  remplacé par une lecture en base, les liens déjà diffusés (Facebook,
  Instagram) continuent de fonctionner.
- Table de liaison `product_producers (product_id, producer_id)` plutôt
  qu'un tableau d'identifiants : intégrité référentielle et requêtes inverses
  fiables (« produits de ce producteur », « producteur de ce produit »).

### 2. Comptes vendeurs sur invitation

- Création de compte uniquement sur invitation de ROOT (pas d'inscription
  publique libre).
- Rôles : `admin` (ROOT), `seller` (producteur), `customer`.
- Un vendeur est lié à **un seul** profil producteur (`producers.owner_user_id`).

### 3. Permissions contrôlées côté serveur

- Chaque requête vendeur est filtrée côté serveur par le propriétaire du
  profil : un vendeur ne peut gérer que **ses propres** produits, stocks et
  commandes (lignes le concernant).
- RLS Supabase + contrôles applicatifs en défense en profondeur ; tests
  d'isolation obligatoires (le vendeur A ne voit pas les données du vendeur B).
- Aucune écriture directe depuis le frontend : tout passe par l'API.

### 4. Validation éditoriale avant publication

- Workflow : `draft` (vendeur) → `pending_review` (soumis) → `published`
  (validé par ROOT) → visible publiquement.
- ROOT peut dépublier (`suspended`) sans supprimer l'historique.
- La photo et le texte publiés sont ceux validés ; le vendeur ne peut pas
  modifier un portrait publié sans nouvelle validation.

### 5. Répartition des lignes d'une commande entre vendeurs

- Chaque ligne de commande porte son `producer_id` (dérivé du produit).
- Une commande multi-vendeurs est **une seule commande client** (un seul
  paiement, une seule confirmation) mais se décompose en **sous-commandes
  par vendeur** pour la préparation, l'expédition et le suivi.
- Le statut affiché au client combine l'état des sous-commandes
  (règles à définir : ex. « en préparation » tant qu'une sous-commande
  n'est pas expédiée).

### 6. Règles explicites à définir avant ouverture

- **Livraison** : frais par vendeur ou mutualisés ? seuil de gratuité global
  ou par vendeur ? qui expédie (vendeur ou ROOT) ?
- **Facturation** : facture unique ROOT ou factures par vendeur ? numérotation ?
- **Commissions** : taux, assiette (TTC/HT), moment du calcul.
- **Retours** : vers quel vendeur retourne le produit ? qui supporte les frais ?
- **Reversements** : délai, seuil minimal, moyen de paiement, relevé vendeur.
- **Litiges / qualité** : procédure de suspension, délais de réponse.

Ces règles sont **juridiques et commerciales** : elles doivent être écrites
et validées par la propriétaire avant tout développement multi-vendeurs.

### 7. Tests avant ouverture

- Commande de test avec **deux vendeurs** (produits des deux, un seul paiement).
- **Remboursement** complet et partiel (une seule ligne, un seul vendeur).
- Annulation avec restock réparti par vendeur.
- Isolation : le vendeur A ne voit ni les produits, ni les commandes, ni les
  revenus du vendeur B (tests automatisés négatifs).
- Validation éditoriale : un portrait non validé n'apparaît jamais publiquement.

## Hors périmètre v1 (volontairement)

- Aucun compte vendeur, aucune inscription publique.
- Aucun paiement d'un produit fictif de l'atelier.
- Aucune synchronisation de l'atelier entre appareils.
