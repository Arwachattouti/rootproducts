// frontend/src/pages/Products.tsx
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import {
  Grid, List, Loader2, AlertCircle,
  SlidersHorizontal, Check, X, Filter, Tag, Search
} from 'lucide-react';
import ProductCard from '../../components/ProductCard';
import { useGetCatalogPageQuery } from '../../state/apiService';
import { Helmet } from 'react-helmet-async';
import { getCanonicalUrl } from '../../utils/canonical';
import { readCatalogFilters, updateCatalogParam } from '../../utils/catalogFilters';
import { isIsolatedPreview } from '../../features/partnerPreview/sandbox';
import { useOptionalPartnerDemo } from '../../features/partnerPreview/PartnerDemoContext';
import { usePreviewCatalog } from '../../features/partnerPreview/usePreviewCatalog';
import { previewCatalogPage, previewProducts, type PreviewProduct } from '../../features/partnerPreview/previewCatalog';
import { PreviewProductCard } from '../../features/partnerPreview/PreviewProductCard';
import { PreviewCatalogStatus } from '../../features/partnerPreview/PreviewCatalogStatus';

const Products: React.FC = () => {
  const canonical = getCanonicalUrl('/products');
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  const filters = readCatalogFilters(searchParams);
  const selectedCategory = filters.category || '';
  const urlSearch = (searchParams.get('search') || '').slice(0, 200);
  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const previousUrlSearch = useRef(urlSearch);
  const pendingSearchNavigation = useRef<string | null>(null);
  const sortBy = filters.sortBy || 'default';
  const onlyInStock = Boolean(filters.inStock);
  const onlyDiscounted = Boolean(filters.discounted);
  const priceFilter = filters.maxPrice ?? null;
  const page = filters.page || 1;
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // La saisie est locale et immédiate : le routeur ne doit pas perdre de
  // caractères lorsque plusieurs touches arrivent avant une navigation React.
  // L'URL et la requête ne sont actualisées qu'après une pause de 250 ms.
  useEffect(() => {
    const searchChanged = previousUrlSearch.current !== urlSearch;
    previousUrlSearch.current = urlSearch;
    // Une réponse du routeur à notre propre saisie ne doit pas effacer une
    // nouvelle touche arrivée entre le déclenchement et la navigation.
    if (navigationType === 'REPLACE' && pendingSearchNavigation.current === urlSearch) {
      pendingSearchNavigation.current = null;
      return;
    }
    if (searchChanged || navigationType === 'POP') {
      pendingSearchNavigation.current = null;
      setSearchTerm(urlSearch);
    }
  }, [location.key, navigationType, urlSearch]);
  useEffect(() => {
    if (searchTerm === urlSearch) return;
    const timer = window.setTimeout(() => {
      pendingSearchNavigation.current = searchTerm;
      setSearchParams((previous) => updateCatalogParam(previous, 'search', searchTerm || null), { replace: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm, urlSearch, setSearchParams]);

  const preview = isIsolatedPreview();
  const demo = useOptionalPartnerDemo();
  const previewRead = usePreviewCatalog(preview);
  const publicQuery = useGetCatalogPageQuery(filters, { skip: preview });
  const previewItems = useMemo(
    () => previewProducts(previewRead.result?.data ?? [], demo?.products ?? []),
    [previewRead.result, demo?.products],
  );
  const catalog = preview ? previewCatalogPage(previewItems, filters) : publicQuery.currentData;
  const isLoading = !preview && publicQuery.isLoading;
  const isFetching = !preview && publicQuery.isFetching;
  const error = !preview ? publicQuery.error : undefined;
  const refetch = publicQuery.refetch;
  const processedProducts = catalog?.data ?? [];
  const totalProducts = catalog?.pagination.total ?? 0;
  const maxPriceLimit = catalog?.maxPrice ?? null;
  const priceRange = priceFilter === null ? (maxPriceLimit ?? 0) : Math.min(priceFilter, maxPriceLimit ?? 0);
  const priceFilterActive = priceFilter !== null;
  const searchPending = searchTerm.trim() !== (filters.search || '');
  const resultsPending = searchPending || (isFetching && !catalog) ||
    (preview && previewRead.isLoading && !previewRead.result && previewItems.length === 0);

  const updateFilter = (key: string, value: string | null, replace = false) => {
    setSearchParams((previous) => updateCatalogParam(previous, key, value), { replace });
  };

  // Le tiroir mobile peut aussi être fermé au clavier.
  useEffect(() => {
    if (!isFilterOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFilterOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isFilterOpen]);

  // Bloquer le scroll du body quand le drawer est ouvert
  useEffect(() => {
    if (isFilterOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFilterOpen]);

  const categories = useMemo(() => [
    { id: 'all', value: '', label: 'Toute la collection' },
    {
      id: 'epices',
      value: ['condiments', 'sauce', 'poudre'],
      label: 'Épices & Condiments',
      description: 'Le cœur du goût tunisien',
    },
    {
      id: 'sucre',
      value: 'confiture',
      label: 'Douceurs & confitures',
      description: 'Plaisirs sucrés naturels',
    },
    {
      id: 'essentiels',
      value: ['huile', 'miel'],
      label: 'Huiles & miels',
      description: 'Or liquide et nectars du terroir',
    },
    {
      id: 'cereales',
      value: ['graines', 'pâtes traditionnelles', 'produits céréaliers'],
      label: 'Céréales & pâtes',
      description: 'Semoules et farines artisanales',
    },
    {
      id: 'plantes',
      value: ['plantes aromatiques', 'kit'],
      label: 'Plantes & bien-être',
      description: 'Infusions et eaux florales',
    },
    {
      id: 'saison',
      value: ['fruits secs', 'produit de la saison'],
      label: 'Fruits secs & saison',
      description: 'Récoltes fraîches du moment',
    },
  ], []);

  const sortOptions = [
    { value: 'default', label: 'Ordre traditionnel' },
    { value: 'name', label: 'Nom A-Z' },
    { value: 'price-asc', label: 'Prix croissant' },
    { value: 'price-desc', label: 'Prix décroissant' },
  ];

  const handleCategoryChange = (categoryValue: string | string[]) => {
    updateFilter('category', Array.isArray(categoryValue) ? categoryValue.join(',') : categoryValue);
    setIsFilterOpen(false);
  };

  const handleResetFilters = () => { setSearchTerm(''); setSearchParams({}); };
  const handleSearchChange = (value: string) => setSearchTerm(value);

  // ── État de chargement ──
  if (isLoading && !catalog) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center">
        <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-[#357A32]" />
        <p className="mt-4 font-seasons text-sm sm:text-base text-gray-600">
          Chargement du terroir...
        </p>
      </div>
    );
  }

  // ── État d'erreur ──
  if (error) {
    const message = (error as { data?: { message?: unknown } })?.data?.message;
    const errorMessage = typeof message === 'string' && message ? message : 'Erreur lors du chargement.';
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
        <AlertCircle className="h-8 w-8 text-red-500 mb-3" />
        <p role="alert" className="text-red-600 text-sm sm:text-base text-center">
          {errorMessage}
        </p>
        <button type="button" onClick={() => refetch()} className="mt-4 rounded-xl bg-[#357A32] px-5 py-3 text-white">Réessayer</button>
      </div>
    );
  }

  // ── Composant Sidebar / Filtres (réutilisé desktop + drawer mobile) ──
  const FilterContent = () => (
    <div className="space-y-6 sm:space-y-8 lg:space-y-10">
      <div className="hidden lg:block">
        <label htmlFor="catalog-search" className="mb-2 block text-xs font-bold uppercase text-[#4B2E05]">Rechercher dans le catalogue</label>
        <input id="catalog-search" type="search" maxLength={200} value={searchTerm}
          onChange={(event) => handleSearchChange(event.target.value)}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" placeholder="Nom, catégorie, marque…" />
      </div>
      {/* Stock & Prix */}
      <div
        className="
          bg-white lg:bg-gray-50/50
          p-4 sm:p-5 lg:p-6
          rounded-xl lg:rounded-2xl
          border border-gray-100
          space-y-4 sm:space-y-6
        "
      >
        {/* Toggle En Stock */}
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-bold text-[#4B2E05]">
            EN STOCK
          </span>
          <button
            type="button"
            aria-label="Afficher seulement les produits en stock"
            aria-pressed={onlyInStock}
            onClick={() => updateFilter('inStock', onlyInStock ? null : 'true')}
            className={`
              relative inline-flex items-center rounded-full
              transition-colors
              h-5 w-10 sm:h-6 sm:w-11
              ${onlyInStock ? 'bg-[#357A32]' : 'bg-gray-200'}
            `}
          >
            <span
              className={`
                inline-block rounded-full bg-white transition-transform
                h-3 w-3 sm:h-4 sm:w-4
                ${onlyInStock
                  ? 'translate-x-5 sm:translate-x-6'
                  : 'translate-x-1'
                }
              `}
            />
          </button>
        </div>
  {/* NOUVEAU : Toggle En Promotion */}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-xs sm:text-sm font-bold text-[#4B2E05] flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-rose-500" /> EN PROMOTION
          </span>
          <button type="button" aria-label="Afficher seulement les produits en promotion" aria-pressed={onlyDiscounted} onClick={() => updateFilter('discounted', onlyDiscounted ? null : 'true')} className={`relative inline-flex items-center rounded-full transition-colors h-5 w-10 sm:h-6 sm:w-11 ${onlyDiscounted ? 'bg-rose-500' : 'bg-gray-200'}`}>
            <span className={`inline-block rounded-full bg-white transition-transform h-3 w-3 sm:h-4 sm:w-4 ${onlyDiscounted ? 'translate-x-5 sm:translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>

        {/* Slider prix */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-[10px] sm:text-xs font-bold text-[#4B2E05] uppercase">
              Prix Max
            </h3>
            <span className="text-xs sm:text-sm text-[#357A32] font-bold">
              {maxPriceLimit === null ? 'Non renseigné' : `${priceRange.toFixed(3)} DT`}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max={maxPriceLimit ?? 0}
            step="0.001"
            value={priceRange}
            disabled={maxPriceLimit === null || maxPriceLimit === 0}
            aria-label="Prix maximum"
            onChange={(e) => {
              const value = Number(e.target.value);
              updateFilter('maxPrice', maxPriceLimit !== null && value >= maxPriceLimit ? null : String(value), true);
            }}
            className="
              w-full h-1 sm:h-1.5
              bg-gray-200 rounded-lg
              appearance-none cursor-pointer
              accent-[#357A32]
            "
          />
          {priceFilterActive && <button type="button" onClick={() => updateFilter('maxPrice', null)} className="text-xs text-[#357A32] underline">Effacer le prix maximum</button>}
          <div className="flex justify-between text-[9px] sm:text-[10px] text-gray-400">
            <span>0 DT</span>
            <span>{maxPriceLimit === null ? 'Non renseigné' : `${maxPriceLimit.toFixed(3)} DT`}</span>
          </div>
        </div>
      </div>

      {/* Catégories */}
      <div className="space-y-3 sm:space-y-4">
        <h3
          className="
            text-[10px] sm:text-xs
            font-bold uppercase tracking-widest
            text-[#4B2E05]
            flex items-center gap-2
          "
        >
          <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#357A32]" />
          Catégories
        </h3>
        <div className="flex flex-col gap-1">
          {categories.map((cat) => {
            const categoryStringValue = Array.isArray(cat.value)
              ? cat.value.join(',')
              : cat.value;
            const isSelected = selectedCategory === categoryStringValue;

            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.value)}
                className={`
                  flex items-center justify-between
                  px-3 py-2.5 sm:px-4 sm:py-3
                  rounded-lg sm:rounded-xl
                  transition-all
                  text-xs sm:text-sm
                  ${isSelected
                    ? 'bg-[#4B2E05] text-white shadow-md'
                    : 'bg-transparent hover:bg-gray-50 text-gray-700'
                  }
                `}
              >
                <div className="text-left">
                  <span className="block font-medium">{cat.label}</span>
                  {cat.description && (
                    <span
                      className={`
                        block text-[9px] sm:text-[10px] mt-0.5
                        ${isSelected ? 'text-white/70' : 'text-gray-400'}
                      `}
                    >
                      {cat.description}
                    </span>
                  )}
                </div>
                {isSelected && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ml-2" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bouton Réinitialiser */}
      <button
        onClick={handleResetFilters}
        className="
          w-full text-center
          text-[10px] sm:text-xs
          text-gray-400 hover:text-[#357A32]
          transition-colors underline underline-offset-2
        "
      >
        Réinitialiser tous les filtres
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-gray-800">
      <Helmet>
        <title>Boutique ROOT history | Produits du Terroir Premium</title>
        <meta name="description" content="Explorez notre boutique et découvrez les meilleurs produits naturels de Tunisie : Huiles, Miels, Épices et plus." />
        <meta property="og:title" content="Boutique ROOT history | Terroir Tunisien" />
        <meta property="og:description" content="Découvrez notre sélection de produits du terroir tunisien." />
        {canonical && <link rel="canonical" href={canonical} />}
        {canonical && <meta property="og:url" content={canonical} />}
      </Helmet>


      {/* ═══════════════════════════════════════
          1. HEADER
      ═══════════════════════════════════════ */}
      <section
        className="
          py-8 sm:py-12 md:py-16 lg:py-20
          bg-gray-50 border-b border-gray-100
        "
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <span
            className="
              inline-block px-2.5 py-0.5 sm:px-3 sm:py-1
              rounded bg-[#357A32]/10 text-[#357A32]
              text-[8px] sm:text-[10px]
              font-bold tracking-[0.15em] sm:tracking-[0.2em] uppercase
            "
          >
            {preview ? 'Aperçu en lecture seule' : 'Catalogue Officiel'}
          </span>

          <h1
            className="
              font-seasons text-[#4B2E05]
              text-2xl sm:text-3xl md:text-5xl lg:text-6xl
              mt-2 sm:mt-3 mb-2 sm:mb-4
            "
          >
            Nos produits
          </h1>

          <p
            className="
              max-w-md sm:max-w-xl mx-auto
              text-xs sm:text-sm md:text-base lg:text-lg
              text-gray-600 px-2
            "
          >
            L'essence du{' '}
            <span className="text-[#357A32] font-semibold">
              terroir tunisien
            </span>
            .
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          2. CONTENU PRINCIPAL
      ═══════════════════════════════════════ */}
      <div
        className="
          max-w-7xl mx-auto
          px-3 sm:px-4 md:px-6
          py-4 sm:py-8 md:py-12 lg:py-16
        "
      >
        {preview && <div className="mb-6">
          <PreviewCatalogStatus
            loading={previewRead.isLoading}
            failed={previewRead.failed}
            hasData={Boolean(previewRead.result)}
            incomplete={Boolean(previewRead.result?.incomplete)}
            retry={previewRead.retry}
          />
        </div>}
        {/* ── Barre d'outils mobile ── */}
        <div
          className="
            flex lg:hidden items-center justify-between gap-2
            mb-4 sm:mb-6
            p-3 sm:p-4
            bg-gray-50 rounded-xl sm:rounded-2xl
            border border-gray-100
          "
        >
          <button
            onClick={() => setIsFilterOpen(true)}
            aria-expanded={isFilterOpen}
            aria-controls="catalog-filters"
            className="
              flex items-center gap-1.5 sm:gap-2
              font-bold text-xs sm:text-sm text-[#4B2E05]
            "
          >
            <Filter className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#357A32]" />
            Filtres
            {/* Badge compteur de filtres actifs */}
            {(selectedCategory || searchTerm.trim() || onlyInStock || onlyDiscounted || priceFilterActive) && (
              <span
                className="
                  bg-[#357A32] text-white
                  text-[8px] sm:text-[9px]
                  h-4 w-4 sm:h-5 sm:w-5
                  flex items-center justify-center
                  rounded-full font-bold
                "
              >
                {[
                  selectedCategory ? 1 : 0,
                  searchTerm.trim() ? 1 : 0,
                  onlyInStock ? 1 : 0,
                  onlyDiscounted ? 1 : 0,
                  priceFilterActive ? 1 : 0,
                ].reduce((a, b) => a + b, 0)}
              </span>
            )}
          </button>

          <div className="h-5 w-px bg-gray-200" />

          {/* C-04 : champ de recherche visible (synchronisé avec ?search=) */}
          <div className="relative min-w-0 flex-1 max-w-[240px]">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#357A32]" />
            <input
              type="search"
              maxLength={200}
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Rechercher un produit…"
              aria-label="Rechercher un produit"
              className="w-full bg-transparent outline-none text-[10px] sm:text-sm font-bold text-[#4B2E05] pl-7 pr-2 py-1 placeholder:text-[#4B2E05]/50"
            />
          </div>

          <div className="h-5 w-px bg-gray-200" />

          <select
            value={sortBy}
            onChange={(e) => updateFilter('sortBy', e.target.value === 'default' ? null : e.target.value)}
            aria-label="Trier les produits"
            className="
              w-[92px] shrink-0 bg-transparent outline-none sm:w-auto
              text-[10px] sm:text-sm
              font-bold text-[#4B2E05]
            "
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 sm:gap-8 lg:gap-12">

          {/* ═══════════════════════════
              SIDEBAR — Drawer mobile / Sticky desktop
          ═══════════════════════════ */}

          {/* Overlay mobile */}
          {isFilterOpen && (
            <div
              className="
                fixed inset-0 z-[100] bg-black/50
                lg:hidden
                animate-in fade-in duration-200
              "
              onClick={() => setIsFilterOpen(false)}
            />
          )}

          {/* Drawer mobile + Sidebar desktop */}
          <aside id="catalog-filters"
            className={`
              fixed top-0 left-0 bottom-0 z-[110]
              w-[85vw] max-w-[320px]
              bg-white
              transform transition-transform duration-300 ease-in-out
              overflow-y-auto
              lg:relative lg:top-auto lg:left-auto lg:bottom-auto
              lg:z-0 lg:w-64 xl:w-72
              lg:max-w-none lg:transform-none
              lg:bg-transparent lg:overflow-visible
              ${isFilterOpen ? 'translate-x-0' : 'invisible -translate-x-full lg:visible lg:translate-x-0'}
            `}
          >
            {/* Header du drawer mobile */}
            <div
              className="
                flex lg:hidden items-center justify-between
                p-4 sm:p-6
                border-b border-gray-100
                sticky top-0 bg-white z-10
              "
            >
              <h2 className="text-base sm:text-lg font-seasons text-[#4B2E05]">
                Filtres
              </h2>
              <button
                onClick={() => setIsFilterOpen(false)}
                aria-label="Fermer les filtres"
                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            </div>

            {/* Contenu des filtres */}
            <div className="p-4 sm:p-6 lg:p-0">
              <div className="lg:sticky lg:top-24">
                {FilterContent()}

                {/* Bouton "Voir les résultats" — mobile seulement */}
                <button
                  onClick={() => setIsFilterOpen(false)}
                  className="
                    w-full lg:hidden
                    bg-[#357A32] hover:bg-[#2d6a2a]
                    text-white
                    py-3 sm:py-4
                    rounded-xl
                    font-bold text-sm sm:text-base
                    mt-6 sm:mt-8
                    transition-colors
                    active:scale-[0.98]
                  "
                >
                  Voir {totalProducts} produit
                  {totalProducts > 1 ? 's' : ''}
                </button>
              </div>
            </div>
          </aside>

          {/* ═══════════════════════════
              GRILLE DE PRODUITS
          ═══════════════════════════ */}
          <main className="flex-1 min-w-0">

            {/* Barre d'infos + tri desktop + sélecteur de vue */}
            <div
              className="
                flex items-center justify-between
                mb-4 sm:mb-6 md:mb-8
                pb-3 sm:pb-4
                border-b border-gray-100
              "
            >
              {/* Compteur de produits */}
              <div className="text-xs sm:text-sm md:text-base">
                <span className="text-[#4B2E05] font-seasons font-bold">
                  {totalProducts}
                </span>{' '}
                <span className="text-gray-500">
                  produit{totalProducts > 1 ? 's' : ''}
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-4">
                {/* Tri desktop */}
                <select
                  aria-label="Trier les produits"
                  value={sortBy}
                  onChange={(e) => updateFilter('sortBy', e.target.value === 'default' ? null : e.target.value)}
                  className="
                    hidden lg:block
                    bg-gray-50 border border-gray-200
                    rounded-lg px-3 py-2
                    text-xs sm:text-sm
                    text-[#4B2E05] font-medium
                    outline-none
                    focus:border-[#357A32] focus:ring-1 focus:ring-[#357A32]/20
                  "
                >
                  {sortOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {/* Sélecteur de vue */}
                <div className="hidden sm:flex bg-gray-100 p-0.5 sm:p-1 rounded-lg sm:rounded-xl">
                  <button
                    onClick={() => setViewMode('grid')}
                    aria-label="Afficher en grille" aria-pressed={viewMode === 'grid'}
                    className={`
                      p-1.5 sm:p-2 rounded-md sm:rounded-lg transition-all
                      ${viewMode === 'grid'
                        ? 'bg-white shadow-sm text-[#357A32]'
                        : 'text-gray-400 hover:text-gray-600'
                      }
                    `}
                  >
                    <Grid className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    aria-label="Afficher en liste" aria-pressed={viewMode === 'list'}
                    className={`
                      p-1.5 sm:p-2 rounded-md sm:rounded-lg transition-all
                      ${viewMode === 'list'
                        ? 'bg-white shadow-sm text-[#357A32]'
                        : 'text-gray-400 hover:text-gray-600'
                      }
                    `}
                  >
                    <List className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Contenu : produits ou état vide */}
            {resultsPending ? (
              <p role="status" className="py-12 text-center text-sm text-gray-600">Chargement des résultats…</p>
            ) : processedProducts.length === 0 ? (
              <div
                className="
                  text-center
                  py-12 sm:py-16 md:py-20
                  px-4 sm:px-6
                  bg-gray-50 rounded-2xl sm:rounded-3xl
                  border-2 border-dashed border-gray-200
                "
              >
                <AlertCircle
                  className="
                    h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12
                    mx-auto mb-3 sm:mb-4
                    text-gray-300
                  "
                />
                <h3
                  className="
                    font-seasons text-[#4B2E05]
                    text-sm sm:text-base md:text-lg
                    mb-1 sm:mb-2
                  "
                >
                  {preview && previewRead.failed && !previewRead.result ? 'Catalogue public indisponible' : 'Aucun produit trouvé'}
                </h3>
                <p className="text-[10px] sm:text-xs text-gray-400 mb-4">
                  {preview && previewRead.failed && !previewRead.result
                    ? 'Réessayez de charger les produits publics ou approuvez un exemple dans la simulation.'
                    : 'Essayez de modifier vos critères de recherche'}
                </p>
                <button
                  onClick={handleResetFilters}
                  className="
                    text-[#357A32] font-bold
                    text-[10px] sm:text-xs
                    underline underline-offset-4
                    hover:text-[#2d6a2a] transition-colors
                  "
                >
                  RÉINITIALISER LES FILTRES
                </button>
              </div>
            ) : (
              <div
                className={`
                  grid
                  ${viewMode === 'grid'
                    ? 'grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-6'
                    : 'grid-cols-1 gap-3 sm:gap-4 md:gap-6'
                  }
                `}
              >
                {processedProducts.map((product) => (
                  <div
                    key={preview ? `${(product as PreviewProduct).previewSource}:${product._id}` : product._id}
                    className="w-full"
                  >
                    {preview ? <PreviewProductCard product={product as PreviewProduct} /> : <ProductCard product={product} />}
                  </div>
                ))}
              </div>
            )}
            {catalog && (catalog.pagination.pages > 1 || page > 1) && (
              <nav aria-label="Pagination du catalogue" className="mt-8 flex items-center justify-center gap-4">
                <button type="button" disabled={resultsPending || !catalog.pagination.hasPreviousPage}
                  onClick={() => updateFilter('page', page - 1 === 1 ? null : String(page - 1))}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm disabled:opacity-40">Précédent</button>
                <span className="text-sm text-gray-600">Page {page}{catalog.pagination.pages > 0 ? ` sur ${catalog.pagination.pages}` : ''}</span>
                <button type="button" disabled={resultsPending || !catalog.pagination.hasNextPage}
                  onClick={() => updateFilter('page', String(page + 1))}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm disabled:opacity-40">Suivant</button>
              </nav>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default Products;
