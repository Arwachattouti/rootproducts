# Préproduction Supabase séparée — préparation sans création

**État : préparée sur le papier, pas créée ni reliée à l’aperçu.** La propriétaire autorise sa préparation sous réserve de valider les éventuels coûts. Le plan et les droits de facturation de l’organisation n’ont pas été déterminés par le connecteur ; aucun montant propre au compte n’est confirmé et aucun budget n’a été approuvé. Ne pas créer de ressource payante ni changer l’abonnement avant accord explicite.

## Coûts publics à confirmer avant décision

Tarifs Supabase consultés le 30 décembre 2026, en dollars américains :

- Le plan Free annonce jusqu’à deux projets actifs et une mise en pause après une semaine d’inactivité [1](https://supabase.com/pricing). La disponibilité d’une place gratuite, le plan de l’organisation et l’éligibilité du compte n’ont pas été vérifiés.
- Le plan Pro est annoncé à partir de 25 USD/mois ; un projet supplémentaire est annoncé à partir de 10 USD/mois en Micro [1](https://supabase.com/pricing). La facture effective dépend du plan de l’organisation, des crédits encore disponibles, de la taille choisie, de l’usage, des taxes et des options.
- Une branche de prévisualisation Micro commence à 0,01344 USD/heure de calcul : environ 0,40 USD pour 30 heures ou 9,68 USD pour 720 heures, **hors abonnement, autres usages et taxes**. Le crédit de calcul ne couvre pas le calcul des branches et le plafond de dépenses ne les couvre pas [2](https://supabase.com/docs/guides/platform/manage-your-usage/branching). Ces montants sont des estimations de tarif public, pas un devis ni un plafond garanti.

La liste en lecture seule montre un environnement nommé `audit-phase2-test`, associé à une autre branche Git et signalé actif. Son statut de facturation réel et son usage ne sont pas connus. Il n’a pas été modifié ; ne pas le supprimer, le rattacher ou l’utiliser pour cette branche sans décision distincte.

## Proposition de préparation après accord sur le budget

1. Privilégier un projet de préproduction distinct pour une durée longue, ou une branche temporaire pour un test court, après confirmation du plan, des droits, de la durée, du coût et des conditions de suppression. Ne copier aucune donnée ni aucun fichier de production.
2. Créer une base, un stockage, des utilisateurs et des identifiants distincts. Les secrets restent dans le gestionnaire sécurisé approprié, jamais dans le dépôt, les journaux, les URL ou la conversation. Si l’outil de création exige un mot de passe visible dans ses arguments, utiliser une procédure sécurisée plutôt que le divulguer.
3. Revoir et appliquer les migrations du dépôt dans le bon ordre uniquement sur la nouvelle base, puis générer des données synthétiques. Vérifier les droits et les protections négatives ; consigner la version du schéma et la procédure de reconstruction.
4. Désactiver les e-mails/SMS réels et tout fournisseur de paiement ou de stockage de production ; utiliser des doublures locales ou des environnements de test séparés. Aucun message ni paiement vers des tiers réels pendant les essais.
5. Conserver la garde actuelle de l’aperçu, qui bloque l’API, jusqu’à preuve de la séparation de la base, du stockage, des variables d’environnement et des fournisseurs. La configuration Vercel Preview ne doit jamais modifier celle de production.
6. Vérifier les parcours et autorisations avec données fictives, contrôler les sorties réseau et définir la durée de vie et les alertes de coût. Aucune migration, écriture, suppression ou test destructif sur la production.

Le projet distinct n’est pas une garantie d’isolation à lui seul : les secrets et tous les services périphériques doivent également être séparés et testés.
