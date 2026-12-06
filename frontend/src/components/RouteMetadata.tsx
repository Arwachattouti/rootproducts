import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { getSiteUrl } from '../config/company';

const publicTitles: Record<string, string> = {
  '/': 'Produits du terroir tunisien',
  '/products': 'Boutique',
  '/about': 'Notre histoire',
  '/contact': 'Contact',
  '/blog': 'Journal et conseils',
  '/carte': 'Carte des producteurs',
  '/legal': 'Mentions légales',
  '/privacy': 'Politique de confidentialité',
  '/terms': 'Conditions générales de vente',
  '/faq': 'Questions fréquentes',
  '/livraison-retours': 'Livraison et retours',
  '/plan-du-site': 'Plan du site',
};

const privatePatterns = [
  /^\/admin(?:\/|$)/, /^\/login$/, /^\/register$/, /^\/forgot-password$/, /^\/reset-password$/,
  /^\/account$/, /^\/panier$/, /^\/paiement$/, /^\/mes-commandes$/, /^\/commande(?:\/|$)/,
  /^\/order-success$/, /^\/order-confirmation$/,
];

const RouteMetadata = () => {
  const { pathname } = useLocation();
  const siteUrl = getSiteUrl();
  const isPrivate = privatePatterns.some((pattern) => pattern.test(pathname));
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
      logo: `${siteUrl}/images/logo.png`,
    })}</script>}
  </Helmet>;
};

export default RouteMetadata;
