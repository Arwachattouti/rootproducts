/**
 * P1-22 (audit Phase 1) : les produits étaient servis sous
 * `/product/<uuid>` — illisible, non partageable, sans héritage de
 * référencement. L'URL publique utilise désormais le slug enregistré en base.
 *
 * Repli : quand la base ne renseigne pas encore de slug (données existantes),
 * on garde l'identifiant. Un slug n'est jamais recalculé ici : le serveur fait
 * autorité, un slug local créerait une seconde adresse pour la même fiche.
 */
export const productPath = (
  product: { slug?: string | null; _id?: string | null } | null | undefined,
): string => {
  const key = product?.slug?.trim() || product?._id?.trim();
  return key ? `/product/${key}` : '/products';
};

/**
 * P1-23 (pré-rendu) : le service de pré-rendu interroge l'API pour fabriquer
 * le HTML des robots sociaux. Il a besoin du même chemin que le front ; on
 * l'expose donc aussi sous forme de module pur, réutilisé par
 * `frontend/scripts/prerender.mjs` via un import dynamique côté Node.
 */
