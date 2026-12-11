# Lot 1 — commande (P0-1, P0-2, P0-3, P0-6, P0-7, P0-8, P0-9, P0-10)

Ce document décrit **exactement** ce qui a été modifié dans le lot 1, ce qui a
été vérifié, et ce qui reste à faire de votre côté (base de données, informations
que je ne peux pas inventer). Il ne remplace pas l'audit
`docs/AUDIT-UX-2026-12-06.md`, qui reste la référence des constats.

---

## 1. Ce que le client voyait avant, et ce qu'il voit maintenant

| Sujet | Avant | Après |
|---|---|---|
| Nom du destinataire | saisi à l'étape 1 puis **jeté** (absent du payload) | envoyé `customerName`, stocké sur `orders.customer_name`, imprimé sur la facture et visible dans « Mes commandes » |
| Téléphone du destinataire | saisi puis **jeté** ; l'inscription ne demandait aucun téléphone | **obligatoire** à l'inscription et au tunnel, normalisé `216XXXXXXXX` (accepte `98 123 456`, `+216 98 123 456`, `098123456`), stocké sur `orders.customer_phone` |
| Ville | texte libre « Ville / Gouvernorat » | **liste fermée des 24 gouvernorats** + ville libre + code postal ; le serveur refuse un gouvernorat inconnu |
| Pays | « Tunisie » envoyé, jamais affiché | champ verrouillé et lisible « Tunisie » |
| Frais de livraison | **jamais enregistrés** (4 commandes sur 4 avaient `total` = somme des articles) ; invisibles avant l'étape 4 | calculés par la RPC `create_order` depuis `store_settings`, **inclus dans `orders.total`** et dans `orders.shipping_cost` ; affichés dès la fiche produit, le panier et chaque étape du tunnel |
| Seuil de gratuité | affiché nulle part | « Livraison 5,000 DT — offerte dès 25,000 DT » + **« Plus que X DT pour la livraison gratuite »** (fiche produit, panier, tunnel) |
| Livraison express | réglable en admin, **aucun effet public** | proposée au tunnel (Standard / Express) avec le montant réel ; l'express n'est jamais rendu gratuit par le seuil |
| Commande sans compte | impossible : `/paiement` derrière `ProtectedRoute`, `POST /orders` protégé | **compte créé en une étape dans le tunnel** (décision du 11/12/2026) ; le panier du visiteur est conservé dans le navigateur puis fusionné dans le compte, avec revérification prix/stock par le serveur |
| Moyens de paiement admin | 3 interrupteurs (CB, PayPal, virement) **sans aucun effet**, COD absent de l'écran | écran qui décrit la réalité : « Paiement à la livraison — actif », « Paiement en ligne — non configuré » ; interrupteurs retirés |
| Promesses inventées | « SMS de confirmation », « 24/48h », « 24h », « Livraison 48h », « Certifié SSL 256-bit », « Produit Pur » | supprimées ou remplacées par des faits vérifiables (voir § 5) |
| Facture PDF | pas de ligne livraison, pas de destinataire | destinataire, téléphone, gouvernorat, sous-total, **livraison** (ou « Offerte »), remise, total |
| Image de secours | `/placeholder.png` inexistant, `/images/placeholder.png` inexistant, plus un appel à `via.placeholder.com` | un visuel neutre local `public/images/placeholder.svg`, centralisé dans `utils/productImage.ts` |

---

## 2. Fichiers modifiés (aucun n'est encore déployé)

**Base de données**
- `backend/supabase/migrations/202612060001_order_recipient_and_shipping.sql` —
  additive : `orders.customer_name`, `orders.shipping_cost`, `orders.shipping_method`
  + deux contraintes ; remplace `create_order` (8 paramètres) qui calcule les
  frais depuis `store_settings` et écrit `total = après remise + livraison`.
  ⚠️ **Migration non exécutée** : elle attend votre validation (§ 6).

**API**
- `backend/src/validations/OrderValidation.ts` — téléphone tunisien normalisé,
  gouvernorat optionnel validé contre les 24, `customerName` / `customerPhone` /
  `shippingMethod`.
- `backend/src/validations/UserValidation.ts` — téléphone **obligatoire** à
  l'inscription, facultatif mais validé au profil, même normalisation.
- `backend/src/controllers/UserController.ts` — `registerUser` enregistre `phone`.
- `backend/src/services/OrderService.ts` — transmet les nouveaux paramètres et
  alimente la facture (destinataire, frais, mode).
- `backend/src/utils/invoiceService.ts` — destinataire, gouvernorat, ligne de
  livraison ; le sous-total est recalculé sur les lignes (le total contient
  désormais la livraison).

**Front**
- `frontend/src/pages/utilisateur/Paiement.tsx` — tunnel réécrit sur ces règles :
  identité + compte en une étape, adresse structurée, destinataire, Standard /
  Express, récapitulatif honnête, messages d'erreur explicites.
- `frontend/src/pages/utilisateur/Panier.tsx` — frais réels, seuil, panier de
  visiteur, suppression des promesses inventées.
- `frontend/src/components/ProductCard.tsx`, `ProductDetail.tsx` — ajout au panier
  possible sans compte ; prix au kg/litre calculé quand le format le permet ;
  mention livraison ; « Bienfaits » → « À savoir ».
- `frontend/src/pages/authentification/Register.tsx` — champ téléphone obligatoire ;
  règle de mot de passe alignée sur le serveur (8 caractères, majuscule, chiffre,
  caractère spécial) au lieu de « 6 caractères ».
- `frontend/src/components/ShippingNotice.tsx`, `GuestCartBridge.tsx`,
  `frontend/src/utils/{governorates,guestCart,password,phone,pricing,shippingSettings,productImage}.ts`.
- `frontend/src/pages/admin/AdminSettings.tsx` — onglet Paiement réécrit sur la
  réalité, libellés de livraison clarifiés.
- `frontend/src/pages/utilisateur/{OrderSuccess,CommandeDetail,Account}.tsx` —
  promesses retirées, destinataire/téléphone/gouvernorat affichés, totaux avec
  ligne de livraison.
- `frontend/src/routes/AppRouter.tsx` — `/paiement` n'exige plus de session.
- `frontend/src/types/index.ts`, `frontend/src/state/apiService.ts` — types des
  nouveaux champs.

---

## 3. Vérifications exécutées (résultats réels, pas des intentions)

| Commande | Résultat |
|---|---|
| `backend` : `npx tsc --noEmit` | ✅ 0 erreur |
| `backend` : `npx jest` | ✅ **12 suites, 192 tests** (dont 2 nouvelles suites et 10 nouveaux cas dans `orderValidation.test.ts`) |
| `frontend` : `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| `frontend` : `npx eslint .` | ✅ **0 erreur**, 15 avertissements (aucun dans les fichiers du lot 1) |
| `frontend` : `npx vitest run` | ✅ **15 fichiers, 286 tests** (dont `shippingPricing.test.ts` et `guestCart.test.ts`) |
| `frontend` : `npx vite build` | ✅ build réussi ; `index-*.js` = **607,97 kB** (155,17 kB gzip), contre 586 kB avant : +22 kB assumés (tunnel enrichi, helpers de livraison) |

Nouveaux tests qui portent le lot :

1. `backend/src/tests/orderValidation.test.ts` — téléphone refusé s'il n'est pas
   tunisien, gouvernorat inconnu refusé, destinataire facultatif conservé,
   **listes de gouvernorats front/back identiques**.
2. `backend/src/tests/registrationPhone.test.ts` — inscription sans téléphone
   refusée, normalisation des 4 formes saisies, profil facultatif mais validé.
3. `backend/src/tests/orderPayloadContract.test.ts` — le payload du tunnel arrive
   bien dans la RPC (`p_customer_name`, `p_customer_phone`, `p_shipping_method`,
   gouvernorat), mode `standard` par défaut, aucun destinataire inventé.
4. `frontend/src/utils/shippingPricing.test.ts` — frais standard/express, seuil,
   « plus que X », prix de variante.
5. `frontend/src/utils/guestCart.test.ts` — panier de visiteur : fusion, quantités
   bornées, lignes refusées conservées, contenu illisible ignoré.

---

## 4. Ce qui n'a **pas** pu être vérifié (à dire clairement)

1. **Aucun rendu dans un navigateur.** Chromium ne démarre pas dans cet
   environnement (bibliothèques système manquantes, pas de droits root). Je ne
   peux donc pas affirmer que le nouveau tunnel « s'affiche bien » à 360 px : les
   constats portent sur le JSX, TypeScript, ESLint, les tests et le build.
2. **Aucun parcours réel de commande.** Il n'y a pas de `backend/.env` local :
   je n'ai pas pu créer de compte, remplir un panier, écrire une commande en base
   ni générer une facture PDF. Les tests simulent la RPC (`callRpc` mocké).
3. **La migration n'est pas appliquée.** Tant qu'elle ne l'est pas, le code
   envoie 8 paramètres à `create_order` : la fonction actuelle en base (5
   paramètres) **rejettera l'appel**. L'ordre de mise en ligne est donc :
   migration d'abord, déploiement ensuite (§ 6).
4. **Les montants réels après déploiement** dépendront des valeurs de
   `store_settings` (5 / 25 / 10 DT aujourd'hui). Je n'ai rien changé en base.
5. **Aucune mesure LCP / INP / CLS.** Le poids du bundle est mesuré, pas le
   temps de rendu.

---

## 5. Promesses retirées (et par quoi elles sont remplacées)

| Où | Texte supprimé | Remplacé par |
|---|---|---|
| `Panier.tsx` | « Certifié SSL 256-bit » | « Paiement à la livraison, sans donnée bancaire » |
| `Panier.tsx` | « Chez vous sous 24/48h » | « Offerte dès 25,000 DT d'achat » (valeur réelle du réglage) |
| `OrderSuccess.tsx` | « Vous allez recevoir un SMS de confirmation » | « Votre commande est enregistrée : elle apparaît dans Mes commandes » |
| `OrderSuccess.tsx` | « Délai estimé : 24h à 48h » | « Nous vous appelons pour convenir du créneau » |
| `ProductDetail.tsx` | « Livraison 48h », « Produit Pur » | « Livraison en Tunisie », « Origine indiquée » |
| `About.tsx` | « 24h — Livraison rapide » | « Dès 25,000 DT — Livraison offerte » (valeur du réglage) |
| `MapView.tsx` | `via.placeholder.com` | visuel local `placeholder.svg` |
| `ProductDetail.tsx` / admin | titre « Bienfaits » | « À savoir » (les allégations santé restent à valider, audit § 7) |

---

## 6. Ce qu'il vous reste à faire

1. **Valider puis appliquer la migration** (je ne l'exécute pas sans votre accord) :
   ```bash
   # à jouer dans le SQL Editor Supabase, en une transaction
   \i backend/supabase/migrations/202612060001_order_recipient_and_shipping.sql
   ```
   Elle est additive ; le retour arrière complet est écrit en tête du fichier
   (`drop column if exists customer_name / shipping_method / shipping_cost`,
   puis restauration de l'ancienne `create_order` à 5 paramètres).
   **Déployer le backend seulement après** : le nouveau code appelle la RPC à
   8 paramètres.
2. **Téléphone obligatoire à l'inscription** : les 1 utilisateur sur 4 sans
   téléphone (données existantes) ne sont pas bloqués — ils devront le renseigner
   dans « Mon compte » au moment de commander, mais la RPC retombe sur le
   téléphone du compte puis échoue proprement. Aucun remplissage inventé.
3. **Vérifier les réglages de livraison en admin** (onglet Livraison) : seuil,
   standard, express sont les trois seuls chiffres affichés au public.
4. **Confirmer la politique commerciale de l'express** : je l'ai traité comme
   « jamais offerte, seuil réservé au standard ». Si l'express doit aussi être
   offerte à partir d'un certain montant, dites-le : c'est une ligne à changer
   dans `utils/pricing.ts` **et** dans la RPC, et les deux doivent rester alignées
   (un test vérifie déjà que la règle d'affichage existe, pas encore l'égalité
   parfaite avec le SQL).
5. **Poursuivre les lots 2 à 7** (avis vérifiés, navigation, design system,
   performance/SEO, back-office) — non commencés.

---

## 7. Décisions prises pendant ce lot (à corriger si elles ne vous conviennent pas)

- **Express** : tarif dédié, jamais offert par le seuil (sinon le réglage perd son
  sens). Le panier l'annonce et le tunnel le facture.
- **Panier de visiteur** : conservé dans le navigateur (identifiants et quantités
  seulement), fusionné au compte à la création de la session. Aucun prix n'est
  stocké côté client ; le serveur revérifie tout. Les lignes refusées (stock,
  produit retiré) restent visibles pour être corrigées, avec un message clair.
- **Fusion avant commande** : si la fusion change le contenu du panier, la
  commande **n'est pas envoyée** : le client est renvoyé au panier avec le nouveau
  total affiché. Mieux vaut un aller-retour qu'un montant différent de celui qui a
  été montré.
- **Paiement en ligne** : aucun écran ne le propose tant qu'aucun prestataire
  n'est configuré. Les trois interrupteurs de l'admin sont retirés de l'écran
  (les colonnes restent en base, inutilisées, pour ne pas casser le schéma).
