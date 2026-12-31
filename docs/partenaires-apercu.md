# Aperçu isolé du parcours partenaire

Cet aperçu est une **maquette interactive**, pas une mise en service des lots 3 et 4. Il ne doit contenir que des informations et fichiers fictifs. Il n'active pas les candidatures réelles. Les liens administrateur et producteur sont libres d'accès dans la maquette et ne constituent pas des espaces privés opérationnels.

## Parcourir la simulation

- `/partenaires` : présentation et **proposition de conditions provisoires**, non contractuelles.
- `/partenaires/candidature` : formulaire simulé, avec données fictives préremplies possibles.
- `/apercu/candidatures` : traitement et validation fictifs ; aucun compte ou e-mail réel.
- `/producteur` : commandes, reversements, messages et brouillons fictifs ; aucune publication réelle. Dans « Mes produits », le formulaire contient une proposition d'attributs de traçabilité, visibles en aperçu et dans la validation simulée.

L'état ne vit que dans la mémoire de l'onglet jusqu'au rechargement. Seuls les noms des fichiers sélectionnés sont retenus dans la simulation, pas leur contenu. Les pages de simulation sont marquées `noindex`.

## Propositions modifiables avant validation

### §3 — Conditions commerciales

Ces hypothèses sont **des propositions de travail, ni des conditions applicables ni des conseils juridiques ou fiscaux**. Elles doivent être revues avant toute candidature réelle :

| Rubrique | Proposition pour la maquette |
| --- | --- |
| Commission | 15 % du montant encaissé des produits après remises, hors livraison et taxes applicables. |
| Frais | Pas de frais d'inscription ni d'abonnement ; expédition directe à la charge du producteur ; frais d'une livraison organisée par ROOT indiqués au client. Autres frais seulement après accord écrit préalable. |
| Préparation | Deux jours ouvrés après confirmation de la sous-commande, selon le mode convenu : remise à ROOT ou expédition directe. |
| Reversement | Mensuel, au plus tard le 10e jour ouvré du mois suivant, pour les commandes livrées et encaissées, après commission et remboursements ou ajustements convenus. Traitement fiscal à vérifier. |
| Retours et réclamations | Signalement demandé idéalement sous sept jours calendaires après réception, sans limitation des droits légaux ou garanties ; prise en charge déterminée selon la cause et le transporteur après échange. |
| Réponse à candidature | Cinq jours ouvrés après réception du dossier complet, à titre indicatif. |

Les valeurs et textes affichés sont centralisés dans `frontend/src/features/partnerPreview/partnerPolicy.ts`. En modifiant les valeurs numériques, l'exemple pédagogique de reversement et les délais affichés ailleurs dans la simulation restent cohérents. L'exemple suppose une base de 100 DT, sans remboursement ni ajustement : commission 15 DT et net illustratif 85 DT. Ce n'est ni un calcul comptable ni un virement.

### §5 — Attributs de traçabilité

La proposition comprend : origine des matières premières, numéro de lot, date de fabrication ou récolte, date limite ou DDM si applicable, poids net ou contenance, ingrédients, allergènes, conditions de conservation, méthode de production, labels ou certifications facultatifs. Il faut adapter les champs et leur caractère obligatoire au type de produit et aux exigences applicables ; ils ne sont pas des validations réglementaires.

Pour modifier les attributs, adapter le type et la synthèse dans `frontend/src/features/partnerPreview/traceability.ts`, les champs dans `TraceabilityFields.tsx` et les tests associés. Ils sont seulement en mémoire dans la maquette : aucun stockage ou traitement réel n'est mis en place.

## Lancer l'aperçu localement

Avec les dépendances du frontend installées, depuis `frontend/` :

```sh
env -i PATH="$PATH" HOME="$HOME" VITE_ISOLATED_PREVIEW=true npm run dev -- --host 0.0.0.0
```

Ne démarrez aucun backend et ne fournissez aucun identifiant de production. En mode `VITE_ISOLATED_PREVIEW=true`, le serveur Vite désactive ses proxys API/uploads, répond 503 aux requêtes directes correspondantes et sert une politique CSP qui limite les ressources externes et interdit les formulaires natifs. Le frontend simule ses lectures et bloque ses écritures ; la mesure d'audience et la traduction externe sont désactivées. Des garde-fous sont aussi prévus pour les builds Vercel Preview et les hôtes `*.vercel.app` autres que le domaine de production existant, avec une CSP injectée dès le chargement HTML et une garde backend. Ces mesures ne constituent pas un audit d'isolation complet et **ne remplacent pas un environnement sans secrets de production**.

## Avant toute mise en service

1. Faire modifier et valider juridiquement, fiscalement et commercialement les conditions proposées au §3, puis prévoir une acceptation de leur version publiée.
2. Faire valider les attributs du §5 et préciser les données et contrôles nécessaires selon les catégories de produits.
3. Concevoir et tester les modèles et règles serveur : rôle producteur, propriété et isolement des données, sous-commandes, droits, validation administrative, reversements, messagerie, candidatures et documents privés. Aucun de ces mécanismes réels n'est fourni par cette maquette.
4. Ajouter un stockage privé sécurisé pour les justificatifs, l'anti-spam et les notifications réelles ; tester les autorisations négatives et les effets de bord. Aucun produit ne doit être publié sans validation serveur par un administrateur.
5. Faire valider les portraits authentiques et leur consentement, puis tester l'accessibilité, les parcours et la non-régression. Prévisualiser dans un environnement sans secrets de production. Attendre une validation explicite avant toute production.
