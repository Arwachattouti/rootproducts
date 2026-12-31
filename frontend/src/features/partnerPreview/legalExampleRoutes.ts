export type LegalExampleKind = 'legal' | 'privacy' | 'terms' | 'faq' | 'delivery';

export const legalExampleLinks: Array<{ kind: LegalExampleKind; path: string; label: string }> = [
  { kind: 'legal', path: '/apercu/mentions-legales', label: 'Mentions légales' },
  { kind: 'privacy', path: '/apercu/confidentialite', label: 'Confidentialité' },
  { kind: 'terms', path: '/apercu/cgv', label: 'CGV' },
  { kind: 'faq', path: '/apercu/faq', label: 'FAQ' },
  { kind: 'delivery', path: '/apercu/livraison-retours', label: 'Livraison et retours' },
];
