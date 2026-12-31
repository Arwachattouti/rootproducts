import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { getSiteUrl } from '../config/company';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';

const publicTitles: Record<string, string> = {
  '/': 'Produits du terroir tunisien',
  '/products': 'Boutique',
  '/about': 'Notre histoire',
  '/contact': 'Contact',
  '/blog': 'Blog',
  '/carte': 'Carte des producteurs',
  '/producteurs': 'Nos producteurs',
  '/partenaires': 'Devenir producteur partenaire',
  '/plan-du-site': 'Plan du site',
  '/apercu/mentions-legales': 'Mentions légales — exemple',
  '/apercu/confidentialite': 'Confidentialité — exemple',
  '/apercu/cgv': 'Conditions de vente — exemple',
  '/apercu/faq': 'FAQ — exemple',
  '/apercu/livraison-retours': 'Livraison et retours — exemple',
};

const privatePatterns = [
  /^\/admin(?:\/|$)/, /^\/login$/, /^\/register$/, /^\/forgot-password$/, /^\/reset-password$/,
  /^\/account$/, /^\/panier$/, /^\/paiement$/, /^\/mes-commandes$/, /^\/commande(?:\/|$)/,
  /^\/order-success$/, /^\/order-confirmation$/,
  /^\/producteur(?:\/|$)/, /^\/apercu(?:\/|$)/, /^\/partenaires(?:\/|$)/,
];

const RouteMetadata = () => {
  const { pathname } = useLocation();
  const siteUrl = getSiteUrl();
  // Les conditions partenaires étant incomplètes, ces pages restent noindex.
  const isPrivate = isIsolatedPreview() || privatePatterns.some((pattern) => pattern.test(pathname));
  const staticTitle = publicTitles[pathname];
  const dynamicTitle = pathname.startsWith('/product/') ? 'Produit' : pathname.startsWith('/blog/') ? 'Article' : 'ROOT history';
  const title = `${staticTitle || dynamicTitle} | ROOT history`;
  const canonical = siteUrl ? `${siteUrl}${pathname === '/' ? '/' : pathname.replace(/\/$/, '')}` : undefined;
  const description = 'Découvrez des produits du terroir tunisien proposés par ROOT history et des producteurs locaux.';

  return <Helmet>
    <title>{title}</title>
    <meta name="robots" content={isPrivate ? 'noindex, nofollow' : 'index, follow'} />
    {!isPrivate && canonical && <link rel="canonical" href={canonical} />}
    {!isPrivate && <meta name="description" content={description} />}
    {!isPrivate && <meta property="og:site_name" content="ROOT history" />}
    {!isPrivate && <meta property="og:title" content={title} />}
    {!isPrivate && <meta property="og:description" content={description} />}
    {!isPrivate && canonical && <meta property="og:url" content={canonical} />}
    {!isPrivate && pathname === '/' && canonical && <script type="application/ld+json">{JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'ROOT history',
      url: siteUrl,
      logo: `${siteUrl}/images/logo-root-history.png`,
    })}</script>}
  </Helmet>;
};

export default RouteMetadata;
