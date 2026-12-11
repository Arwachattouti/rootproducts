/** Informations ROOT history à compléter par le propriétaire avant publication. */
export const company = {
  brandName: 'ROOT history',
  country: 'Tunisie',
  siteUrl: '[À COMPLÉTER]',
  legalName: '[À COMPLÉTER]',
  legalForm: '[À COMPLÉTER]',
  shareCapital: '[À COMPLÉTER]',
  registrationNumber: '[À COMPLÉTER]',
  taxNumber: '[À COMPLÉTER]',
  address: '[À COMPLÉTER]',
  postalAddress: '[À COMPLÉTER]',
  contactEmail: '[À COMPLÉTER]',
  contactPhone: '[À COMPLÉTER]',
  hostingProvider: '[À COMPLÉTER]',
  privacyContact: '[À COMPLÉTER]',
  mediationContact: '[À COMPLÉTER]',
  deliveryZones: '[À COMPLÉTER]',
  deliveryTimes: '[À COMPLÉTER]',
  deliveryFees: '[À COMPLÉTER]',
  returnPolicy: '[À COMPLÉTER]',
  socialLinks: {
    facebook: null as string | null,
    instagram: null as string | null,
    tiktok: null as string | null,
  },
} as const;

export const getSiteUrl = (): string => {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined;
  if (configured && /^https:\/\//.test(configured)) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
};

export const isCompanyValueComplete = (value: string): boolean =>
  value.trim().length > 0 && !value.includes('[À COMPLÉTER]');

/**
 * Valeur publiable : renvoie `null` tant que le propriétaire n'a pas renseigné
 * l'information. Les pages publiques n'affichent alors rien (ou un renvoi vers
 * le formulaire de contact) au lieu du marqueur interne « [À COMPLÉTER] »,
 * qui était visible tel quel par les visiteurs et les moteurs de recherche.
 */
export const displayCompanyValue = (value: string): string | null =>
  isCompanyValueComplete(value) ? value : null;

/** Bloc « coordonnées » du pied de page : masque ce qui n'est pas renseigné. */
export const contactDetails = () => ({
  address: displayCompanyValue(company.address),
  country: company.country,
  phone: displayCompanyValue(company.contactPhone),
  email: displayCompanyValue(company.contactEmail),
});
