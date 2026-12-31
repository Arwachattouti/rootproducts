import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { getSiteUrl } from '../config/company';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';
import { getCanonicalUrl } from '../utils/canonical';

const publicTitles: Record<string, string> = {
  '/': 'Produits du terroir tunisien',
  '/products': 'Boutique',
  '/about': 'Notre histoire',
  '/contact': 'Contact',
  '/blog': 'Blog',
  '/carte': 'Carte des producteurs',
  '/producteurs': 'Nos producteurs',
  '/ateliers': 'Ateliers',
  '/atelier-producteurs': 'Atelier des producteurs',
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
  /^\/order-success$/, /^\/order-confirmation$/, /^\/privacy\/preferences$/,
  /^\/producteur(?:\/|$)/, /^\/apercu(?:\/|$)/, /^\/partenaires(?:\/|$)/,
];

const publicDynamicPatterns = [
  /^\/product\/[^/]+$/, /^\/blog\/[^/]+$/, /^\/producteurs\/[^/]+$/, /^\/ateliers\/[^/]+$/,
];

const RouteMetadata = () => {
  const { pathname } = useLocation();
  const siteUrl = getSiteUrl();
  // Les fiches dynamiques restent noindex sans canonique jusqu'à ce que leur
  // contenu public ait réellement été chargé par la page correspondante.
  const isDynamicRoute = publicDynamicPatterns.some((pattern) => pattern.test(pathname));
  const isKnownRoute = Boolean(publicTitles[pathname]) || isDynamicRoute;
  const isPrivate = isIsolatedPreview() || !isKnownRoute || privatePatterns.some((pattern) => pattern.test(pathname));
  const canIndex = !isPrivate && !isDynamicRoute;
  const staticTitle = publicTitles[pathname];
  const dynamicTitle = pathname.startsWith('/product/') ? 'Produit' : pathname.startsWith('/blog/') ? 'Article' : 'ROOT history';
  const title = `${staticTitle || dynamicTitle} | ROOT history`;
  const canonical = getCanonicalUrl(pathname);
  const description = 'Découvrez des produits du terroir tunisien proposés par ROOT history et des producteurs locaux.';

  return <Helmet>
    <title>{title}</title>
    <meta name="robots" content={canIndex ? 'index, follow' : 'noindex, nofollow'} />
    {canIndex && canonical && <link rel="canonical" href={canonical} />}
    {canIndex && <meta name="description" content={description} />}
    {canIndex && <meta property="og:site_name" content="ROOT history" />}
    {canIndex && <meta property="og:title" content={title} />}
    {canIndex && <meta property="og:description" content={description} />}
    {canIndex && canonical && <meta property="og:url" content={canonical} />}
    {canIndex && pathname === '/' && canonical && <script type="application/ld+json">{JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'ROOT history',
      url: siteUrl,
      logo: `${siteUrl}/images/logo-root-history.png`,
    })}</script>}
  </Helmet>;
};

export default RouteMetadata;
