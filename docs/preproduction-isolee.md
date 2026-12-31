# Préproduction Supabase séparée — préparation sans création

**État : préparée sur le papier, pas créée ni reliée à l’aperçu.** La propriétaire souhaite d’abord une option gratuite ; aucun coût n’est autorisé sans nouvel accord. Elle indique que l’organisation `rootproducts` est sur le forfait Free. Le connecteur montre une organisation et un projet accessibles, mais ne fournit ni le forfait ni l’éligibilité ou les droits de facturation : une seule base visible ne garantit donc pas qu’une place gratuite soit disponible. Ne pas créer de ressource payante, changer l’abonnement ou modifier une organisation existante avant accord explicite.

## Coûts publics à confirmer avant décision

Tarifs Supabase consultés le 30 décembre 2026, en dollars américains :

- Le plan Free annonce jusqu’à deux projets actifs et une mise en pause après une semaine d’inactivité [1](https://supabase.com/pricing). Le plafond tient compte des projets Free dans les organisations dont les propriétaires ou administrateurs concernés sont membres, et les forfaits Free et payants ne peuvent pas être mélangés dans une même organisation [3](https://supabase.com/docs/guides/platform/billing-on-supabase) [5](https://supabase.com/docs/guides/platform/billing-faq.md). La disponibilité d’une place, le plan de l’organisation et l’éligibilité du compte restent inconnus.
- Le plan Pro est annoncé à partir de 25 USD/mois ; un projet supplémentaire est annoncé à partir de 10 USD/mois en Micro [1](https://supabase.com/pricing). La facture effective dépend du plan de l’organisation, des crédits encore disponibles, de la taille choisie, de l’usage, des taxes et des options.
- Une branche de prévisualisation Micro commence à 0,01344 USD/heure de calcul : environ 0,40 USD pour 30 heures ou 9,68 USD pour 720 heures, **hors abonnement, autres usages et taxes**. Le crédit de calcul ne couvre pas le calcul des branches et le plafond de dépenses ne les couvre pas [2](https://supabase.com/docs/guides/platform/manage-your-usage/branching). Ces montants sont des estimations de tarif public, pas un devis ni un plafond garanti.

La liste en lecture seule montre un environnement nommé `audit-phase2-test`, associé à une autre branche Git et signalé actif. Son statut de facturation réel et son usage ne sont pas connus. Il n’a pas été modifié ; ne pas le supprimer, le rattacher ou l’utiliser pour cette branche sans décision distincte.

## Vérifications encore nécessaires pour l’option gratuite

1. La propriétaire indique que l’organisation actuelle est en **Free** ; le connecteur ne permet pas de vérifier directement cette information. L’éligibilité à un projet gratuit supplémentaire et le prix affiché au moment de la création restent à vérifier dans le tableau de bord. Ne transmettre ni identifiant secret, ni mot de passe, ni donnée de paiement.
2. Le connecteur ne propose pas la création d’une organisation et la création d’un projet exige un mot de passe dans ses arguments visibles. Pour éviter de divulguer un secret, faire créer par la propriétaire une organisation Free et un projet vides via le tableau de bord, uniquement si Supabase confirme la gratuité et qu’elle souhaite poursuivre. Ne pas copier les données de production ni changer son forfait ; si l’écran indique un coût ou une place indisponible, s’arrêter.
3. Même sur Free, deux projets d’une même organisation partagent certains quotas. Un environnement séparé par organisation est préférable pour éviter que les essais n’épuisent des quotas utilisés par la boutique ; l’éligibilité au nombre de projets gratuits reste comptée selon les règles Supabase [3](https://supabase.com/docs/guides/platform/billing-on-supabase). Ne pas tester en charge la production ni créer de risque sur ses quotas.
4. Une fois le projet vide créé, le retrouver par la liste des projets du connecteur et vérifier son identité avant toute configuration ou migration. La gratuité, les droits et l’isolation complète des services restent à contrôler. Aucune ressource n’a été créée ni aucun changement apporté au projet existant pour cette préparation de préproduction.

## Proposition de préparation après vérification de la gratuité ou accord sur le budget

1. Privilégier un projet de préproduction distinct pour une durée longue, ou une branche temporaire pour un test court, après confirmation du plan, des droits, de la durée, du coût et des conditions de suppression. Ne copier aucune donnée ni aucun fichier de production.
2. Créer une base, un stockage, des utilisateurs et des identifiants distincts. Les secrets restent dans le gestionnaire sécurisé approprié, jamais dans le dépôt, les journaux, les URL ou la conversation. Si l’outil de création exige un mot de passe visible dans ses arguments, utiliser une procédure sécurisée plutôt que le divulguer.
3. Revoir et appliquer les migrations du dépôt dans le bon ordre uniquement sur la nouvelle base, puis générer des données synthétiques. Vérifier les droits et les protections négatives ; consigner la version du schéma et la procédure de reconstruction.
4. Désactiver les e-mails/SMS réels et tout fournisseur de paiement ou de stockage de production ; utiliser des doublures locales ou des environnements de test séparés. Aucun message ni paiement vers des tiers réels pendant les essais.
5. Conserver la garde actuelle de l’aperçu, qui bloque l’API, jusqu’à preuve de la séparation de la base, du stockage, des variables d’environnement et des fournisseurs. La configuration Vercel Preview ne doit jamais modifier celle de production.
6. Vérifier les parcours et autorisations avec données fictives, contrôler les sorties réseau et définir la durée de vie et les alertes de coût. Aucune migration, écriture, suppression ou test destructif sur la production.

Le projet distinct n’est pas une garantie d’isolation à lui seul : les secrets et tous les services périphériques doivent également être séparés et testés.
