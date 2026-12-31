-- RETOUR ARRIÈRE PARTIEL, À TESTER SUR BASE JETABLE ET APRÈS SAUVEGARDE.
-- Suspendre temporairement le checkout et revenir d'abord à un backend qui
-- appelle create_order. Ce script retire la confirmation atomique du total :
-- l'ancien backend ne garantit donc pas que le prix vu par le client est encore
-- le bon. Ne pas reprendre les commandes sans décision et contrôle explicites.
--
-- La garde des tarifs et des prix de formats est conservée : restaurer le corps privé
-- comme RPC publique réactiverait ses replis implicites 5/25. Les colonnes
-- restent sans défaut, l'express reste nullable et aucune donnée n'est changée.
-- Les options non choisies restent aussi désactivées par défaut sur ligne neuve.
-- Le backend actuel échoue fermé tant que la RPC de confirmation est absente.
-- Pour réinstaller, rejouer la migration 202612300003 après avoir testé la
-- procédure et rapproché l'historique des migrations ; ne jamais exécuter sur
-- la production sans autorisation et plan de déploiement/retour documenté.
begin;
drop function if exists public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint);
revoke all on function public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)
  from public, anon, authenticated, service_role;
revoke all on function public.create_order(text,jsonb,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.create_order(text,jsonb,jsonb,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
