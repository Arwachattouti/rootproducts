import React, { useState, useEffect, useMemo, useRef } from 'react';
import BrandLogo from './BrandLogo';
import { Menu, X, ShoppingCart, User, ChevronDown, Search } from 'lucide-react';
import { useGetProductsQuery } from '../state/apiService';
import { useGetCartQuery, useLogoutMutation } from '../state/apiService';
import { useSelector } from 'react-redux';
import { selectUser } from '../state/slices/userSlice';
import { Link, useNavigate } from 'react-router-dom';
import { guestCartCount, GUEST_CART_EVENT } from '../utils/guestCart';
import { productPath } from '../utils/productUrl';
import {
  ALL_PRODUCTS_FAMILY,
  PRODUCT_FAMILIES,
  familyHref,
} from '../utils/productFamilies';
interface NavLink {
  name: string;
  path: string;
}
const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // P1-14 : menus pilotés par un état (et non par `group-hover`), donc
  // utilisables au clavier et sur écran tactile.
  const [isProductsHovered, setIsProductsHovered] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const authState = useSelector(selectUser);
  const { data: cartData } = useGetCartQuery(undefined, { skip: !authState.isAuthenticated });
  const { data: products } = useGetProductsQuery(); // Récupère tous les produits
  const [triggerLogout] = useLogoutMutation();
  const serverItems = cartData?.items?.reduce((acc: number, item) => acc + (item.quantity || 0), 0) || 0;
  // P0-3 : le panier d'un visiteur vit dans le navigateur ; le compteur doit
  // refléter ce qu'il vient d'ajouter, avant même la création du compte.
  const [guestCount, setGuestCount] = useState(authState.isAuthenticated ? 0 : guestCartCount());
  useEffect(() => {
    const sync = () => setGuestCount(authState.isAuthenticated ? 0 : guestCartCount());
    sync();
    window.addEventListener(GUEST_CART_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(GUEST_CART_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [authState.isAuthenticated]);
  const totalItems = serverItems + guestCount;
  const handleCartClick = () => {
    navigate('/panier');
  };
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  // P1-1 : les 6 familles du catalogue viennent de la source unique partagée
  // avec la boutique et l'accueil. Plus aucune valeur `grains` / `saison` /
  // `divers` qui ne renvoyait aucun produit.
  const productMenu = [ALL_PRODUCTS_FAMILY, ...PRODUCT_FAMILIES];

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  // P1-14 : Échap ferme les menus ; un clic hors du menu compte le referme.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsProductsOpen(false);
      setIsAccountMenuOpen(false);
      setIsMenuOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

const closeProductMenu = () => {
  setIsMenuOpen(false);
  setIsProductsOpen(false);
};

  /**
   * P1-1bis : la recherche ne « devine » plus un produit.
   * Avant, « huile » envoyait directement sur la fiche du PREMIER produit dont
   * le nom contenait le mot, sans que l'utilisateur voie les autres résultats.
   * Désormais : suggestions affichées, puis liste complète dans la boutique.
   */
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query.length < 2 || !products) return [];
    return products
      .filter((product) =>
        [product.name, product.category, product.description]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(query)),
      )
      .slice(0, 6);
  }, [searchQuery, products]);

  const goToSearchResults = (query: string) => {
    navigate(`/products?search=${encodeURIComponent(query.trim())}`);
    setSearchQuery('');
    closeProductMenu();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    goToSearchResults(searchQuery);
  };

  const handleLogout = async () => {
    try {
      await triggerLogout().unwrap();
      navigate('/login');
    } catch (error) {
      console.error("Échec de la déconnexion", error);

    }
  };

  // P1-15 : « Contact » quitte l'en-tête et reste accessible dans le pied de
  // page (colonne Aide), où le visiteur le cherche. « Notre histoire » y
  // remonte : c'est la page de réassurance qui manquait à la navigation.
  const navLinksAfter: NavLink[] = [
    { name: 'Notre histoire', path: '/about' },
    { name: 'Nos producteurs', path: '/producteurs' },
    { name: 'Ateliers', path: '/ateliers' },
    { name: 'Le journal', path: '/blog' },
    { name: 'Carte', path: '/carte' },
  ];

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "bg-white shadow-lg h-24" : "bg-transparent h-24"
        }`}
    >
      
      <div className="max-w-full mx-auto px-4 lg:px-8">
        <div className="flex justify-between items-center h-24">

          {/* ===== LOGO À GAUCHE (Desktop & Mobile) ===== */}
          <BrandLogo className="h-16 sm:h-20" />

          {/* ===== NAVIGATION DESKTOP (Inchangée) ===== */}
          {/* ===== NAVIGATION DESKTOP ===== */}
          <nav className="hidden lg:flex space-x-4 xl:space-x-6 items-center">

            {/* 1. LIEN ACCUEIL */}
            <Link
              to="/"
              className="relative font-seasons text-[#4B2E05] hover:text-[#357A32] px-2 py-2 text-2xl font-medium transition-colors duration-300 after:absolute after:-bottom-1 after:left-0 after:w-0 after:h-0.5 after:bg-[#357A32] after:transition-all after:duration-300 hover:after:w-full"
            >
              Accueil
            </Link>

            {/* 2. NOS PRODUITS — menu déroulant (P1-14 : clavier + tactile,
                P1-1 : familles réelles). */}
            <div
              className="relative"
              onMouseEnter={() => setIsProductsHovered(true)}
              onMouseLeave={() => setIsProductsHovered(false)}
            >
              <button
                type="button"
                aria-expanded={isProductsOpen}
                aria-controls="menu-produits"
                onClick={() => setIsProductsOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setIsProductsOpen(false);
                }}
                className="flex items-center font-seasons text-[#4B2E05] hover:text-[#357A32] text-2xl transition-colors py-2"
              >
                Nos produits
                <ChevronDown
                  aria-hidden="true"
                  className={`ml-1 h-5 w-5 transition-transform ${isProductsOpen || isProductsHovered ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Menu déroulant : ouvert au survol ET au clic, refermé sur Échap. */}
              <div
                id="menu-produits"
                className={`absolute left-0 mt-0 w-[500px] bg-white shadow-2xl rounded-xl transition-all duration-200 border border-gray-100 p-4 z-50 grid grid-cols-2 gap-2 ${
                  isProductsOpen || isProductsHovered
                    ? 'opacity-100 visible'
                    : 'opacity-0 invisible'
                }`}
              >
                {productMenu.map((family) => (
                  <Link
                    key={family.id}
                    to={familyHref(family)}
                    onClick={closeProductMenu}
                    className="flex flex-col p-3 rounded-lg hover:bg-[#F5F2EA] focus-visible:bg-[#F5F2EA] transition-colors text-left"
                  >
                    <span className="font-seasons text-[#4B2E05] text-lg font-bold">
                      {family.label}
                    </span>
                    <span className="text-xs text-[#4B2E05]/80 font-seasons leading-tight">
                      {family.description}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* 3. AUTRES LIENS (Blog, Contact) */}
            {navLinksAfter.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="relative font-seasons text-[#4B2E05] hover:text-[#357A32] px-2 py-2 text-2xl font-medium transition-colors duration-300 after:absolute after:-bottom-1 after:left-0 after:w-0 after:h-0.5 after:bg-[#357A32] after:transition-all after:duration-300 hover:after:w-full"
              >
                {link.name}
              </Link>
            ))}

          </nav>

          {/* ===== ACTIONS DROITE (Search, Lang, Cart, User/Menu) ===== */}
          <div className="flex items-center space-x-2 md:space-x-4">

            {/* Recherche Desktop (Cachée sur Mobile) — avec suggestions */}
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative hidden lg:flex items-center"
            >
              <label htmlFor="recherche-desktop" className="sr-only">
                Rechercher un produit
              </label>
              <input
                id="recherche-desktop"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher..."
                aria-expanded={searchResults.length > 0}
                aria-controls="suggestions-recherche"
                className="border border-[#357A32] rounded-full py-1.5 pl-4 pr-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#357A32] text-sm w-full transition-all"
              />
              <button
                type="submit"
                aria-label="Lancer la recherche"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B2E05] hover:text-[#357A32]"
              >
                <Search className="h-5 w-5" aria-hidden="true" />
              </button>

              {searchResults.length > 0 && (
                <ul
                  id="suggestions-recherche"
                  className="absolute top-full left-0 right-0 mt-2 bg-white shadow-xl rounded-xl border border-gray-100 py-2 z-50 w-80"
                >
                  {searchResults.map((product) => (
                    <li key={product._id}>
                      <Link
                        to={productPath(product)}
                        onClick={() => setSearchQuery('')}
                        className="block px-4 py-2 text-sm text-[#4B2E05] hover:bg-[#F5F2EA]"
                      >
                        {product.name}
                        {product.category && (
                          <span className="block text-xs text-[#4B2E05]/70">{product.category}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                  <li className="border-t border-gray-100 mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => goToSearchResults(searchQuery)}
                      className="w-full text-left px-4 py-2 text-sm font-semibold text-[#357A32] hover:bg-[#F5F2EA]"
                    >
                      Voir tous les résultats pour « {searchQuery.trim()} »
                    </button>
                  </li>
                </ul>
              )}
            </form>

            {/* P1-25 : le sélecteur de langue est RETIRÉ. Il ne traduisait rien
                durablement : il envoyait le texte de chaque nœud à un service
                tiers (MyMemory) et réécrivait le DOM. Seul le français est
                servi ; un jour une vraie traduction (fichiers + repli RTL). */}

            {/* Panier (Visible partout) */}
            <button
              onClick={handleCartClick}
              className="relative p-2 text-[#4B2E05] hover:text-[#357A32] transition-all duration-300 hover:scale-110"
            >
              <ShoppingCart className="h-6 w-6" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-gradient-to-r from-red-500 to-pink-600 text-white text-[10px] rounded-full h-5 w-5 flex items-center justify-center font-bold shadow-lg border-2 border-white animate-pulse">
                  {totalItems}
                </span>
              )}
            </button>

            {/* Compte Desktop (Caché sur Mobile) — P1-14 : état explicite,
                aria-expanded, fermeture sur Échap et au clic extérieur. */}
            <div className="relative hidden lg:block" ref={accountMenuRef}>
              <button
                type="button"
                aria-expanded={isAccountMenuOpen}
                aria-controls="menu-compte"
                aria-label={
                  authState.isAuthenticated
                    ? `Mon compte de ${authState.user?.firstName ?? ''}`
                    : 'Se connecter ou s’inscrire'
                }
                onClick={() => setIsAccountMenuOpen((open) => !open)}
                className="flex items-center text-[#4B2E05] hover:text-[#357A32] transition-colors duration-300"
              >
                <User className="h-5 w-5 mr-1" aria-hidden="true" />
                {authState.isAuthenticated && (
                  <span className="ml-1 font-seasons  text-2xl">{authState.user?.firstName}</span>
                )}
                <ChevronDown
                  aria-hidden="true"
                  className={`ml-1 h-4 w-4 transition-transform ${isAccountMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <div
                id="menu-compte"
                className={`absolute right-0 mt-2 bg-white shadow-xl rounded-lg py-2 w-56 transition-all duration-200 border border-gray-100 z-50 ${
                  isAccountMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'
                }`}
              >
                {authState.isAuthenticated ? (
                  <>
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-lg font-seasons text-gray-900">{authState.user?.firstName} {authState.user?.lastName}</p>
                      <p className="text-sm font-seasons text-gray-500">{authState.user?.email}</p>
                    </div>
                    <Link to="/account" className="flex items-center px-4 py-2 text-base font-seasons text-[#4B2E05] hover:bg-[#F5F2EA]"><User className="h-4 w-4 mr-2" /> Mon Compte</Link>
                    {authState.user?.role === 'admin' && (
                      <Link to="/admin" className="flex items-center px-4 py-2 text-base font-seasons text-[#4B2E05] hover:bg-[#F5F2EA]"><div className="h-4 w-4 mr-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-sm"></div> Administration</Link>
                    )}
                    <button onClick={handleLogout} className="flex items-center w-full px-4 py-2 text-base font-seasons text-red-600 hover:bg-red-50 transition-colors"><div className="h-4 w-4 mr-2">→</div> Déconnexion</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="flex items-center px-4 py-2 text-lg font-seasons text-[#4B2E05] hover:bg-[#F5F2EA]"><div className="h-4 w-4 mr-2">→</div> Connexion</Link>
                    <Link to="/register" className="flex items-center px-4 py-2 text-lg font-seasons text-[#4B2E05] hover:bg-[#F5F2EA]"><User className="h-4 w-4 mr-2" /> Inscription</Link>
                  </>
                )}
              </div>
            </div>

            {/* BOUTON MENU MOBILE (Burger) */}
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-expanded={isMenuOpen}
              aria-controls="menu-mobile"
              aria-label={isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className="lg:hidden p-2 text-[#4B2E05] hover:text-[#357A32] transition-colors"
            >
              {isMenuOpen ? (
                <X className="h-7 w-7" aria-hidden="true" />
              ) : (
                <Menu className="h-7 w-7" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* ===== PARTIE MOBILE (OVERLAY + DRAWER) ===== */}

        {/* Fond sombre (Overlay) */}
        <div
          className={`fixed inset-0 bg-black/50 transition-opacity lg:hidden z-[55] ${isMenuOpen ? "opacity-100 visible" : "opacity-0 invisible"}`}
          onClick={() => setIsMenuOpen(false)}
        />

        {/* Menu latéral (Drawer) */}
        <div
          id="menu-mobile"
          role="dialog"
          aria-modal="true"
          aria-label="Menu principal"
          className={`fixed top-0 right-0 h-full w-[85%] max-w-sm bg-white shadow-2xl transform transition-transform duration-300 ease-in-out lg:hidden z-[60] flex flex-col ${isMenuOpen ? "translate-x-0" : "translate-x-full"}`}
        >

          {/* Header du Menu */}
          <div className="flex justify-between items-center p-6 border-b border-gray-50">
            <span className="font-seasons text-3xl text-[#4B2E05]">Menu</span>
            <button
              onClick={() => setIsMenuOpen(false)}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="h-6 w-6 text-gray-500" />
            </button>
          </div>

          <div className="flex flex-col h-full bg-white">
            {/* Conteneur principal avec padding réduit sur mobile */}
            <div className="flex-grow overflow-y-auto p-4 md:p-6">

              {/* Barre de Recherche - Plus fine, avec suggestions */}
              <form onSubmit={handleSearchSubmit} role="search" className="relative mb-6">
                <label htmlFor="recherche-mobile" className="sr-only">
                  Rechercher un produit
                </label>
                <input
                  id="recherche-mobile"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher..."
                  aria-expanded={searchResults.length > 0}
                  aria-controls="suggestions-recherche-mobile"
                  className="w-full border border-gray-200 rounded-lg py-2.5 px-4 pr-10 text-sm focus-visible:border-[#357A32] focus-visible:ring-2 focus-visible:ring-[#357A32]/30 transition-all font-seasons"
                />
                <button
                  type="submit"
                  aria-label="Lancer la recherche"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#357A32]"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>

                {searchResults.length > 0 && (
                  <ul id="suggestions-recherche-mobile" className="mt-2 border border-gray-100 rounded-lg divide-y divide-gray-50">
                    {searchResults.map((product) => (
                      <li key={product._id}>
                        <Link
                          to={productPath(product)}
                          onClick={() => {
                            setSearchQuery('');
                            closeProductMenu();
                          }}
                          className="block px-3 py-2 text-sm text-[#4B2E05]"
                        >
                          {product.name}
                        </Link>
                      </li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={() => goToSearchResults(searchQuery)}
                        className="w-full text-left px-3 py-2 text-sm font-semibold text-[#357A32]"
                      >
                        Voir tous les résultats
                      </button>
                    </li>
                  </ul>
                )}
              </form>

              <nav className="mb-6">
                {/* 1. LIEN ACCUEIL */}
                <Link
                  to="/"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-between text-lg font-seasons text-[#4B2E05] py-3 border-b border-gray-50 active:bg-gray-50"
                >
                  Accueil
                </Link>

                {/* 2. SECTION NOS PRODUITS (Mobile Accordéon) */}
                <div className="border-b border-gray-50">
                  <button
                    type="button"
                    onClick={() => setIsProductsOpen(!isProductsOpen)}
                    aria-expanded={isProductsOpen}
                    aria-controls="menu-produits-mobile"
                    className="flex items-center justify-between w-full text-lg font-seasons text-[#4B2E05] py-3"
                  >
                    <span>Nos produits</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 transition-transform duration-300 ${isProductsOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {/* Liste conditionnelle avec transition fluide */}
                  <div
                    id="menu-produits-mobile"
                    hidden={!isProductsOpen}
                    className={`pl-4 overflow-hidden transition-all duration-300 ease-in-out ${isProductsOpen ? "max-h-[28rem] opacity-100 pb-4" : "max-h-0 opacity-0"}`}
                  >
                    <div className="flex flex-col gap-1 pt-2">
                      {productMenu.map((family) => (
                        <Link
                          key={family.id}
                          to={familyHref(family)}
                          onClick={closeProductMenu}
                          className="text-base text-left font-seasons text-[#4B2E05]/80 hover:text-[#357A32] py-2"
                        >
                          {family.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3. AUTRES LIENS (Blog, Contact) via le map */}
                {navLinksAfter.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center justify-between text-lg font-seasons text-[#4B2E05] py-3 border-b border-gray-50 active:bg-gray-50"
                  >
                    {link.name}
                  </Link>
                ))}
              </nav>

              {/* Sélecteur de Langue - Design minimaliste sur une seule ligne
              <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3 mb-6">
                <span className="text-xs font-seasons text-gray-500 uppercase tracking-wider">Langue</span>
                <div className="relative">
                  <select
                    value={language}
                    onChange={handleLanguageChange}
                    className="bg-transparent text-sm font-bold text-[#4A2612] pr-6 outline-none appearance-none cursor-pointer"
                  >
                    <option value="fr">FR</option>
                    <option value="en">EN</option>
                    <option value="es">ES</option>
                  </select>
                  <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 h-3 w-3 pointer-events-none" />
                </div>
              </div> */}
            </div>

            {/* Footer du Menu - Compact et fixe en bas */}
            <div className=" border-t border-gray-100 bg-gray-50/80 p-4">
              {authState.isAuthenticated ? (
                <div className="flex flex-col gap-2">
                  {/* Info utilisateur compacte */}
                  <div className="flex items-center gap-3 mb-2 p-1">
                    <div className="h-8 w-8 bg-[#357A32] rounded-full flex items-center justify-center text-white">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#4B2E05] truncate leading-none">{authState.user?.firstName}</p>
                      <p className="text-[10px] text-gray-500 truncate">{authState.user?.email}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <Link to="/account" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center bg-white border border-gray-100 py-2 rounded-lg text-xs font-bold text-gray-700">
                      Profil
                    </Link>
                    {authState.user?.role === 'admin' && (

                      <Link to="/admin" onClick={() => setIsMenuOpen(false)} className="flex items-center text-purple-600 font-medium py-2"><div className="h-5 w-5 mr-3 bg-gradient-to-r from-purple-500 font-seasons to-pink-500 rounded-sm"></div> Admin</Link>

                    )}
                    <button onClick={handleLogout} className="bg-red-50 text-red-600 py-2 rounded-lg text-xs font-bold">
                      Quitter
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/login"
                    onClick={() => setIsMenuOpen(false)}
                    className="bg-[#357A32] text-white text-center py-3 rounded-xl font-seasons text-sm shadow-md"
                  >
                    Connexion
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMenuOpen(false)}
                    className="bg-white border border-gray-200 text-[#4B2E05] text-center py-3 rounded-xl font-seasons text-sm"
                  >
                    S'inscrire
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );

};

export default Header;
