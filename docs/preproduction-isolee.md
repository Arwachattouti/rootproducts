# Préproduction et protection du projet Supabase existant

**Décision actuelle : conserver le projet Supabase déjà connecté et ses données.** La propriétaire indique qu’il est sur Free ; aucun coût, changement de forfait ou création de projet supplémentaire n’est autorisé sans nouvel accord. Les essais qui modifient des données ou exécutent des migrations utilisent une base locale jetable et des exemples clairement identifiés, pas la base en service. Les exemples ne sont pas des produits ni des commandes réels.

Le projet existant contient des données réelles. Le fait de réutiliser le même projet ne démontre pas que la Preview est isolée : elle ne doit recevoir ni secrets de production, ni accès en écriture, ni stockage ou fournisseurs réels. Les gardes actuelles, qui bloquent l’API en Preview et simulent les lectures nécessaires à la maquette, restent en place. L’alias Vercel est protégé par authentification ; sa protection globale ne doit pas être modifiée. L’aperçu local actualisé est une simulation sans données réelles ; les routes API, fichiers et sitemap contrôlées y renvoient 503. Ces vérifications locales ne constituent pas une preuve d’isolation distante.

## État vérifié en lecture seule

- Le registre du projet existant contient `producers_and_workshops`, `checkout_reliability` et `order_numbers` ; la garde locale de livraison et la nouvelle recherche paginée n’y sont pas enregistrées.
- La fonction distante `create_order` n’a pas la garde `SHIPPING_SETTINGS_UNAVAILABLE` ; `create_order_with_confirmed_total` et `catalog_products_v1` sont absentes. Les colonnes nécessaires à la recherche existent, mais cela ne prouve pas une compatibilité complète ni les performances.
- Les migrations locales ont été testées sur PGlite, pas sur la base distante. L’application du backend de branche avant les migrations correspondantes casserait certains parcours : ne pas la déployer ainsi.
- Une branche Supabase appelée `audit-phase2-test` existe et est associée à une autre branche Git. Elle n’a pas été modifiée et ne doit pas être réaffectée ou supprimée sans décision distincte.

## Avant toute modification distante séparément autorisée

1. Rapprocher précisément le schéma et les fonctions distants avec chaque migration locale, sans collecter ni exposer de données personnelles ou de secrets. Examiner les dépendances de l’application déjà en service.
2. Préparer une sauvegarde vérifiée, une procédure de restauration et une fenêtre d’intervention ; définir l’ordre des migrations et des déploiements, les contrôles de droits, les conditions d’arrêt et un retour arrière compatible. La suppression d’une garde de checkout peut nécessiter l’arrêt temporaire des commandes.
3. Obtenir l’accord explicite de la propriétaire avant toute intervention sur la base ou mise en production. Ne jamais supprimer ou modifier les données existantes pour faciliter les tests. Toute donnée ajoutée doit comporter « démo » ou « exemple » dans son nom ou son ID.
4. Désactiver tout envoi réel d’e-mail/SMS ou paiement pendant les essais ; vérifier les secrets, le stockage et les flux réseau. Un projet Supabase partagé avec la boutique ne doit pas être présenté comme une préproduction isolée.
5. Contrôler le résultat en lecture seule et avec des parcours synthétiques non destructifs ; conserver les gardes de Preview tant que l’isolation de tous les services n’est pas démontrée.

## Analyse antérieure, non retenue pour cette demande

Un projet distinct avait été étudié comme option d’isolation. Ce n’est **pas** la solution demandée actuellement et aucune ressource n’a été créée pour elle. Les tarifs publics consultés le 30 décembre 2026 indiquaient des limites et conditions d’éligibilité pour les projets Free [1](https://supabase.com/pricing) [3](https://supabase.com/docs/guides/platform/billing-on-supabase), ainsi qu’une facturation distincte possible des branches de base [2](https://supabase.com/docs/guides/platform/manage-your-usage/branching). Ces indications ne sont ni un devis ni une autorisation de création. Ne pas créer de projet, de branche ou de ressource payante sans nouvelle décision de la propriétaire.
