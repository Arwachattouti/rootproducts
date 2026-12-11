-- =====================================================================
--  Fiche produit : informations d'achat réellement renseignées
--
--  Constat (audit du 6 décembre 2026, P1-7) :
--   * `products.benefits` contient des allégations santé en vrac, affichées
--     sous le titre « Bienfaits » sans aucune réserve ni avertissement ;
--   * les allergènes, les conditions de conservation et la date de durabilité
--     minimale n'existent PAS en base : la fiche produit ne peut donc pas
--     répondre à ces trois questions, alors qu'elles sont obligatoires dans
--     l'étiquetage alimentaire (règlement UE 1169/2011, IN 1169/2011).
--
--  Ce que cette migration ajoute :
--   * `allergens`  : texte libre, liste d'allergènes réellement présents ;
--   * `storage`    : conditions de conservation déclarées par le producteur ;
--   * `best_before`: durée de conservation / DDM, en texte (« 12 mois »).
--
--  Les trois colonnes sont NULLABLES et sans valeur par défaut : tant que le
--  producteur ne les a pas renseignées, la fiche n'affiche RIEN. Aucune
--  mention « sans allergène » ni « à conserver au frais » n'est inventée.
--
--  Aucune donnée existante n'est modifiée : la migration est purement
--  additive.
--
--  ---------------------------------------------------------------------
--  RETOUR ARRIÈRE (à exécuter en cas de problème) :
--
--    begin;
--      alter table public.products drop column if exists best_before;
--      alter table public.products drop column if exists storage;
--      alter table public.products drop column if exists allergens;
--    commit;
--
--  Les colonnes étant nouvelles et vides au moment du retour arrière,
--  aucune saisie du back-office n'est perdue si l'opération est faite
--  avant la première saisie.
--  ---------------------------------------------------------------------
-- =====================================================================

alter table public.products
  add column if not exists allergens text,
  add column if not exists storage text,
  add column if not exists best_before text;

comment on column public.products.allergens is
  'Allergènes déclarés par le producteur (texte libre). NULL = non renseigné, rien n''est affiché.';
comment on column public.products.storage is
  'Conditions de conservation déclarées. NULL = non renseigné.';
comment on column public.products.best_before is
  'Durée de conservation / DDM déclarée, en texte. NULL = non renseigné.';
