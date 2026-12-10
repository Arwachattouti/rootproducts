/**
 * Producteurs partenaires — déprécié.
 *
 * Ce registre statique n'est plus la source des portraits publics : les
 * producteurs vivent désormais en base de données et sont administrés depuis
 * /admin/producers (table `producers` + liaison `producer_products`).
 *
 * Le fichier est conservé (et vidé) pour éviter qu'un ancien import ne
 * ressuscite une source parallèle : plus aucune page ne doit publier de
 * producteur sans passer par l'API /api/producers.
 *
 * @deprecated Utiliser `useGetProducersQuery` / `useGetProducerBySlugQuery`
 * (voir frontend/src/state/apiService.ts) et le type `Producer` de
 * frontend/src/types/index.ts.
 */

export const publishedProducers: never[] = [];
