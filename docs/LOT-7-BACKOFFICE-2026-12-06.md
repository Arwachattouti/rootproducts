# Lot 7 — Back-office : paniers réels, alertes honnêtes, détail exploitable (P2)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : P2-1, P2-2, P2-6, P2-7.

---

## 1. P2-1 — « Mouvement clients » alimenté par de vraies données

### Constat

L'onglet lisait `stats.abandonedCarts` et `stats.undecidedCustomers`. Les deux
champs étaient déclarés dans `frontend/src/types/index.ts` mais **aucune route
ne les renvoyait**. Résultat : deux listes toujours vides, dont l'une affichait
« Zéro panier abandonné récent » — un faux négatif permanent qui laissait croire
que tout allait bien.

### Correction

`GET /api/orders/stats` renvoie désormais **`openCarts`** : les paniers
réellement en cours, lus dans la table `carts` (qui existait déjà, avec
`updated_at`) :

| Champ | Contenu |
| --- | --- |
| `id`, `userId`, `updatedAt` | identité du panier |
| `itemCount` | somme des quantités |
| `total` | prix recalculé depuis le **catalogue** (un panier ne stocke aucun prix) |
| `user` | prénom, nom, e-mail, téléphone — ou `null` si le compte a été supprimé |

Les paniers vides sont écartés, la liste est bornée à 20 lignes et triée par
activité décroissante. L'écran les affiche avec un repère ambre au-delà de 24 h
sans mouvement.

`undecidedCustomers` est **retiré** du contrat : aucune source de données n'a
jamais existé pour le calculer (« a vu >2 fois un produit »), et
l'inventer aurait reproduit exactement le problème d'origine.

Le second panneau présente désormais les **commandes à confirmer** (statut
`pending`), qui sont une information réelle.

---

## 2. P2-2 — Alertes renommées et recalculées

| Avant | Après |
| --- | --- |
| `highAbandonment` = plus de 50 % des commandes sont `pending`, affiché sous « plus de 5 paniers abandonnés sur la dernière heure » | **`highPendingOrders`** : plus de la moitié des commandes en attente **et** au moins 3 commandes. Libellé : « N commandes attendent une confirmation ». |
| — (aucune donnée de panier) | **`highAbandonment`** : au moins 3 paniers en cours sans mouvement depuis **24 h**. Libellé : « Plusieurs paniers en cours n'ont pas bougé depuis 24 h ». |

Les deux indicateurs viennent maintenant de la table correspondante, et le
message dit exactement ce qui est compté.

---

## 3. P2-6 — Détail de commande exploitable

La modale n'affichait que le nom du client, le statut, le montant, le suivi et
les articles. Le téléphone (« celui que le livreur appelle »), l'adresse et le
mode de paiement existaient en base mais n'étaient **ni typés ni affichés**.

Ajoutés : téléphone du destinataire (avec repli sur l'adresse de livraison),
mode de paiement (« À la livraison » / « En ligne (Paymee) ») et adresse
complète (destinataire, rue, code postal, ville, gouvernorat, pays). Quand
l'adresse n'est pas enregistrée, l'écran l'écrit au lieu d'afficher un vide.

---

## 4. P2-7 — Fin du N+1 sur la liste des commandes

`getAllOrders` chargeait jusqu'à 1 000 commandes puis résolvait **un compte par
commande** (`selectOne` dans une boucle) : 20 allers-retours base pour une page
de 20 lignes, et 1 000 pour une recherche.

- Ajout de l'opérateur `in` à la couche REST (`selectRows`), qui produit
  `id=in.(a,b,c)` attendu par PostgREST.
- `populateUsers` fait désormais **une seule requête** pour tous les comptes de
  la page, puis associe en mémoire.

Reste à faire sur ce point (non traité ici, car il demande un changement de
contrat) : la pagination est encore calculée en mémoire sur les 1 000 premières
commandes. Au-delà, il faudra passer `limit`/`offset` et `count=exact` à
PostgREST, ce qui suppose que le filtre de recherche porte sur des colonnes
SQL (et non sur le compte joint).

---

## 5. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, 11 avertissements (inchangé) |
| Front `npx vitest run` | ✅ **368/368** |
| Front `npx vite build` | ✅ `index-BoOpkMgw.js` **224,70 kB** / 64,20 kB gzip |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **237/237** (15 suites, +5) |

Nouveaux tests (back) : paniers réels calculés depuis `carts`, paniers vides
écartés, alerte **paniers** distincte de l'alerte **commandes en attente**,
résolution groupée des comptes (opérateur `in`) dans les filtres de commandes.

Non vérifié ici : rendu navigateur du tableau de bord (Chromium ne démarre pas),
et le comportement sur une base contenant réellement des paniers — la table
`carts` n'a pas de données en production aujourd'hui.

---

## 6. Décisions prises

- **Supprimer plutôt que simuler.** « Clients indécis » n'avait aucune source :
  le champ est retiré du contrat au lieu d'être alimenté par une heuristique
  inventée.
- **Un libellé par calcul.** Chaque alerte nomme maintenant la table qu'elle
  interroge ; plus aucun message ne parle de « paniers » pour des commandes.
- **Le prix d'un panier se relit dans le catalogue**, jamais depuis un champ
  absent : un panier de 3 articles dont un prix a changé affiche la valeur
  actuelle, ce qui est aussi ce que le client paiera.

---

## 7. Reste

- **P2-3** : deux systèmes d'analyse (`/api/orders/admin/analytics` utilisé,
  `/api/analytics/*` sans consommateur) — unification à décider.
- **P2-4** : tri et export CSV des tableaux admin (`AdminTable` + `useCsvExport`).
- **P2-5** : actions groupées et historique de statut (nécessite une table
  `order_status_history`).
- **P2-7 (suite)** : pagination SQL réelle.
- **Back-office** : exposer allergènes/conservation/DDM et le slug d'article.
- **Données à fournir** : photos des familles, 15 allégations santé (§7),
  coordonnées légales (`company.ts`), numéro WhatsApp.
