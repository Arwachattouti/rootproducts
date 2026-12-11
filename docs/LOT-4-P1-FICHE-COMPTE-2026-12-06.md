# Lot 4 — Fiche produit, carte, compte, newsletter (P1)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : informations d'achat, carte des origines, compte client, désinscription, alertes bloquantes.

---

## 1. Ce que l'audit reprochait, et ce qui a changé

| # | Constat avant | Correction livrée |
| --- | --- | --- |
| **P1-7a** | Prix affiché sans équivalent au kg/litre : impossible de comparer 250 g à 12,5 DT et 500 g à 20 DT | `utils/pricePerUnit.ts` : prix de référence calculé depuis `products.weight`, affiché « Soit 50,000 DT/kg pour 250g » |
| **P1-7b** | Bloc « Bienfaits » présentait des allégations santé en vrac | Renommé **« À savoir »**, style neutre, avertissement explicite « ces mentions ne constituent pas un avis médical » |
| **P1-7c** | Allergènes, conservation, DDM **absents de la base** | Migration `202612060003` : 3 colonnes nullables ; la fiche n'affiche **que** ce qui est renseigné (aucun « sans allergène » inventé) |
| **P1-7d** | Échec d'envoi du formulaire de contact : `alert()` bloquant | Message d'erreur **dans la page** (`role="alert"`), plus **aucun `alert()` dans tout le front** |
| **P1-9a** | Carte : **17/17** produits au même point (`location = {}` partout) | La carte Leaflet est **retirée**. Page « Nos origines » reconstruite en liste factuelle des régions |
| **P1-9b** | Regroupement par `origin` brut : une « région » nommée *Tunisie* (9 produits) et une autre *« Soliman, Nabeul, Tunisie »* | `utils/producerRegions.ts` : reconnaissance par **segments entiers**, `Tunisie` exclue, une valeur multi-villes reconnue |
| **P1-9c** | Produits sans origine rangés par défaut sous « Tunisie » | Section honnête « Produits dont l'origine reste à préciser » |
| **P1-10** | Ateliers : état « complet » visible seulement dans une ligne de texte | Badges **Complet / Dernières places / Passé** sur la carte |
| **P1-11a** | « Commander à nouveau » absent (0 occurrence) | Bouton sur chaque commande, quantités conservées, panier réellement reconstitué, échec partiel annoncé |
| **P1-11b** | « Demander un retour » absent alors que l'API existe | Formulaire modal intégré (motif + description), affiché **uniquement sur commande livrée** ; les refus serveur sont affichés tels quels |
| **P1-12** | Texte « Désinscription possible à tout moment » sans aucune route | Table `newsletter_subscribers`, `GET/POST /api/newsletter/unsubscribe?token=`, page `/newsletter/desinscription`, lien en pied de page |

---

## 2. Détail des livrables

### 2.1 Prix de référence — `frontend/src/utils/pricePerUnit.ts`

- lit les poids réels du catalogue : `250g`, `1 kg`, `1,5 KG`, `500 grammes`, `75 cl`, `100ml` ;
- refuse de calculer sans unité reconnue (`lot de 3`, `250`) : **aucun prix inventé** ;
- ne convertit **jamais** un volume en masse : `500ml` donne un prix au litre, pas au kilo ;
- test : `pricePerUnit.test.ts` (12 tests).

### 2.2 Origines — `frontend/src/utils/producerRegions.ts`

Valeurs réellement présentes en base (relevé du 6/12/2026, 17 produits publiés) :

| `origin` | Produits | Interprétation |
| --- | --- | --- |
| `Tunisie` | 9 | **aucune région** → section « à préciser » |
| `Béja, Tunisie` | 2 | Béja |
| `Nabeul, Tunisie` | 2 | Nabeul |
| `Soliman, Nabeul, Tunisie` | 1 | Soliman (principale) + Nabeul |
| `Tunis` | 1 | Tunis |
| `Soliman, Tunisie` | 1 | Soliman |
| `Tozeur, Tunisie` | 1 | Tozeur |

Point durement gagné : **« Tunisie » contient la chaîne « Tunis »**. Une reconnaissance naïve par sous-chaîne classait les 9 produits sans origine sous « Tunis ». Le test `producerRegions.test.ts` l'a attrapé ; la reconnaissance compare désormais des **segments entiers**, après retrait du pays.

- `MapView.tsx` **supprimé** (composant inutilisé une fois les deux pages converties) : Leaflet ne fait plus partie du site public.
- Coordonnées de régions conservées dans le module, mais **aucun point n'est affiché** tant qu'aucun produit ne porte de coordonnée réelle.

### 2.3 Informations légales produit

`backend/supabase/migrations/202612060003_product_legal_details.sql` — **non appliquée** :

- `products.allergens`, `products.storage`, `products.best_before` : `text` **nullables**, sans valeur par défaut ;
- migration additive, retour arrière documenté (`drop column`) ;
- tant que le producteur ne saisit rien, la fiche n'affiche **rien** : aucune mention « sans allergène », « à conserver au frais » ou « 12 mois » n'est inventée.

> L'affichage est conditionnel côté front (`product.allergens`, `product.storage`, `product.bestBefore` — la conversion camelCase est déjà gérée par la couche REST). L'API renvoie ces champs dès que la migration est appliquée ; aujourd'hui ils sont absents, donc rien ne s'affiche.

### 2.4 Compte client

- **Commander à nouveau** → `utils/reorder.ts` (testé, 10 tests) : reconstruit les lignes avec leurs quantités et variations, ignore les lignes sans produit identifiable, prévient si une partie du panier n'a pas pu être reconstituée.
- **Demander un retour** → `features/commandes/ReturnRequestForm.tsx` appelle enfin `POST /api/returns/:orderId`, qui vérifie côté serveur que la commande est **livrée** et appartient au client, et refuse une seconde demande en cours. Le bouton n'apparaît donc que sur une commande livrée.

### 2.5 Newsletter

`backend/supabase/migrations/202612060004_newsletter_subscribers.sql` — **non appliquée** :

- table `newsletter_subscribers` : `email` unique, `unsubscribe_token` (opaque, 24 octets), `subscribed_at`, `unsubscribed_at`, `source` ;
- **reprise des inscriptions existantes** depuis `contact_messages` (sujet « Newsletter »), sans doublon ;
- retour arrière : `drop table newsletter_subscribers` — les messages d'origine restent intacts.

`backend/src/services/NewsletterService.ts` + routes :

| Route | Comportement |
| --- | --- |
| `POST /api/newsletter` | inscription ; réinscription d'une adresse désinscrite = même ligne réactivée, pas de doublon |
| `GET /api/newsletter/unsubscribe?token=…` | désinscription en un clic depuis un e-mail, sans JavaScript |
| `POST /api/newsletter/unsubscribe` | même action pour un appel programmatique |

- idempotent : un lien déjà utilisé confirme « déjà désinscrit » au lieu d'échouer ;
- **le lien ne contient jamais l'adresse e-mail** (test dédié) ;
- tests : `src/tests/newsletterUnsubscribe.test.ts` (8 tests).

Front : page `/newsletter/desinscription` (lazy, `noindex`), lien permanent en pied de page, texte du formulaire aligné sur ce qui existe réellement (« Chaque e-mail comporte un lien de désinscription en un clic »).

---

## 3. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ **0 erreur, 11 avertissements** (inchangé depuis le lot 3) |
| Front `npx vitest run` | ✅ **350/350** tests (20 fichiers), +30 vs lot 3 |
| Front `npx vite build` | ✅ `index-*.js` **223,72 kB** (63,41 kB gzip) |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **225/225** tests (14 suites), +9 vs lot 3 |

Nouveaux tests : `pricePerUnit.test.ts` (12), `producerRegions.test.ts` (8), `reorder.test.ts` (10), `newsletterUnsubscribe.test.ts` (8, backend).

Ce qui n'est **pas** vérifié ici : rendu navigateur (Chromium ne démarre pas dans cet environnement), les deux migrations non appliquées, et le parcours réel d'une demande de retour envoyée à l'API (pas de `backend/.env`).

---

## 4. Ordre de déploiement (à faire par vous)

1. `202612060001_order_recipient_and_shipping.sql` (lot 1) — **obligatoire avant le backend**.
2. `202612060002_product_reviews_moderation.sql` (lot 2).
3. `202612060003_product_legal_details.sql` (lot 4).
4. `202612060004_newsletter_subscribers.sql` (lot 4).
5. Déployer le backend, puis le frontend.

Après déploiement, à vérifier par vous :

- une fiche produit affiche « Soit X DT/kg pour Yg » ;
- la page `/carte` liste les régions réelles + la section « à préciser » (aucune carte) ;
- `/account` → *Mes commandes* : « Commander à nouveau » remplit le panier ; « Demander un retour » n'apparaît que sur une commande **livrée** ;
- un e-mail de newsletter contenant `…/newsletter/desinscription?token=…` désinscrit réellement l'adresse ;
- les colonnes produit peuvent être saisies depuis l'admin (`allergens`, `storage`, `best_before`) — l'écran d'édition ne les expose pas encore, c'est le prochain lot back-office.

---

## 5. Décisions prises

- **Pas de carte plutôt qu'une carte fausse.** Tant qu'aucun produit n'a de coordonnée, la page liste les régions. La carte reviendra si les coordonnées réelles sont saisies.
- **Aucune valeur par défaut** sur les allergènes/conservation/DDM : le silence est préférable à une mention légale inventée.
- **« Tunisie » n'est pas une origine** : 9 produits sont annoncés « origine à préciser » plutôt que rangés sous une fausse région.
- **Le retour n'est proposé que sur une commande livrée** : on n'affiche pas un bouton que le serveur refuserait.
- **Le lien de désinscription ne contient pas l'e-mail** (jeton opaque), et la désinscription est effective en un clic.

---

## 6. Reste pour les lots suivants

- **P1-16** système de design public (182 tailles de texte, 62 rayons arbitraires).
- **P1-21** images : Cloudinary `f_auto,q_auto,w_`, `width`/`height`, `srcset`.
- **P1-22** URLs par slug (`/produit/:slug`) au lieu d'UUID.
- **P1-23** pré-rendu des pages publiques pour les aperçus de partage.
- **P1-13** WhatsApp (seulement si un numéro est fourni).
- **Back-office** : exposer `allergens` / `storage` / `best_before` dans l'édition produit ; liste des abonnés newsletter ; **P2** (historique de statut, analytics sans consommateur, N+1).
- **§7** : 15 allégations santé à faire valider — elles sont désormais étiquetées « À savoir » avec avertissement, mais la validation juridique reste à faire.
