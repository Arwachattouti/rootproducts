import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const Breadcrumbs: React.FC = () => {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter((x) => x);

  if (pathnames.length === 0) return null;

  // Mapping des noms de chemins pour une amlioration de l'affichage
  const pathMap: Record<string, string> = {
    products: 'Boutique',
    panier: 'Mon Panier',
    paiement: 'Paiement',
    about: 'Notre Histoire',
    contact: 'Contact',
    blog: 'Journal',
    account: 'Mon Compte',
    legal: 'Mentions Légales',
    privacy: 'Confidentialité',
    terms: 'CGV / CGU',
    product: 'Produit',
  };

  return (
    <nav className="flex px-4 sm:px-6 lg:px-8 py-4 bg-transparent text-gray-500 text-xs sm:text-sm font-medium overflow-x-auto whitespace-nowrap scrollbar-hide" aria-label="Breadcrumb">
      <ol className="flex items-center space-x-2 sm:space-x-4">
        <li>
          <div className="flex items-center">
            <Link to="/" className="hover:text-[#357A32] transition-colors flex items-center">
              <Home className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Accueil</span>
            </Link>
          </div>
        </li>

        {pathnames.map((value, index) => {
          const last = index === pathnames.length - 1;
          const to = `/${pathnames.slice(0, index + 1).join('/')}`;
          
          // On ignore l'ID du produit dans le breadcrumb car on a déjà "Produit"
          if (pathnames[index - 1] === 'product' || pathnames[index - 1] === 'blog') return null;

          const label = pathMap[value] || value;

          return (
            <li key={to}>
              <div className="flex items-center">
                <ChevronRight className="h-4 w-4 text-gray-500 flex-shrink-0 mx-1 sm:mx-2" />
                {last ? (
                  <span className="text-[#357A32] font-bold" aria-current="page">
                    {label}
                  </span>
                ) : (
                  <Link to={to} className="hover:text-[#357A32] transition-colors">
                    {label}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;
