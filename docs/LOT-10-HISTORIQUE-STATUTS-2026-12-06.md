# Lot 10 — Historique des statuts de commande (P2-5, volet historique)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : P2-5 — historique de statut **et** actions groupées (commits
`aef1837` puis `41012ac`).

---

## 1. Constat

`orders` ne conserve que son **statut courant**. Conséquences réelles :

- un client qui demande « ma commande est-elle partie ? » n'obtient aucune date,
  seulement un état ;
- l'admin ne sait ni **quand** une commande a changé d'état, ni **qui** l'a
  changée. Seul un champ `notes` libre pouvait en garder la trace, et il
  n'était jamais rempli par l'interface.

## 2. Livré

### Migration `202612060006_order_status_history.sql` (non appliquée)

Table **en ajout seul**, aucune modification de `orders` :

| Colonne | Rôle |
| --- | --- |
| `order_id` | référence `orders(id)`, `on delete cascade` |
| `from_status` / `to_status` | état avant / après (`null` = création) |
| `changed_by` | identifiant du compte admin, ou `system` — **jamais** l'e-mail |
| `note` | motif éventuel |
| `created_at` | horodatage |

- index `(order_id, created_at desc)` : exactement la requête de l'écran ;
- RLS activée ;
- **reprise** : chaque commande existante reçoit une ligne « état au moment de
  la mise en place », sans prétendre reconstituer les étapes passées ;
- retour arrière : `drop table if exists public.order_status_history;`
  (`orders` n'est pas touchée).

### Service

- `OrderService.recordStatusChange(...)` écrit le journal, appelé sur **les deux
  chemins** de changement de statut (mise à jour simple **et** annulation via la
  RPC `cancel_order`).
- `OrderService.recordCreation(orderId)` ouvre le journal (`null → pending`) à la
  création de la commande.
- `OrderService.getStatusHistory(orderId)` renvoie le journal, du plus récent au
  plus ancien.

**Point important** : si la table n'existe pas encore, l'échec est **journalisé
et ignoré**. Le statut de la commande a bien changé ; faire échouer une
transition métier parce que l'historique est indisponible serait une régression.
Un test le vérifie explicitement.

### API

| Route | Comportement |
| --- | --- |
| `PUT /api/orders/:id/status` | journalise l'auteur réel (admin connecté) |
| `GET /api/orders/:id/history` | journal de la commande (`[]` si migration absente) |

### Interface

- **Back-office** : la modale de commande affiche « Historique des statuts »
  (`Ancien → Nouveau`, motif, auteur, date et heure), rechargé après chaque
  changement. Un échec de chargement n'empêche pas d'utiliser la modale.
- **Espace client** : la frise de suivi affiche désormais la **date réelle** de
  chaque étape atteinte, lue dans le journal. Quand une date n'a pas été
  enregistrée, l'écran écrit « date non enregistrée » — **aucune date n'est
  inventée**. L'identité de l'auteur n'est pas exposée au client.

## 3. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **244/244** (16 suites, +7) |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, 11 avertissements (inchangé) |
| Front `npx vitest run` | ✅ **383/383** |
| Front `npx vite build` | ✅ OK |

Nouveaux tests : écriture du journal (avant/après/auteur/motif), ouverture du
journal à la création, **transition réussie même sans la table**, historique vide
au lieu d'une erreur, refus des transitions impossibles.

Non vérifié ici : rendu navigateur (Chromium ne démarre pas), et l'ordre de
déploiement réel de la migration.

## 4. Ordre de déploiement

1. `202612060001` … `202612060005` (lots 1, 2, 4, 5)
2. **`202612060006_order_status_history.sql`** — avant de déployer ce backend
3. Backend, puis frontend

Sans l'étape 2, tout fonctionne sauf le journal : l'admin voit « Aucun mouvement
enregistré » et le client « date non enregistrée ».

## 5. Décisions prises

- **L'historique ne bloque jamais une opération métier.** Une migration non
  appliquée ne doit pas empêcher de confirmer une commande.
- **Pas de reconstitution du passé.** La reprise écrit un point de départ
  honnête (« état au moment de la mise en place ») au lieu de fabriquer des
  dates plausibles.
- **L'auteur est un identifiant**, pas un e-mail : l'historique est aussi lisible
  par le client, et l'e-mail d'un administrateur n'a pas à y figurer.

## 6. Actions groupées (même lot, second commit)

- Sélection par case à cocher dans le tableau des commandes, avec un en-tête
  « tout sélectionner » limité à la page affichée.
- La sélection est **vidée** à chaque changement de page, de statut ou de
  recherche : on ne peut pas agir sur une commande qui n'est plus à l'écran.
- Trois actions en lot (confirmer, expédier, annuler). Chaque commande est
  envoyée séparément à l'API : mêmes règles de transition qu'à l'unité, même
  journal, donc une commande expédiée ne peut pas être « annulée en lot ».
- Le compte rendu est **exact** : « 7 mises à jour, 2 refusées (AB12CD34,
  EF56GH78) ». Un échec partiel est annoncé en erreur, jamais arrondi à un
  succès.

## 7. Reste

- **P2-7 (suite)** : pagination SQL réelle.
- **P2-8** : SMS branché ou retiré du discours.
- **Back-office** : allergènes/conservation/DDM, slug d'article, aperçu d'image.
- **Données à fournir** : photos des familles, 15 allégations santé (§7),
  coordonnées légales (`company.ts`), numéro WhatsApp.
