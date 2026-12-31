import { getSiteUrl } from '../config/company';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';

/** À utiliser seulement après chargement réussi d'un contenu public. */
export const publicContentRobots = (): string => isIsolatedPreview() ? 'noindex, nofollow' : 'index, follow';

/** Jamais d'URL canonique déduite de l'hôte ni exposée dans la simulation. */
export const getCanonicalUrl = (pathname: string): string | undefined => {
  const origin = getSiteUrl();
  if (isIsolatedPreview() || !origin || !pathname.startsWith('/') || pathname.startsWith('//') || /[?#\\\s]/.test(pathname)) {
    return undefined;
  }
  return `${origin}${pathname === '/' ? '/' : pathname.replace(/\/$/, '')}`;
};
