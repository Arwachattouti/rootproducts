/**
 * P1-26 (audit Phase 1) : `/placeholder.png` était référencé trois fois mais
 * n'existait pas dans `public/` — chaque produit sans photo affichait une image
 * cassée. Un seul chemin neutre est désormais utilisé partout.
 */
export const PRODUCT_IMAGE_PLACEHOLDER = '/images/placeholder.svg';

/** URL d'affichage d'une photo produit, avec repli sûr. */
export const productImage = (url?: string | null): string =>
  url && url.trim() ? url : PRODUCT_IMAGE_PLACEHOLDER;
