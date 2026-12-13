# Lot 12 — Paiement non testé, adresse réutilisable (P0-8 volet serveur, P1-11 volet tunnel)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : P0-8 (contrat serveur du paiement en ligne), P1-11 (chaînon
manquant du tunnel).

---

## 1. Deux constats, tous deux vérifiés avant d'être corrigés

### 1.1 La suite de tests du paiement ne s'exécutait pas

`backend/src/__tests__/payments/paymee.test.ts` importe `models/OrderModel`.
Ce dossier **n'existe plus** : MongoDB a été retiré du projet, le paiement passe
par PostgREST (`backend/src/controllers/paymentController.ts`)..

Conséquence en chaîne :

1. la suite échoue **à la compilation**, donc ne teste rien ;
2. elle n'est de toute façon pas dans le `testMatch` de `npm test`
   (`src/tests/**`), donc personne ne voyait l'échec ;
3. `npm run test:legacy`, qui devait exécuter `src/__tests__`, **échoue aussi**
   (même import), sur les 9 suites historiques qui importent des modèles
   supprimés. Le script existe mais ne peut pas fonctionner.

Les règles de sécurité du paiement n'étaient donc plus vérifiées par aucun test
alors qu'elles sont en production : montant facturé lu en base (et non dans la
requête), propriétaire de la commande, domaine du lien de paiement, checksum du
webhook, anti-rejeu, encaissement uniquement par webhook.

C'est **plus grave que les points restants du plan** : une régression sur le
montant facturé ou sur la vérification du propriétaire ne serait détectée par
rien.

### 1.2 L'adresse du compte n'arrivait jamais au tunnel

L'audit dit « le client doit ressaisir son adresse à chaque commande ». La cause
n'est pas l'absence de carnet d'adresses : l'adresse existe dans `app_users`, et
le tunnel lit `user` depuis la session.

- `selectUser` ne contient **pas** l'adresse (ni gouvernorat, ni rue) ;
- le tunnel n'appelait ** jamais** `/api/users/profile` ;
- et `validateUpdateProfile` (backend, `.strict()`) **rejetait** un champ
  `governorate` — impossible donc d'enregistrer une adresse réutilisable depuis
  P0-2, qui exige justement le gouvernorat.

Trois ruptures qui, ensemble, rendaient le préremplissage impossible.

## 2. Livré

### 2.1 Contrat de paiement testé sur la couche réellement déployée

Nouvelle suite `backend/src/tests/paymentPaymee.test.ts` (13 tests), qui
remplace le contrat perdu — sans toucher au contrôleur, dont le comportement
était déjà correct :

| Règle vérifiée | Pourquoi elle compte |
| --- | --- |
| montant facturé = total en base | une requête qui annonce 0,01 DT pour une commande de 42,5 DT doit être ignorée |
| commande d'un autre client → 404 | on ne révèle pas l'existence d'une commande |
| commande déjà réglée → 409 | pas de double encaissement |
| lien existant réutilisé | pas deux paiements ouverts pour la même commande |
| lien hors domaine Paymee rejeté (502) | un prestataire compromis ne peut pas rediriger le client |
| Paymee non configuré → 503 | le reste de la boutique continue de fonctionner |
| checksum invalide → 401 | le webhook n'est pas appelable par n'importe qui |
| montant incohérent au webhook → 409 | le webhook ne peut pas solder un autre montant |
| webhook rejoué → idempotent | un renvoi du prestataire ne double pas l'encaissement |
| token inconnu → 404 | pas de paiement orphelin |
| `/verify` ne confirme rien | la redirection navigateur n'est pas une preuve de paiement |
| `/verify` cache une commande d'autrui | même règle que la création |

Le test vérifie aussi qu'une consultation `/verify` n'écrit **rien** : seul le
webhook encaisse.

### 2.2 Adresse réutilisable

- `UserValidation` accepte désormais `address.governorate` (≤ 50 caractères,
  facultatif). Sans cette ligne, le `.strict()` du schéma rejetait la requête :
  l'adresse enregistrée ne pouvait pas contenir le gouvernorat exigé au tunnel.
- `frontend/src/types/index.ts` : `User.address.governorate` ajouté et documenté.
- `Paiement.tsx` interroge `/api/users/profile` (RTK Query, déjà déclaré) et
  préremplit **uniquement les champs encore vides** :
  - une saisie en cours n'est jamais écrasée ;
  - un visiteur sans compte n'obtient rien ;
  - le gouvernorat n'est repris que s'il fait partie de la liste fermée des
    24 : une valeur héritée ou fautive laisserait le tunnel bloqué à l'étape 2,
    puisqu'il exige un gouvernorat valide pour avancer.

## 3. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **274/274** (19 suites, +13 paiement) |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, 11 avertissements (inchangé) |
| Front `npx vitest run` | ✅ **398/398** (+3 tunnel) |
| Front `npx vite build` | ✅ OK |

Nouveaux tests front (`src/features/checkout/checkoutAddressPrefill.render.test.tsx`) :

1. l'adresse et le gouvernorat du compte sont proposés à l'étape livraison ;
2. un gouvernorat hors liste est ignoré au lieu de bloquer le tunnel ;
3. aucune valeur inventée quand le compte n'a pas d'adresse.

### Ce qui n'est **pas** vérifié

- **La suite historique `src/__tests__` reste inutilisable** (9 fichiers sur 9
  importent des modèles MongoDB supprimés). Je ne l'ai pas supprimée : c'est une
  décision qui vous revient, et une suppression de tests est irréversible. Le
  script `test:legacy` devrait être retiré ou les fichiers archivés — dites-moi
  lequel.
- Rendu navigateur réel, et recette du paiement contre le sandbox Paymee (aucun
  identifiant, aucun accès réseau sortant vers Paymee depuis ce sandbox).
- Aucune migration n'est appliquée ; ce lot n'en ajoute aucune.

## 4. Décision laissée ouverte

P1-11 complet demandait un **carnet d'adresses** (plusieurs adresses par
compte, table `customer_addresses`). Ce lot livre la réutilisation de l'adresse
unique existante, qui est le besoin réel constaté. Le carnet multi-adresses
reste à faire si le besoin est confirmé : c'est une table, une route et un
écran, pas une correction.
