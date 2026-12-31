# Préproduction et protection du projet Supabase existant

**Décision actuelle : conserver le projet Supabase déjà connecté et ses données.** La propriétaire indique qu’il est sur Free ; aucun coût, changement de forfait ou création de projet supplémentaire n’est autorisé sans nouvel accord. Les essais qui modifient des données ou exécutent des migrations utilisent une base locale jetable et des exemples clairement identifiés, pas la base en service. Les exemples ne sont pas des produits ni des commandes réels.

Le projet existant contient des données réelles. Le fait de réutiliser le même projet ne démontre pas que la Preview est isolée : elle ne doit recevoir ni clé privilégiée de production, ni accès en écriture à la base, au stockage, aux e-mails ou aux paiements. L’alias Vercel est protégé par authentification ; sa protection globale ne doit pas être modifiée.

**Exception de lecture demandée par la propriétaire :** le catalogue de l’aperçu charge les produits déjà publics via `GET /api/preview-catalog`. Le serveur d’aperçu lit uniquement l’API publique `https://rootproducts.vercel.app/api/products`, sans transmettre les cookies de l’aperçu ni utiliser de clé Supabase. Il élimine les produits marqués démo et limite les champs renvoyés ; notamment, les avis nominatifs, coordonnées, SKU et identifiants utilisateur ne sont pas copiés. Les photos publiques du compte Cloudinary existant peuvent être chargées par le navigateur, sans URL de provenance ; les autres origines externes d’image restent bloquées. Ce flux implique donc une lecture de la boutique publique et un fournisseur d’images externe : ce n’est plus un environnement « sans réseau ni données réelles ». Les variables effectivement configurées dans Vercel et l’isolation distante n’ont pas été auditées.

Les exemples de produits approuvés restent fictifs, clairement étiquetés et limités à la mémoire de l’onglet ; aucune commande n’est possible dans la maquette. Au contrôle en lecture seule, la base contenait 17 produits non démo et 6 fiches marquées démo, qui restent masquées. Les autres routes API, fichiers et sitemap restent bloqués en Preview. En Vite local isolé, même la lecture du catalogue public renvoie 503 sauf si un test la simule ; les contrôles locaux ne démontrent pas le fonctionnement distant.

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
