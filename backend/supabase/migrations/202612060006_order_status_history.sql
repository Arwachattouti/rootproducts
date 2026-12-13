-- P2-5 — Historique des statuts de commande
--
-- Constat : `orders` ne conserve que son statut courant. Un client qui demande
-- « quand ma commande est-elle partie ? » n'a aucune réponse, et l'admin ne
-- peut pas savoir qui a changé quoi, ni quand.
--
-- Cette migration est ADDITIVE : nouvelle table, aucun changement sur `orders`.
-- `orders.status` reste la source de vérité pour l'état courant ; l'historique
-- est un journal en ajout seul.
--
-- Retour arrière (à exécuter manuellement si nécessaire) :
--   drop table if exists public.order_status_history;
--
-- Déploiement : appliquer AVANT de déployer le backend qui écrit dans cette
-- table. Le backend tolère son absence (voir OrderService.recordStatusChange).

create table if not exists public.order_status_history (
  id            text primary key default gen_random_uuid()::text,
  order_id      text not null references public.orders(id) on delete cascade,
  -- Statut avant/après. `from_status` est nul pour la création de la commande.
  from_status   text,
  to_status     text not null check (to_status in ('pending','confirmed','shipped','delivered','cancelled')),
  -- Qui a fait le changement : identifiant du compte admin, ou 'system'
  -- (annulation automatique, paiement, échéance). Jamais l'e-mail.
  changed_by    text not null default 'system',
  note          text,
  created_at    timestamptz not null default now()
);

-- Lecture habituelle : « l'historique de cette commande, du plus récent au plus
-- ancien ». L'index composite couvre exactement cette requête.
create index if not exists order_status_history_order_idx
  on public.order_status_history (order_id, created_at desc);

alter table public.order_status_history enable row level security;

-- Reprise : chaque commande existante reçoit une ligne « création » afin que
-- l'historique ne commence pas au milieu du guichet. Le statut courant est
-- utilisé comme statut d'arrivée, sans prétendre connaître les étapes passées.
insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
select o.id, null, o.status, 'system', 'Reprise : état de la commande au moment de la mise en place de l''historique.'
from public.orders o
where not exists (
  select 1 from public.order_status_history h where h.order_id = o.id
);
