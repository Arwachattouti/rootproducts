import { Link } from 'react-router-dom';

const pages = [
  ['Accueil', '/'], ['Boutique', '/products'], ['Notre histoire', '/about'], ['Carte', '/carte'],
  ['Journal', '/blog'], ['Nos producteurs', '/producteurs'], ['Ateliers & visites', '/ateliers'],
  ['Carnets de terroir (atelier de démonstration)', '/atelier-producteurs'], ['Contact', '/contact'],
  ['Questions fréquentes', '/faq'],
  ['Livraison et retours', '/livraison-retours'],
  ['Mentions légales', '/mentions-legales'],
  ['Conditions générales de vente', '/conditions-generales-de-vente'],
  ['Politique de confidentialité', '/privacy'],
  ['Préférences de confidentialité', '/privacy/preferences'],
];

const SiteMapPage = () => (
  <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Plan du site</h1>
    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
      {pages.map(([label, path]) => <li key={path}><Link className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-[#357A32] underline" to={path}>{label}</Link></li>)}
    </ul>
  </main>
);

export default SiteMapPage;
