# Aperçu isolé du parcours partenaire

Cet aperçu est une **maquette interactive**, pas une mise en service des lots 3 et 4. Il ne doit contenir que des informations et fichiers fictifs. Il n'active pas les candidatures réelles. Les liens administrateur et producteur sont libres d'accès dans la maquette et ne constituent pas des espaces privés opérationnels.

## Parcourir la simulation

- `/partenaires` : présentation des rubriques du partenariat, sans conditions commerciales inventées.
- `/partenaires/candidature` : formulaire simulé, avec données fictives préremplies possibles.
- `/apercu/candidatures` : traitement et validation fictifs ; aucun compte ou e-mail réel.
- `/producteur` : commandes, messages et brouillons fictifs ; aucune publication réelle ni aucun reversement réel. Dans « Mes produits », le formulaire présente des attributs de traçabilité en mémoire, visibles en aperçu et dans la validation simulée.
- `/apercu/mentions-legales`, `/apercu/confidentialite`, `/apercu/cgv`, `/apercu/faq` et `/apercu/livraison-retours` : exemples signalés comme fictifs. L’identité et les contacts sont non fonctionnels ; le domaine `.example` n’est pas un canonique. Ces pages ne sont pas des conditions réelles et ne sont pas visibles hors aperçu isolé.

L'état des candidatures et exemples ne vit que dans la mémoire de l'onglet jusqu'au rechargement. Pour les justificatifs de candidature, seul le nom des fichiers est retenu. La photo fictive d’un produit (JPEG, PNG ou WebP, 2 Mo maximum) reste en mémoire dans cet onglet pour son affichage et n’est jamais envoyée ; elle disparaît au rechargement. Les pages de simulation sont marquées `noindex`. Un exemple produit n’apparaît dans « Nos produits » qu’après sa validation simulée ; il est signalé « Exemple fictif » et ne peut pas être commandé. Un lien depuis l’administration simulée permet d’y accéder sans recharger l’onglet.

À la demande de la propriétaire, les produits déjà publics sont aussi présentés en lecture seule dans l’accueil et le catalogue de l’aperçu, avec la mention « Produit existant ». L’aperçu lit une liste de champs publics expurgée provenant de l’API publique de la boutique ; le flux ne transmet pas de cookies d’aperçu ni de clé à cette API. Une mise en cache serveur de 60 secondes et la limite historique de 1 000 produits s’appliquent ; prix et stocks sont indicatifs. Les photos publiques du compte Cloudinary existant peuvent être chargées sans en-tête `Referer`. Si la lecture échoue, l’interface l’indique sans présenter une liste vide comme un fait. Les fiches marquées démo dans la base restent masquées. L’annuaire de producteurs reste vide et les candidatures et sous-commandes fictives ne deviennent pas réelles.

## Paramètres commerciaux à fournir

Les propositions chiffrées de la précédente maquette et leur exemple de calcul ont été retirés à la demande de la propriétaire : elles ne sont pas des règles approuvées. Le taux et l'assiette de commission, les frais partenaires, les délais de préparation, de réponse et de reversement, les zones et la politique de retour restent à fournir et à valider. La propriétaire a confirmé les réglages de la boutique : 5 DT standard, gratuit dès 25 DT et 10 DT express. Seul le standard est actuellement appliqué au checkout ; l'express n'est pas sélectionnable et sa règle de gratuité reste à décider. À terme les paramètres devront être administrables et provenir de la configuration, sans valeur inventée par défaut ; aucun versement réel n'est calculé dans cet aperçu.

Les attributs actuellement proposés dans la maquette devront également être confrontés aux besoins du §5 : saison/récolte, transformation, conservation, allergènes et histoire vérifiée, selon les produits et les obligations applicables. Ces champs ne sont pas une validation réglementaire. Leur type et leur synthèse se trouvent dans `frontend/src/features/partnerPreview/traceability.ts` et les contrôles dans `TraceabilityFields.tsx`.

## Lancer l'aperçu localement

Avec les dépendances du frontend installées, depuis `frontend/` :

```sh
env -i PATH="$PATH" HOME="$HOME" VITE_ISOLATED_PREVIEW=true npm run dev -- --host 0.0.0.0
```

Ne démarrez aucun backend et ne fournissez aucun identifiant de production pour un contrôle local. En mode `VITE_ISOLATED_PREVIEW=true`, le serveur Vite désactive ses proxys API/uploads et répond 503 aux requêtes directes, y compris la lecture du catalogue : pour un test navigateur local, simuler cette réponse avec des fiches synthétiques. Le serveur Vercel Preview autorise uniquement la route de lecture publique décrite ci-dessus ; les autres routes sensibles restent bloquées. La CSP interdit les formulaires natifs et les connexions externes directes, mais permet les images publiques du compte Cloudinary indiqué. La mesure d'audience et la traduction externe sont désactivées. Ces mesures ne constituent pas un audit d'isolation complet et **ne remplacent pas un environnement sans secrets de production**.

## Avant toute mise en service

1. Faire définir et valider juridiquement, fiscalement et commercialement les paramètres du §3, puis prévoir une acceptation de leur version publiée.
2. Faire valider les attributs du §5 et préciser les données et contrôles nécessaires selon les catégories de produits.
3. Concevoir et tester les modèles et règles serveur : rôle producteur, propriété et isolement des données, sous-commandes, droits, validation administrative, reversements, messagerie, candidatures et documents privés. Aucun de ces mécanismes réels n'est fourni par cette maquette.
4. Ajouter un stockage privé sécurisé pour les justificatifs, l'anti-spam et les notifications réelles ; tester les autorisations négatives et les effets de bord. Aucun produit ne doit être publié sans validation serveur par un administrateur.
5. Faire valider les portraits authentiques et leur consentement, puis tester l'accessibilité, les parcours et la non-régression. Prévisualiser dans un environnement sans secrets de production. Attendre une validation explicite avant toute production.
