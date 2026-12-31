import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Menu, Search, ShoppingCart, User, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import BrandLogo from './BrandLogo';
import { useGetCartQuery, useGetProductsQuery, useLogoutMutation } from '../state/apiService';
import { selectUser } from '../state/slices/userSlice';

const categories = [
  { id: 'all', value: '', label: 'Toute la collection', description: "Découvrez l'ensemble de nos trésors" },
  { id: 'epices', value: ['condiments', 'sauce', 'poudre'], label: 'Épices & Condiments', description: 'Le cœur du goût tunisien' },
  { id: 'sucre', value: 'confiture', label: 'Douceurs & Confitures', description: 'Plaisirs sucrés naturels' },
  { id: 'essentiels', value: ['huile', 'miel'], label: 'Huiles & Miels', description: 'Or liquide et nectars du terroir' },
  { id: 'cereales', value: ['graines', 'pâtes traditionnelles', 'produits céréaliers'], label: 'Céréales & pâtes', description: 'Semoules et farines artisanales' },
  { id: 'saison', value: ['fruits secs', 'produit de la saison'], label: 'Fruits secs & saison', description: 'Récoltes fraîches du moment' },
  { id: 'plantes', value: ['plantes aromatiques', 'kit'], label: 'Plantes & bien-être', description: 'Infusions et eaux florales' },
];

const navLinks = [
  { name: 'Notre histoire', path: '/about' },
  { name: 'Blog', path: '/blog' },
  { name: 'Partenaires', path: '/partenaires' },
];

const desktopLink = 'whitespace-nowrap font-seasons text-base xl:text-lg text-[#4B2E05] hover:text-[#357A32] transition-colors';
const mobileLink = 'flex min-h-12 items-center border-b border-[#eeeae2] font-seasons text-lg text-[#4B2E05] hover:text-[#357A32]';

const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const accountButton = useRef<HTMLButtonElement>(null);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [language, setLanguage] = useState(window.appTranslate?.currentLanguage || 'fr');
  const location = useLocation();
  const navigate = useNavigate();
  const authState = useSelector(selectUser);
  const { data: cartData } = useGetCartQuery(undefined, { skip: !authState.isAuthenticated });
  const { data: products } = useGetProductsQuery();
  const [triggerLogout] = useLogoutMutation();
  const totalItems = cartData?.items?.reduce((total: number, item: { quantity?: number }) => total + (item.quantity || 0), 0) || 0;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const checkLanguage = window.setInterval(() => {
      if (window.appTranslate?.currentLanguage && window.appTranslate.currentLanguage !== language) {
        setLanguage(window.appTranslate.currentLanguage);
      }
    }, 1000);
    return () => window.clearInterval(checkLanguage);
  }, [language]);

  useEffect(() => {
    setIsMenuOpen(false);
    setIsProductsOpen(false);
    setIsAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen && !isAccountOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isMenuOpen) mobileMenuButton.current?.focus();
        else if (isAccountOpen) accountButton.current?.focus();
        setIsMenuOpen(false);
        setIsAccountOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen, isAccountOpen]);

  const goToProductsCategory = (value: string | string[]) => {
    const category = Array.isArray(value) ? value.join(',') : value;
    navigate(category ? `/products?${new URLSearchParams({ category })}` : '/products');
    setIsMenuOpen(false);
    setIsProductsOpen(false);
  };

  const handleLanguageChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const newLanguage = event.target.value;
    setLanguage(newLanguage);
    window.appTranslate?.changeLanguage?.(newLanguage);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim().toLowerCase();
    if (!query) return;

    const foundProduct = products?.find((product) => product.name.toLowerCase().includes(query));
    navigate(foundProduct ? `/product/${foundProduct._id}` : `/products?search=${encodeURIComponent(query)}`);
    setSearchQuery('');
    setIsMenuOpen(false);
  };

  const handleLogout = async () => {
    try {
      await triggerLogout().unwrap();
      setIsMenuOpen(false);
      setIsAccountOpen(false);
      navigate('/login');
    } catch (error) {
      console.error('Échec de la déconnexion', error);
    }
  };

  return (
    <header className={`sticky top-0 z-50 border-b border-[#eeeae2] bg-white transition-shadow ${scrolled ? 'shadow-md' : ''}`}>
      <div className="mx-auto flex h-24 max-w-[1800px] items-center gap-3 px-4 lg:px-6 xl:gap-5">
        <BrandLogo className="w-[min(52vw,200px)] sm:w-56 lg:w-48 xl:w-56 2xl:w-60" />

        <nav aria-label="Navigation principale" className="mx-auto hidden items-center gap-3 lg:flex xl:gap-6">
          <Link to="/" className={desktopLink} aria-current={location.pathname === '/' ? 'page' : undefined}>
            Accueil
          </Link>
          <div className="group relative py-3">
            <Link to="/products" className={`${desktopLink} flex items-center gap-1`} aria-current={location.pathname === '/products' ? 'page' : undefined}>
              Nos produits <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="invisible absolute left-0 top-full z-50 grid w-[480px] grid-cols-2 gap-2 rounded-2xl border border-[#eeeae2] bg-white p-3 opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              {categories.map((category) => (
                <button key={category.id} type="button" onClick={() => goToProductsCategory(category.value)} className="rounded-xl p-3 text-left hover:ring-1 hover:ring-[#357A32]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#357A32]">
                  <span className="block font-seasons font-semibold text-[#4B2E05]">{category.label}</span>
                  <span className="mt-1 block text-xs text-gray-500">{category.description}</span>
                </button>
              ))}
            </div>
          </div>
          {navLinks.map((link) => (
            <Link key={link.path} to={link.path} className={desktopLink} aria-current={location.pathname === link.path ? 'page' : undefined}>
              {link.name}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2 xl:gap-3">
          <form onSubmit={handleSearchSubmit} role="search" className="relative hidden xl:block">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Rechercher..."
              aria-label="Rechercher un produit"
              className="w-32 rounded-full border border-[#cad8c4] bg-[#fafbf8] py-2 pl-3 pr-9 text-sm outline-none focus:border-[#357A32] focus:ring-2 focus:ring-[#357A32]/20 2xl:w-40"
            />
            <button type="submit" aria-label="Lancer la recherche" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#357A32]">
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          <Link to="/products" aria-label="Rechercher des produits" className="hidden rounded-full p-2 text-[#4B2E05] hover:text-[#357A32] lg:block xl:hidden">
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
          <select
            aria-label="Choisir la langue"
            value={language}
            onChange={handleLanguageChange}
            className="hidden max-w-[95px] rounded-lg border border-[#cad8c4] bg-white px-1.5 py-2 text-xs text-[#4B2E05] lg:block"
          >
            <option value="fr">Français</option>
            <option value="en">English</option>
            <option value="es">Español</option>
            <option value="de">Deutsch</option>
            <option value="it">Italiano</option>
            <option value="pt">Português</option>
          </select>
          <Link to="/panier" aria-label={totalItems ? `Panier, ${totalItems} article(s)` : 'Panier'} className="relative rounded-full p-2 text-[#4B2E05] transition-colors hover:text-[#357A32]">
            <ShoppingCart className="h-6 w-6" aria-hidden="true" />
            {totalItems > 0 && <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#357A32] px-1 text-[10px] font-bold text-white">{totalItems}</span>}
          </Link>

          <div className="relative hidden lg:block" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsAccountOpen(false);
          }}>
            <button
              ref={accountButton}
              type="button"
              onClick={() => setIsAccountOpen(!isAccountOpen)}
              aria-label="Espace client"
              aria-expanded={isAccountOpen}
              aria-controls={isAccountOpen ? 'desktop-account-links' : undefined}
              className="flex items-center gap-1 rounded-lg p-2 text-[#4B2E05] hover:text-[#357A32]"
            >
              <User className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-20 truncate text-sm font-medium">{authState.user?.firstName || 'Compte'}</span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
            {isAccountOpen && (
              <nav id="desktop-account-links" aria-label="Liens de l’espace client" className="absolute right-0 top-full z-50 w-52 rounded-xl border border-[#eeeae2] bg-white py-2 shadow-xl">
                <ul>
                  {authState.isAuthenticated ? (
                    <>
                      <li><Link to="/account" onClick={() => setIsAccountOpen(false)} className="block px-4 py-2 text-sm text-[#4B2E05] hover:text-[#357A32]">Mon compte</Link></li>
                      {authState.user?.role === 'admin' && <li><Link to="/admin" onClick={() => setIsAccountOpen(false)} className="block px-4 py-2 text-sm text-[#4B2E05] hover:text-[#357A32]">Administration</Link></li>}
                    </>
                  ) : (
                    <>
                      <li><Link to="/login" onClick={() => setIsAccountOpen(false)} className="block px-4 py-2 text-sm text-[#4B2E05] hover:text-[#357A32]">Connexion</Link></li>
                      <li><Link to="/register" onClick={() => setIsAccountOpen(false)} className="block px-4 py-2 text-sm text-[#4B2E05] hover:text-[#357A32]">Inscription</Link></li>
                    </>
                  )}
                  <li><Link to="/contact" onClick={() => setIsAccountOpen(false)} className="block px-4 py-2 text-sm text-[#4B2E05] hover:text-[#357A32]">Contact</Link></li>
                  {authState.isAuthenticated && <li><button type="button" onClick={handleLogout} className="w-full px-4 py-2 text-left text-sm text-red-700 hover:bg-red-50">Déconnexion</button></li>}
                </ul>
              </nav>
            )}
          </div>

          <button
            ref={mobileMenuButton}
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            className="rounded-full p-2 text-[#4B2E05] hover:text-[#357A32] lg:hidden"
          >
            {isMenuOpen ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
          </button>
        </div>
      </div>

      <div className="border-t border-[#eef1eb] bg-[#f8faf7] px-4">
        <div className="mx-auto flex min-h-11 max-w-[1800px] items-center justify-center gap-4 sm:justify-end">
          <span className="hidden text-xs text-[#61735d] sm:inline">Vous cultivez ou créez des produits du terroir ?</span>
          <Link to="/partenaires" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#a9bda3] bg-white px-3 py-1.5 text-xs font-semibold text-[#315f32] hover:border-[#357A32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#357A32]">
            Devenir producteur partenaire <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div
        className={`fixed inset-0 z-[55] bg-black/50 transition-opacity lg:hidden ${isMenuOpen ? 'visible opacity-100' : 'invisible opacity-0'}`}
        onClick={() => setIsMenuOpen(false)}
        aria-hidden="true"
      />
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal={isMenuOpen ? true : undefined}
        aria-labelledby="mobile-menu-title"
        aria-hidden={!isMenuOpen}
        className={`fixed inset-y-0 right-0 z-[60] flex w-[85%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 lg:hidden ${isMenuOpen ? 'visible translate-x-0' : 'invisible translate-x-full'}`}
      >
        <div className="flex items-center justify-between border-b border-[#eeeae2] px-5 py-4">
          <span id="mobile-menu-title" className="font-seasons text-2xl text-[#4B2E05]">Menu</span>
          <button type="button" onClick={() => setIsMenuOpen(false)} aria-label="Fermer le menu" className="rounded-full p-2 text-[#4B2E05] hover:text-[#357A32]">
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <form onSubmit={handleSearchSubmit} role="search" className="relative mb-5">
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Rechercher..."
                aria-label="Rechercher un produit"
                className="w-full rounded-xl border border-[#e8e5dc] px-4 py-3 pr-11 text-sm outline-none focus:border-[#357A32]"
              />
              <button type="submit" aria-label="Lancer la recherche" className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#357A32]">
                <Search className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
            <nav aria-label="Navigation mobile">
              <Link to="/" onClick={() => setIsMenuOpen(false)} className={mobileLink}>Accueil</Link>
              <div className="border-b border-[#eeeae2]">
                <div className="flex items-center justify-between">
                  <Link to="/products" onClick={() => setIsMenuOpen(false)} className="flex min-h-12 flex-1 items-center font-seasons text-lg text-[#4B2E05]">Nos produits</Link>
                  <button type="button" onClick={() => setIsProductsOpen(!isProductsOpen)} aria-label="Afficher les catégories de produits" aria-expanded={isProductsOpen} className="p-3 text-[#4B2E05]">
                    <ChevronDown className={`h-5 w-5 transition-transform ${isProductsOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </div>
                {isProductsOpen && (
                  <div className="flex flex-col gap-3 pb-4 pl-3">
                    {categories.map((category) => (
                      <button key={category.id} type="button" onClick={() => goToProductsCategory(category.value)} className="text-left font-seasons text-sm text-[#4B2E05]/80 hover:text-[#357A32]">{category.label}</button>
                    ))}
                  </div>
                )}
              </div>
              {navLinks.map((link) => <Link key={link.path} to={link.path} onClick={() => setIsMenuOpen(false)} className={mobileLink}>{link.name}</Link>)}
            </nav>
          </div>
          <div className="border-t border-[#eeeae2] bg-[#faf9f5] p-4">
            <nav aria-label="Espace client mobile">
              {authState.isAuthenticated && <p className="mb-3 truncate text-sm font-semibold text-[#4B2E05]">{authState.user?.firstName} {authState.user?.lastName}</p>}
              <ul className="grid grid-cols-2 gap-2">
                {authState.isAuthenticated ? (
                  <>
                    <li><Link to="/account" onClick={() => setIsMenuOpen(false)} className="block rounded-lg border border-[#e5e2d9] bg-white px-3 py-2 text-center text-sm font-semibold text-[#4B2E05]">Mon compte</Link></li>
                    {authState.user?.role === 'admin' && <li><Link to="/admin" onClick={() => setIsMenuOpen(false)} className="block rounded-lg border border-[#e5e2d9] bg-white px-3 py-2 text-center text-sm font-semibold text-[#4B2E05]">Administration</Link></li>}
                  </>
                ) : (
                  <>
                    <li><Link to="/login" onClick={() => setIsMenuOpen(false)} className="block rounded-xl border border-[#d9ded5] bg-white px-3 py-3 text-center text-sm font-semibold text-[#4B2E05]">Connexion</Link></li>
                    <li><Link to="/register" onClick={() => setIsMenuOpen(false)} className="block rounded-xl bg-[#357A32] px-3 py-3 text-center text-sm font-semibold text-white">Inscription</Link></li>
                  </>
                )}
                <li className={authState.isAuthenticated ? '' : 'col-span-2'}><Link to="/contact" onClick={() => setIsMenuOpen(false)} className="block rounded-lg border border-[#e5e2d9] bg-white px-3 py-2 text-center text-sm font-semibold text-[#4B2E05] hover:text-[#357A32]">Contact</Link></li>
                {authState.isAuthenticated && <li className="col-span-2"><button type="button" onClick={handleLogout} className="w-full rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">Déconnexion</button></li>}
              </ul>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
