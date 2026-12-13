# Lot 8 — Une seule vérité analytique (P2-3)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : P2-3 (deux systèmes d'analyse en parallèle).

---

## 1. Le problème, en une phrase

Deux implémentations calculaient les mêmes chiffres, avec des définitions
différentes : l'écran Analyse appelait `/api/orders/admin/analytics`, tandis que
`/api/analytics/{summary,realtime,pages}` était écrit, typé, exposé dans
RTK Query… et **appelé par aucun écran**.

Concrètement, le même jour, deux écrans pouvaient afficher deux chiffres
d'affaires différents :

| Source | Ce qui était compté |
| --- | --- |
| `AdminController.getAdminAnalytics` | toutes les commandes **non annulées** |
| `AnalyticsController.getAnalyticsSummary` | seulement les commandes **payées** (`is_paid`) |

Ce n'est pas un détail : le tableau de bord compte les commandes non annulées
(le paiement à la livraison étant la règle, `is_paid` reste faux jusqu'à
l'encaissement). L'écart était donc structurel, pas accidentel.

---

## 2. Correction

### Un service unique : `backend/src/services/AnalyticsService.ts`

| Fonction | Rôle |
| --- | --- |
| `analyticsSummary(days)` | trafic, visiteurs uniques, commandes valides, **CA (commandes non annulées)**, **`paidRevenue` (part encaissée)**, panier moyen, conversion, inscription de la période, série quotidienne, meilleures ventes |
| `analyticsTopPages(days, limit)` | pages les plus consultées (vues + visiteurs uniques) |
| `analyticsRealtime(windowMinutes)` | visiteurs actifs sur les 5 dernières minutes |

Les deux contrôleurs délèguent désormais à ce service ; il n'existe plus qu'un
seul calcul, donc plus qu'un seul résultat possible.

### Ce qui change pour l'admin

- la carte **Panier moyen** indique sous le montant la part **réellement
  encaissée** (`Encaissé : …`), sans changer la définition du CA ;
- un bloc **« Pages les plus vues »** apparaît : la fonctionnalité existait
  dans l'API depuis le début, elle est enfin visible ;
- la conversion affichée garde son dénominateur réel (visiteurs uniques), et le
  plafond à 100 % documenté dans le service.

### Ménage côté front

- `useGetRealTimeVisitorsQuery` est retiré de RTK Query : aucun écran ne
  l'utilisait, et garder une requête « au cas où » reproduit exactement le
  problème d'origine. La route serveur reste disponible pour un futur écran de
  trafic en direct.
- `getTopPages` est **branché** et normalise la réponse (`{ pages: [...] }`).

### Test qui verrouille l'égalité

```ts
it('donne le MÊME chiffre d’affaires que le tableau de bord (P2-3)', ...)
```

Ce test échouera si quelqu'un recalcule l'analyse à part : c'est précisément la
régression d'origine.

---

## 3. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, 11 avertissements (inchangé) |
| Front `npx vitest run` | ✅ **368/368** |
| Front `npx vite build` | ✅ OK |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **237/237** (16 tests sur le tableau de bord, +2) |

Non vérifié ici : rendu navigateur (Chromium ne démarre pas) et affichage réel
des pages les plus vues — la table `visits` est peu alimentée en production.

---

## 4. Décisions prises

- **Le CA suit la définition du tableau de bord** (commandes non annulées), pas
  celle de l'ancien second calcul : c'est le chiffre que l'admin voit déjà, et
  le changer aurait créé une rupture sans prévenir.
- **Rien n'est supprimé côté API** : les routes `/api/analytics/*` restent, elles
  servent maintenant l'écran Analyse (`pages`) et pourront servir un jour un
  écran de trafic. Ce qui est supprimé, c'est le **calcul** dupliqué.
- **Pas de « vraies » données inventées** : quand `visits` est vide, l'écran dit
  « Aucun trafic enregistré » au lieu d'afficher des barres à zéro.

---

## 5. Reste

- **P2-4** : tri et export CSV des tableaux admin (`AdminTable` + `useCsvExport`).
- **P2-5** : actions groupées et historique de statut (table
  `order_status_history` à créer).
- **P2-7 (suite)** : pagination SQL réelle (au-delà de 1 000 commandes, la
  pagination est encore calculée en mémoire).
- **P2-8** : SMS branché ou retiré du discours (aujourd'hui simulacre).
- **Back-office** : exposer allergènes/conservation/DDM, slug d'article, et
  l'aperçu d'image optimisée.
- **Données à fournir par le propriétaire** : photos des familles, 15 allégations
  santé (§7 de l'audit), coordonnées légales (`company.ts`), numéro WhatsApp.
