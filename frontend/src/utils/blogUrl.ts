/**
 * P1-22 : les articles étaient servis sous `/blog/<uuid>`. L'URL publique
 * utilise le slug quand la migration `202612060005` est appliquée ; sinon on
 * garde l'identifiant (aucun slug n'est recalculé côté navigateur).
 */
export const blogPath = (
  post: { slug?: string | null; _id?: string | null } | null | undefined,
): string => {
  const key = post?.slug?.trim() || post?._id?.trim();
  return key ? `/blog/${key}` : '/blog';
};
