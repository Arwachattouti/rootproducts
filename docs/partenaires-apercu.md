# Aperçu isolé du parcours partenaire

Cet aperçu est une **maquette interactive**, pas une mise en service des lots 3 et 4. Il ne doit contenir que des informations et fichiers fictifs. Il n'active pas les candidatures réelles. Les liens administrateur et producteur sont libres d'accès dans la maquette et ne constituent pas des espaces privés opérationnels.

## Parcourir la simulation

- `/partenaires` : présentation des rubriques du partenariat, sans conditions commerciales inventées.
- `/partenaires/candidature` : formulaire simulé, avec données fictives préremplies possibles.
- `/apercu/candidatures` : traitement et validation fictifs ; aucun compte ou e-mail réel.
- `/producteur` : commandes, messages et brouillons fictifs ; aucune publication réelle ni aucun reversement réel. Dans « Mes produits », le formulaire présente des attributs de traçabilité en mémoire, visibles en aperçu et dans la validation simulée.
- `/apercu/mentions-legales`, `/apercu/confidentialite`, `/apercu/cgv`, `/apercu/faq` et `/apercu/livraison-retours` : exemples signalés comme fictifs. L’identité et les contacts sont non fonctionnels ; le domaine `.example` n’est pas un canonique. Ces pages ne sont pas des conditions réelles et ne sont pas visibles hors aperçu isolé.

L'état ne vit que dans la mémoire de l'onglet jusqu'au rechargement. Seuls les noms des fichiers sélectionnés sont retenus dans la simulation, pas leur contenu. Les pages de simulation sont marquées `noindex`. Le catalogue et l’annuaire de l’aperçu sont volontairement vides : aucun prix ou producteur fictif n’y est présenté comme une offre. Les candidatures et sous-commandes fictives restent disponibles uniquement dans les écrans explicitement étiquetés « simulation ».

## Paramètres commerciaux à fournir

Les propositions chiffrées de la précédente maquette et leur exemple de calcul ont été retirés à la demande de la propriétaire : elles ne sont pas des règles approuvées. Le taux et l'assiette de commission, les frais partenaires, les délais de préparation, de réponse et de reversement, les zones et la politique de retour restent à fournir et à valider. La propriétaire a confirmé les réglages de la boutique : 5 DT standard, gratuit dès 25 DT et 10 DT express. Seul le standard est actuellement appliqué au checkout ; l'express n'est pas sélectionnable et sa règle de gratuité reste à décider. À terme les paramètres devront être administrables et provenir de la configuration, sans valeur inventée par défaut ; aucun versement réel n'est calculé dans cet aperçu.

Les attributs actuellement proposés dans la maquette devront également être confrontés aux besoins du §5 : saison/récolte, transformation, conservation, allergènes et histoire vérifiée, selon les produits et les obligations applicables. Ces champs ne sont pas une validation réglementaire. Leur type et leur synthèse se trouvent dans `frontend/src/features/partnerPreview/traceability.ts` et les contrôles dans `TraceabilityFields.tsx`.

## Lancer l'aperçu localement

Avec les dépendances du frontend installées, depuis `frontend/` :

```sh
env -i PATH="$PATH" HOME="$HOME" VITE_ISOLATED_PREVIEW=true npm run dev -- --host 0.0.0.0
```

Ne démarrez aucun backend et ne fournissez aucun identifiant de production. En mode `VITE_ISOLATED_PREVIEW=true`, le serveur Vite désactive ses proxys API/uploads, répond 503 aux requêtes directes correspondantes et sert une politique CSP qui limite les ressources externes et interdit les formulaires natifs. Le frontend simule ses lectures et bloque ses écritures ; la mesure d'audience et la traduction externe sont désactivées. Des garde-fous sont aussi prévus pour les builds Vercel Preview et les hôtes `*.vercel.app` autres que le domaine de production existant, avec une CSP injectée dès le chargement HTML et une garde backend. Ces mesures ne constituent pas un audit d'isolation complet et **ne remplacent pas un environnement sans secrets de production**.

## Avant toute mise en service

1. Faire définir et valider juridiquement, fiscalement et commercialement les paramètres du §3, puis prévoir une acceptation de leur version publiée.
2. Faire valider les attributs du §5 et préciser les données et contrôles nécessaires selon les catégories de produits.
3. Concevoir et tester les modèles et règles serveur : rôle producteur, propriété et isolement des données, sous-commandes, droits, validation administrative, reversements, messagerie, candidatures et documents privés. Aucun de ces mécanismes réels n'est fourni par cette maquette.
4. Ajouter un stockage privé sécurisé pour les justificatifs, l'anti-spam et les notifications réelles ; tester les autorisations négatives et les effets de bord. Aucun produit ne doit être publié sans validation serveur par un administrateur.
5. Faire valider les portraits authentiques et leur consentement, puis tester l'accessibilité, les parcours et la non-régression. Prévisualiser dans un environnement sans secrets de production. Attendre une validation explicite avant toute production.
