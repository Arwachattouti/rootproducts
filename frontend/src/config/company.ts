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
