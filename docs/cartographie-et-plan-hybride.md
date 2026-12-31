# ROOT history — cartographie et plan de plateforme hybride

**État : plan soumis à validation.** Ce document décrit l'existant et une proposition d'évolution, pas des fonctionnalités déjà livrées. La correction préalable de l'aperçu retire des valeurs non validées ; elle ne constitue pas le lot 0 complet. Aucun développement fonctionnel des lots 1 à 9 n'est autorisé avant validation explicite de ce plan. Aucun lot n'est déclaré vert à ce stade.

**Cadre :** même branche de travail et même alias d'aperçu ; pas de fusion dans `main`, pas de production sans accord explicite. Pas de changement de framework ni de migration de la base vers un autre système. Les développements et tests qui écrivent des données doivent utiliser un environnement Supabase séparé et des données synthétiques ; Drive et Sheets ne sont pas des sources de vérité opérationnelles.

## 1. Périmètre de la cartographie

La revue couvre les fichiers du dépôt, les routes et schémas déclarés, les scripts de test, ainsi qu'une lecture limitée des paramètres de livraison existants et de points de terminaison publics. Elle n'est ni un audit exhaustif de la sécurité ni une validation juridique, fiscale ou commerciale. Aucun paramètre ni aucune donnée de production n'a été modifié pour cette revue.

L'alias de branche prévu reste : `https://rootproducts-git-arena-8039f9a5-4e8f87-arwas-projects-311a42b7.vercel.app/partenaires`. Vercel peut produire une URL technique différente par déploiement ; la conservation de l'alias doit être vérifiée après chaque publication. L'aperçu est protégé par authentification Vercel : le contrôle externe non authentifié ne permet pas de confirmer son contenu. Ne pas changer la protection globale du projet sans autorisation.

## 2. Existant confirmé et écarts

| Domaine | Existant observé | Écart ou risque à traiter |
| --- | --- | --- |
| Architecture | Frontend React/Vite/Redux, API Express, stockage principal Supabase/PostgREST ; migrations dans `backend/supabase/migrations/`. | Conserver l'existant. Quelques modules historiques utilisent encore des modèles Mongoose : leur fonctionnement sur le stockage actuel doit être vérifié, pas supposé. |
| Pages et liens | Composants FAQ, livraison/retours, mentions, confidentialité et CGV présents, mais non montés dans `frontend/src/routes/AppRouter.tsx`. Le pied de page pointe notamment vers `/faq` et `/livraison-retours`. | Liens actuellement sans page correspondante ; textes historiques incomplets non publiables tels quels. Pages, liens, métadonnées et informations obligatoires restent à compléter et valider au lot 0. |
| Coordonnées et promesses | `frontend/src/config/company.ts` contient des marqueurs non renseignés. La correction proposée sur cette branche masque les coordonnées absentes et retire des délais, chiffres éditoriaux, TVA/SSL et modalités de paiement non sourcés dans les écrans revus ; le délai contradictoire de l'e-mail de commande est retiré. | L'identité légale, les coordonnées, la TVA et les politiques manquent toujours. La revue des textes n'est pas exhaustive ; le retrait d'une affirmation ne valide ni la conformité du site ni le traitement fiscal. |
| Paramètres livraison | `store_settings` et `/api/settings/shipping` existent. La ligne et l'API de production consultées en lecture exposent actuellement 5,000 DT standard, 25,000 DT de seuil et 10,000 DT express. Des replis sont codés en dur, notamment côté API si la ligne manque. | Ces valeurs sont des **réglages observés, pas des conditions approuvées**. Une réponse de repli côté API ne se distingue pas aujourd'hui d'un réglage explicite : à corriger après décision métier. La livraison par expéditeur, les zones et délais n'existent pas. Ne pas modifier silencieusement les calculs ; demander confirmation et prévoir une transition testée. |
| SEO | `RouteMetadata.tsx`, `SeoRoutes`, sitemap et robots existent. `SeoService.ts` fait encore appel à des modèles Mongoose alors que les modules courants utilisent Supabase. Le robots public consulté référence un domaine différent de l'URL Vercel actuellement observée ; la récupération externe du sitemap a échoué. | Choisir le domaine canonique avant configuration, vérifier réponse HTTP/XML réelle, URLs et exclusion des démos/brouillons. Ne pas supposer que le sitemap dynamique actuel fonctionne. Les pages publiques restent à contrôler dans HTML, robots et JSON-LD. |
| Catalogue | `/api/products/featured` et le carrousel d'accueil existent ; les produits démo sont filtrés par le service public. La sélection phare repose sur une liste de slugs codée en dur. | Rendre la sélection administrable sans changer le contrat ni la présentation mobile. Le filtre d'image du Pain andalous repose sur une URL interdite en dur : le remplacer par une gestion générique sans rétablir l'ancienne image. |
| Recherche et pagination | L'API accepte certains filtres et pagine ; elle charge jusqu'à 1 000 lignes avant une partie du filtrage. Le frontend récupère par défaut une page et filtre/trie localement ; seuls certains paramètres sont synchronisés à l'URL. | Une recherche ou un tri sur la première page ne couvre pas tout le catalogue. La correction fonctionnelle côté serveur est nécessaire dès le lot 1 ; indexation, performance et optimisation se poursuivent au lot 9. |
| Producteurs | `producers` et `producer_products` permettent des portraits et liens éditoriaux administrés ; ateliers et réservations ont leurs routes. `isPartnerSeller` est une donnée de maquette/type frontend, pas un modèle vendeur opérationnel. | Distinguer vendeur maison/partenaire de façon persistante ; une liaison éditoriale ne prouve ni propriété d'un produit, ni droit à commande, ni rôle producteur. Préserver les portraits, ateliers et `/atelier-producteurs`. |
| Panier et commandes | Panier et création de commande exigent une session. Le checkout actuel a quatre étapes. La RPC `create_order` calcule et écrit la commande de manière transactionnelle, avec idempotence et contrôles de stock. | Pas de panier invité ni de commande invitée réelle ; `orders.user_id` est obligatoire ; pas de sous-commandes par expéditeur, tarif multi-expéditeur, suivi invité sécurisé ni snapshots complets par vendeur. Ne pas remplacer la RPC sans préserver ses garanties. |
| Retours et factures | Des routes de retour et de facture existent pour client connecté/admin. Le générateur PDF utilise un dossier local ou temporaire et peut encore insérer `[À COMPLÉTER]` dans une facture si des coordonnées manquent. | **Risque ouvert : ne pas considérer ces factures comme conformes.** Le générateur n'a pas été modifié pour ne pas interrompre silencieusement la facturation existante ; décider avec le propriétaire s'il faut suspendre l'émission quand les informations obligatoires manquent, puis faire valider le modèle. Une instance serverless ne garantit pas la persistance du fichier. Prévoir stockage privé durable ou régénération sûre et rattacher les retours aux bonnes lignes/sous-commandes. |
| Identités et sécurité | `app_users` ne prévoit que `customer` et `admin` ; les routes admin utilisent `protect`/`admin`. Les appels Supabase côté serveur utilisent un rôle privilégié. | Ajouter le rôle producteur par décision administrative uniquement et vérifier la propriété côté serveur à chaque lecture/mutation. Le rôle privilégié ne dispense pas de contrôles applicatifs. La carte Leaflet interpole des champs produit dans du HTML : risque d'injection à traiter et tester ; aucune exploitation n'a été réalisée. |
| Simulation | `/producteur` et `/apercu/candidatures` sont des écrans fictifs en mémoire. La CSP, le transport et la garde serveur isolent les aperçus ; l'API est volontairement bloquée en Preview. | Ce n'est pas un portail réel. Le catalogue/annuaire de cet aperçu sont désormais vides ; les parcours fictifs restent étiquetés et ne doivent recevoir aucune donnée réelle. Ne pas retirer la garde pour brancher la production. |
| Paiement et marketing | COD et module Paymee existent dans le code ; la newsletter enregistre actuellement une demande dans `contact_messages`. | Aucun prestataire en ligne n'est choisi pour la nouvelle abstraction ; ne pas supposer Paymee choisi. Favoris, avis d'achat vérifié, désabonnement et marketing basé sur preuves restent à construire ou à vérifier. |
| Formats et tests | Plusieurs montants de commande utilisent trois décimales, mais certains écrans historiques utilisent deux décimales ; les ateliers ont une précision SQL différente. Suites Vitest/Jest et tests SQL PGlite disponibles. | Uniformiser l'affichage DT à trois décimales et vérifier les arrondis au serveur. Les tests existants ne prouvent pas les nouveaux parcours, les autorisations producteur ou la conformité légale. |

## 3. Principes de conception et dépendances

1. **Configuration explicite :** une valeur non fournie reste absente, administrable et documentée ; aucun montant, frais, délai, engagement ou règle légale n'est inféré. Masquer sa valeur publique. Si elle est indispensable pour passer commande, bloquer cette opération avec un message honnête plutôt que calculer un faux total. L'ouverture publique de documents légaux incomplets nécessite une validation juridique préalable.
2. **Une seule source de vérité :** Supabase reste le stockage opérationnel. Tous les prix, frais, stocks, rôles, promotions et statuts sont recalculés/validés côté serveur ; le navigateur ne fait pas autorité. Utiliser des millièmes entiers ou `numeric` pour les calculs, avec règles d'arrondi documentées et testées.
3. **Données historiques :** migrations additives et réversibles lorsque possible ; sauvegarde et stratégie de restauration explicites sinon. Ne pas attribuer silencieusement tous les produits historiques à un vendeur sans confirmation du propriétaire. Préserver URLs, identifiants, commandes, numéros et factures existantes.
4. **Droits :** visiteur, client, producteur et administrateur disposent d'une matrice de permissions testée ; un producteur n'accède qu'à ses propres entités. L'inscription publique ne choisit jamais le rôle producteur. Les justificatifs sont privés, avec accès contrôlé et URL signées de courte durée ; aucun numéro de pièce d'identité en champ libre.
5. **Avant les parcours réels en aperçu :** isoler complètement secrets, base, stockage, e-mails et fournisseurs ; données synthétiques seulement. Un projet Supabase de préproduction dédié, distinct de la production, est recommandé. Aucun environnement dédié à cette branche n'a été confirmé ; sa création/configuration et son éventuel coût nécessitent accord. Garder la garde existante tant que cette isolation n'est pas prouvée, sans exposer la production au lien d'aperçu.
6. **Plan de transition :** les écrans de simulation et les futurs écrans réels doivent rester explicitement distincts. On ne présentera jamais une simulation comme une commande, une candidature, un paiement ou un reversement réel.

## 4. Lots proposés et critères d'acceptation

Chaque lot est réalisé et vérifié avant le suivant ; aucun délai de livraison du projet n'est promis dans ce plan. Les noms de fichiers ci-dessous sont des points de départ, pas une liste exhaustive.

### Lot 0 — informations, conformité et SEO
- Brancher de vraies pages FAQ, livraison/retours, mentions légales et CGV sur des données confirmées, sans marqueurs visibles ; permettre la gestion des valeurs absentes. Vérifier aussi Contact, pied de page, panier et facture pour éviter les coordonnées et promesses non validées.
- Aligner `company.ts`, `AppRouter.tsx`, `Footer.tsx`, `SeoController.ts`, `SeoService.ts`, `RouteMetadata.tsx` et `vercel.json` ; sitemap dynamique basé sur les contenus effectivement publiés, robots, canoniques, Open Graph et JSON-LD cohérents ; contrôler chaque lien et les routes historiques.
- **Vert si :** textes obligatoires et identité approuvés, aucune valeur fictive, liens et statuts HTTP vérifiés, sitemap/robots/canoniques testés sur le domaine validé, contrôles visuels et tests complets réussis. **Bloqué aujourd'hui** par l'identité légale, le domaine et les politiques non confirmés.

### Lot 1 — catalogue hybride et panier invité
- Ajouter le modèle vendeur maison/partenaire et ses contraintes, boutique de producteur, filtres/recherche/tri synchronisés avec l'URL et fonctionnels sur l'ensemble du catalogue ; ajouter un panier invité compatible avec le panier connecté.
- Rendre la sélection phare administrable tout en conservant `/api/products/featured`, l'ordre et le carrousel mobile. Préserver l'affichage des produits réels et le fallback image ; supprimer la blacklist d'URL seulement avec une solution générique qui ne réintroduit pas l'ancienne image.
- **Dépendances :** plan validé, classification des produits existants et propriétaire/expéditeur des produits précisés. Tests : rétrocompatibilité API, données existantes, filtres multi-pages, URL retour/rechargement, fusion du panier, images et mobile.

### Lot 2 — commande invitée COD multi-expéditeurs
- Étendre le checkout existant à l'invité en quatre étapes, commande principale unique et sous-commandes par expéditeur, frais/délais explicites, calculs serveur, snapshots de prix/conditions/vendeur, stocks et idempotence transactionnels.
- Prévoir suivi invité protégé, factures, retours et e-mails fiables ; pas de faux succès si un service manque. Conservation et accès aux documents selon une politique validée.
- **Dépendances :** vendeur lot 1, zones/tarifs/seuils/délais par expéditeur, taxes, conditions COD et retours, identité de facturation et canal d'e-mail. Tests : concurrence, répétition, panne, accès non autorisé, paniers mixtes, arrondis, historiques et retours partiels.

### Lot 3 — candidatures et validation administrative
- Candidature persistante réelle, validation serveur, anti-spam, consentement/version des conditions, justificatifs privés, CRM et traitement administratif. Attribution contrôlée et auditée du rôle producteur ; aucune auto-attribution par inscription.
- **Dépendances :** conditions et délais de réponse validés, documents réellement nécessaires et durée de conservation, stockage et notifications isolés. Tests : rôles, documents, liens expirés, refus/approbation et absence d'accès croisé.

### Lot 4 — espace producteur réel
- Espace authentifié et isolé par propriétaire : profil, produits/ateliers en brouillon, soumission et modération, sous-commandes autorisées et suivi de préparation. La publication reste exclusivement administrative.
- **Dépendances :** lots 1 à 3, procédures et droits précis, traçabilité par catégorie. Tests : producteur A contre B, brouillon jamais public, décisions admin, historique et parcours mobile.

### Lot 5 — administration hybride et reversements
- Gestion segmentée maison/partenaire, validation, commission calculée sur des règles approuvées, suivi des reversements **manuels** et uniquement éligibles, ajustements/retours, export CSV et audit des opérations. Promotions et tableaux calculés sur des données réelles.
- **Dépendances :** base, assiette, taxes, remboursements, périodes et déclencheurs validés ; snapshots lot 2. Tests : éligibilité, double traitement, corrections, CSV sûr et séparation des rôles.

### Lot 6 — paiements en ligne facultatifs
- Créer une interface de fournisseur et n'activer que le prestataire choisi et configuré. Vérifier les retours serveur et leur idempotence ; afficher l'indisponibilité si non configuré, sans paiement simulé.
- **Dépendances :** choix explicite du propriétaire, documentation et environnement de test du fournisseur, URLs de retour, conditions financières. Les secrets seront configurés hors conversation. Tests de callbacks, échecs, annulations et rejouements.

### Lot 7 — compte et relation client
- Favoris, avis soumis après achat vérifié et modérés selon les règles choisies ; newsletter avec consentement et désabonnement réels. Aucune note ou preuve sociale inventée.
- **Dépendances :** règles de vérification, modération et conservation, émetteur de newsletter et conformité. Tests d'accès, d'achat vérifié, de consentement et de désabonnement.

### Lot 8 — contenus et engagements vérifiables
- Informations d'origine, engagements justifiés et traçabilité adaptés au produit ; blog, ateliers et coffrets édités manuellement et publiés après validation. Ne pas inventer de portrait, badge, statistique ou promesse.
- **Dépendances :** justificatifs et droits sur contenus, critères objectifs, règles d'atelier/coffret, origine et traçabilité. Tests d'absence des brouillons et de maintien des URLs existantes.

### Lot 9 — robustesse, performance et accessibilité
- Optimiser recherche/pagination serveur déjà fonctionnelles depuis le lot 1 ; index et mesures, images et fallback robustes, accessibilité clavier/lecteurs d'écran et mouvement réduit, validation et contrôle des traductions, sécurité et documentation.
- Corriger les diagnostics TypeScript/ESLint hérités et les risques de rendu HTML ; tests de charge raisonnés, sécurité négative et non-régression. **Vert si :** contrôles documentés réussis et limites résiduelles acceptées explicitement.

## 5. Livraison et validation de chaque lot

- Tests unitaires et intégration frontend/backend ; tests SQL sur base jetable, incluant transactions, idempotence et accès négatifs. Les tests mockés ne remplacent pas un parcours réel sur une préproduction isolée.
- Vérifications visuelles et parcours aux largeurs mobiles et desktop, clavier, absence de débordement ; état vide, erreur, lent et rechargement. Tester les liens et préserver le compte, le panier, le carrousel, `/atelier-producteurs` et les URLs en place.
- Revue des migrations, de leur ordre et rollback ; contrôle de l'absence de secrets et de données réelles. Aucun test destructif sur la production.
- À chaque livraison : liste des fichiers/migrations, commandes et résultats, paramètres manquants, limites, commit, état du déploiement, même URL d'aperçu et validation du propriétaire. Pas de passage au lot suivant tant que le lot courant n'est pas vert.
- Bilan final : migrations et rollback, variables d'environnement par environnement sans valeurs secrètes, résultats de tests, parcours vérifiés et restrictions restantes.

## 6. Informations et décisions à demander au propriétaire

Ces questions doivent être résolues avant le lot indiqué. Il est possible de répondre progressivement ; aucune valeur manquante n'est inventée.

**Avant le lot 0 :**
1. Raison sociale, forme juridique, registre/identifiant fiscal, adresse du siège, contacts, hébergeur contractuel et contact protection des données ; autres mentions applicables selon validation juridique.
2. Domaine canonique exact et éventuelles redirections : le site Vercel observé et le domaine figurant actuellement dans robots ne doivent pas être considérés interchangeables sans confirmation. Adresses des réseaux sociaux réellement utilisés.
3. Textes validés ou éléments nécessaires pour CGV, livraison, retours/réclamations et confidentialité : zones, coûts, seuils, délais, exceptions, procédure, adresse et remboursement. Confirmer ou corriger explicitement les réglages de livraison actuellement observés, sans supposer qu'ils ont été approuvés. Pour les factures, faut-il suspendre leur émission tant que les mentions obligatoires ne sont pas disponibles et validées ?

**Avant les lots 1–5 :**
4. Classification des produits actuels et règles de propriété/expédition ; zones, frais, seuils et délais pour chaque expéditeur ; répartition des remises et frais de retour.
5. Commission et assiette, frais éventuels, fiscalité, critères d'éligibilité et calendrier de reversement manuel ; délais de préparation et réponse aux candidatures ; traitement des annulations, litiges et remboursements.
6. Documents réellement requis, accès, durée de conservation, personne habilitée à approuver, règles des contenus et canal de notifications. Les justificatifs doivent rester privés ; ne pas envoyer de pièce ni de secret dans la conversation.

**Avant les lots 6–8 :**
7. Prestataire de paiement choisi ou décision de rester en COD ; environnement de test, sans communiquer de clés dans la conversation.
8. Règles de modération des avis, consentements et désabonnement newsletter, critères vérifiables des engagements, contenus/portraits autorisés et modalités des ateliers/coffrets.

**Environnement :** confirmer le recours à une préproduction Supabase séparée avec données fictives et valider les éventuels coûts avant création/configuration. Tant qu'elle n'est pas prête, l'aperçu reste isolé et l'API bloquée.

## 7. Vérification de la correction préalable

Cette correction ne livre aucun parcours réel ni aucun lot complet. Fichiers concernés :

- Documentation : `docs/cartographie-et-plan-hybride.md`, `docs/partenaires-apercu.md`.
- Informations et apparence : `frontend/src/components/{Footer,MapView}.tsx`, `frontend/src/pages/utilisateur/{About,Carte,Contact,Home,Products}.tsx`. Les images externes des catégories et la carte ne sont pas chargées dans l'aperçu isolé ; la carte existante hors aperçu n'est pas supprimée.
- Checkout et notifications : `frontend/src/pages/utilisateur/{Panier,Paiement,OrderSuccess}.tsx`, `frontend/src/utils/pricing.ts`, `backend/src/utils/emailService.ts`. Aucun tarif ni règle de calcul n'a été changé. Quand les réglages renvoyés au navigateur sont absents, erronés ou incomplets, les montants de repli ne sont plus affichés ; la confirmation déjà bloquée en cas d'erreur l'est aussi pour une réponse incomplète. Le repli **serveur** reste une limite distincte. L'ancienne mention d'acceptation de CGV non accessibles a été retirée ; les CGV approuvées et leur recueil restent à mettre en place.
- Simulation et serveur local : `frontend/src/features/partnerPreview/{PartnerDemoContext,sandbox}.ts(x)`, `frontend/src/pages/utilisateur/{Partenaires,PartnerApplication,ProducerPortalPreview}.tsx`, `frontend/src/pages/admin/PartnerApplicationsPreview.tsx`, `frontend/vite.config.ts` ; suppression des propositions chiffrées de `partnerPolicy.ts`. Le serveur local du build bloque désormais aussi les accès directs à l'API, aux fichiers et au SEO.
- Tests : `frontend/src/components/MapViewPreview.test.tsx`, `frontend/src/pages/utilisateur/{Home,PublicInformation,CheckoutFlow}.test.tsx`, `frontend/src/features/partnerPreview/{PartnerPreview,sandbox,previewServer}.test.ts(x)`, `frontend/src/utils/pricing.test.ts`, `backend/src/tests/orderReferences.test.ts`.

Résultats locaux :

- Frontend : **318 tests réussis** avec `npm test -- --maxWorkers=1`. Un premier lancement simultané aux builds a dépassé le délai de deux tests ; la suite complète relancée seule a réussi.
- Backend : **191 tests réussis**, build TypeScript réussi ; tests SQL PGlite `test:checkout-sql` et `test:order-numbers` réussis. Le test optionnel de concurrence PostgreSQL n'a pas été exécuté faute de base locale jetable. Les suites historiques Mongo exclues par la configuration Jest ne sont pas comprises dans ces chiffres.
- Builds frontend Preview et non isolé réussis localement, avec avertissement de taille de bundle. Typecheck frontend **non vert** : 27 diagnostics hérités contre 37 sur le commit `382fb66` (avant cette correction), aucun nouveau diagnostic après normalisation. ESLint ciblé réussi hors `Products.tsx`, dont les quatre diagnostics sont inchangés par rapport à ce même commit ; le lint global n'a pas été déclaré vert.
- Vérification navigateur locale sans interception réseau et sans désactivation de la sécurité Web, à 320, 375, 768, 1 024 et 1 440 px : pages partenaire, contact, histoire, carte, accueil, reversements et parcours de candidature/approbation simulé ; aucun débordement horizontal détecté sur la page partenaire, aucune erreur JavaScript et aucune requête API/externe observée sur ces parcours. Le catalogue livré restant vide, un second contrôle injecte uniquement dans le navigateur local huit produits synthétiques : défilement automatique du carrousel vérifié à 320/375 px, grille vérifiée à 768/1 024/1 440 px, sans appel API/externe. Le geste tactile physique n'a pas été testé.
- CSP du build local : quatre sondes volontaires vers un serveur tiers local (image, iframe, XHR et formulaire) ont déclenché les violations attendues ; le serveur de test n'a reçu aucune requête. Le transport simulé bloque également un `fetch` externe. Ce contrôle ciblé ne constitue ni un audit de sécurité exhaustif ni une validation du déploiement Vercel protégé.

Aucune migration ni changement de données de production n'a été effectué. Les liens FAQ et livraison/retours, le sitemap, les factures potentiellement incomplètes, les politiques légales et les autres écarts du tableau ci-dessus restent à traiter au lot 0. Les parcours réels de checkout et de facturation n'ont pas été exécutés contre la production.

## 8. Hors périmètre

Pas de fidélité à points, parrainage, comparateur, chat temps réel, notifications push, application native/PWA, multidevise, export international, publication automatique, recommandations IA ni changement de framework.
