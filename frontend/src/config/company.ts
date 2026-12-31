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

/** Une origine canonique doit être fournie explicitement après validation. */
export const normalizeSiteOrigin = (value: unknown): string => {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const reserved = ['localhost', 'example.com', 'example.net', 'example.org']
      .some((name) => host === name || host.endsWith(`.${name}`)) ||
      ['.localhost', '.example', '.invalid', '.test'].some((suffix) => host.endsWith(suffix));
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      reserved || host.endsWith('.') || !host.includes('.') || /^\d+(?:\.\d+){3}$/.test(host) || host.includes(':')) return '';
    return url.origin;
  } catch {
    return '';
  }
};

export const getSiteUrl = (): string => normalizeSiteOrigin(import.meta.env.VITE_SITE_URL);

export const isCompanyValueComplete = (value: string): boolean =>
  value.trim().length > 0 && !value.includes('[À COMPLÉTER]');
