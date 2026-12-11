import { formatDinars } from '../../utils/pricing';
import { useShippingSettings } from '../../utils/shippingSettings';
import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Leaf,
  ArrowRight,
  HeartHandshake,
  Sun,
  Search,
  Loader2,
  MapPin,
  ChevronRight,
} from 'lucide-react';
import { useGetProductsQuery } from '../../state/apiService';
import type { Product } from '../../types';
import {
  PRODUCER_REGIONS,
  primaryRegion,
  regionDescription,
} from '../../utils/producerRegions';

const About: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  // P0-6 : le bandeau de chiffres doit refléter les réglages réels.
  const shipping = useShippingSettings();

  const { data: products = [], isLoading } = useGetProductsQuery();

  // Remonter en haut de la page au chargement
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  /**
   * P1-9 : regroupement par région RÉELLEMENT reconnue dans `origin`.
   * Avant, le repli « Tunisie » créait une fausse région, et
   * « Soliman, Nabeul, Tunisie » une région distincte. Les produits sans
   * origine exploitable sont comptés à part, pas rangés sur une carte.
   */
  const { byRegion, withoutRegion } = useMemo(() => {
    const map = new Map<string, Product[]>();
    const unknown: Product[] = [];
    products.forEach((product) => {
      const region = primaryRegion(product.origin);
      if (!region) {
        unknown.push(product);
        return;
      }
      map.set(region, [...(map.get(region) ?? []), product]);
    });

    const rows = PRODUCER_REGIONS.map((region) => ({
      name: region.name,
      count: map.get(region.name)?.length ?? 0,
      products: map.get(region.name) ?? [],
    }))
      .filter((region) => region.count > 0)
      .sort((a, b) => b.count - a.count);

    return { byRegion: rows, withoutRegion: unknown };
  }, [products]);

  const filteredRegions = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return byRegion;
    return byRegion.filter((region) => region.name.toLowerCase().includes(term));
  }, [byRegion, searchQuery]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#357A32]" />
        <p className="mt-4 font-seasons text-gray-600">
          Chargement de la carte...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* ════════ HERO SECTION HARMONISÉE ════════ */}
      <section className="py-8 sm:py-12 md:py-20 bg-gray-50 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          {/* Badge style Blog */}
          <span className="inline-block px-2.5 sm:px-3 py-1 rounded bg-[#357A32]/10 text-[#357A32] text-[9px] sm:text-[10px] font-bold tracking-[0.15em] sm:tracking-[0.2em] uppercase">
            Notre essence
          </span>

          {/* Titre avec font-seasons et couleurs du terroir */}
          <h1 className="text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-seasons text-[#4B2E05] mt-3 sm:mt-4 md:mt-6 mb-3 sm:mb-4 md:mb-6 leading-tight">
            L'Âme du <br className="hidden sm:block" />
            <span className="text-[#357A32] font-seasons">Terroir Tunisien</span>
          </h1>

          {/* Description centrée et harmonisée */}
          <p className="max-w-2xl mx-auto font-seasons text-sm sm:text-base md:text-lg lg:text-xl px-2 text-gray-700">
            De la terre à votre table, nous cultivons l'authenticité et
            préservons le{' '}
            <span className="text-[#357A32]">savoir-faire ancestral</span> pour
            vous offrir le meilleur de la nature.
          </p>
        </div>
      </section>

      {/* ════════ STORY SECTION ════════ */}
      <section className="py-12 sm:py-16 md:py-24 bg-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center gap-10 sm:gap-12 lg:gap-20">
            {/* COLONNE IMAGE (Avec Badge Flottant) */}
            <div className="w-full lg:w-5/12 relative mt-8 lg:mt-0 order-2 lg:order-1">
              <div className="relative h-[350px] sm:h-[450px] md:h-[500px] lg:h-[650px] w-full rounded-2xl sm:rounded-[2rem] lg:rounded-[3rem] overflow-hidden shadow-2xl shadow-[#4B2E05]/10 group">
                <img
                  src="/images/arbre-1200.webp"
                  srcSet="/images/arbre-480.webp 480w, /images/arbre-768.webp 768w, /images/arbre-960.webp 960w, /images/arbre-1200.webp 1200w"
                  sizes="(max-width: 768px) 100vw, 42vw"
                  width={1200}
                  height={1600}
                  loading="lazy"
                  alt="Arbre aux racines visibles, illustration du lien au terroir"
                  className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-1000 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
              </div>

              {/* Badge éditorial */}
              <div className="absolute -bottom-6 -right-6 sm:-bottom-8 sm:-right-8 lg:-bottom-10 lg:-right-10 bg-[#4B2E05] text-white p-4 sm:p-6 lg:p-8 rounded-full border-4 sm:border-8 border-white shadow-xl animate-in fade-in zoom-in duration-1000 delay-300">
                <div className="text-center">
                  <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#357A32] mb-1">
                    ROOT
                  </span>
                  <span className="block text-2xl sm:text-3xl lg:text-4xl font-serif italic leading-none">
                    history
                  </span>
                </div>
              </div>
            </div>

            {/* COLONNE TEXTE */}
            <div className="w-full lg:w-7/12 order-1 lg:order-2">
              <div className="mb-6 sm:mb-8 lg:mb-10">
                <h2 className="text-[#4B2E05] font-serif text-2xl sm:text-4xl md:text-5xl lg:text-6xl mb-4 sm:mb-6">
                  Nos Racines
                </h2>
                <div className="h-1 sm:h-1.5 w-16 sm:w-24 bg-[#357A32] rounded-full"></div>
              </div>

              <div className="space-y-5 sm:space-y-6 md:space-y-8 text-gray-700 leading-relaxed font-seasons">
                <p className="text-base sm:text-lg md:text-xl lg:text-2xl">
                  <strong className="text-[#4B2E05] font-bold">
                    ROOT history
                  </strong>{' '}
                  est bien plus qu'une marque. C'est un concept né d'une passion
                  profonde pour la valorisation des produits de terroir tunisiens
                  et la préservation de nos traditions locales.
                </p>

                <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-gray-600">
                  Nous mettons en lumière le savoir-faire inestimable de nos
                  producteurs artisans et de nos petits agriculteurs. En leur
                  offrant visibilité et soutien technique, nous contribuons à
                  développer une production d'une qualité exceptionnelle, dans le
                  respect de la terre.
                </p>

                {/* Citation stylisée */}
                <div className="relative pt-6 sm:pt-8 mt-6 sm:mt-8 border-t border-gray-100">
                  <div className="absolute top-0 left-0 -mt-3 sm:-mt-4 text-4xl sm:text-5xl text-[#357A32]/20 font-serif">
                    "
                  </div>
                  <p className="text-[#4B2E05] text-lg sm:text-xl md:text-2xl lg:text-3xl leading-snug italic font-serif relative z-10 pl-4 sm:pl-6">
                    ROOT history incarne la tradition, le terroir et l'engagement
                    pour une alimentation saine et responsable.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════ IMPACT / CHIFFRES CLÉS (Section sombre) ════════ */}
      <section className="py-12 sm:py-16 lg:py-20 bg-[#4B2E05] relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] mix-blend-overlay"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 sm:gap-12 text-center divide-x-0 md:divide-x divide-white/10">
            <div className="space-y-2">
              <div className="text-3xl sm:text-4xl lg:text-5xl font-serif italic text-[#357A32]">
                35+
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-white/80 uppercase tracking-widest">
                Années d'expertise
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl sm:text-4xl lg:text-5xl font-serif italic text-[#357A32]">
                100%
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-white/80 uppercase tracking-widest">
                Naturel & Pur
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl sm:text-4xl lg:text-5xl font-serif italic text-[#357A32]">
                50+
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-white/80 uppercase tracking-widest">
                Artisans soutenus
              </div>
            </div>
            {/* P0-6 : « 24h » était un délai inventé, aucun réglage de délai
                n'existe. Le chiffre est remplacé par une promesse tenable,
                pilotée par les réglages de livraison. */}
            <div className="space-y-2">
              <div className="text-xl sm:text-2xl lg:text-3xl font-serif italic text-[#357A32]">
                {shipping.freeShippingThreshold > 0
                  ? `Dès ${formatDinars(shipping.freeShippingThreshold)}`
                  : 'Offerte'}
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-white/80 uppercase tracking-widest">
                Livraison offerte
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════ NOS VALEURS ════════ */}
      <section className="py-16 sm:py-24 md:py-32 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12 sm:mb-16 md:mb-24">
            <span className="text-[#357A32] text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] mb-3 block">
              Notre boussole
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif text-[#4B2E05] mb-4">
              Valeurs Fondamentales
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {/* Qualité */}
            <div className="group bg-white p-8 sm:p-10 rounded-2xl sm:rounded-[2rem] border border-gray-100 hover:border-[#357A32]/30 shadow-sm hover:shadow-xl hover:shadow-[#357A32]/5 transition-all duration-500 hover:-translate-y-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-yellow-50 text-yellow-600 rounded-xl sm:rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <Award className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl sm:text-2xl font-serif text-gray-900 mb-3 group-hover:text-[#357A32] transition-colors">
                Qualité absolue
              </h3>
              <p className="font-seasons text-sm sm:text-base text-gray-500 leading-relaxed">
                Une sélection rigoureuse pour vous offrir des produits sains,
                riches en goût et d'une qualité irréprochable.
              </p>
            </div>

            {/* Durabilité */}
            <div className="group bg-white p-8 sm:p-10 rounded-2xl sm:rounded-[2rem] border border-gray-100 hover:border-[#357A32]/30 shadow-sm hover:shadow-xl hover:shadow-[#357A32]/5 transition-all duration-500 hover:-translate-y-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-green-50 text-green-700 rounded-xl sm:rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-300">
                <Leaf className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl sm:text-2xl font-serif text-gray-900 mb-3 group-hover:text-[#357A32] transition-colors">
                Éco-responsabilité
              </h3>
              <p className="font-seasons text-sm sm:text-base text-gray-500 leading-relaxed">
                Une agriculture respectueuse de l'environnement pour laisser un
                impact positif aux générations futures.
              </p>
            </div>

            {/* Solidarité */}
            <div className="group bg-white p-8 sm:p-10 rounded-2xl sm:rounded-[2rem] border border-gray-100 hover:border-[#357A32]/30 shadow-sm hover:shadow-xl hover:shadow-[#357A32]/5 transition-all duration-500 hover:-translate-y-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-50 text-blue-600 rounded-xl sm:rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <HeartHandshake className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl sm:text-2xl font-serif text-gray-900 mb-3 group-hover:text-[#357A32] transition-colors">
                Solidarité
              </h3>
              <p className="font-seasons text-sm sm:text-base text-gray-500 leading-relaxed">
                Valoriser le travail local et contribuer au développement
                économique de nos artisans et régions.
              </p>
            </div>

            {/* Transparence */}
            <div className="group bg-white p-8 sm:p-10 rounded-2xl sm:rounded-[2rem] border border-gray-100 hover:border-[#357A32]/30 shadow-sm hover:shadow-xl hover:shadow-[#357A32]/5 transition-all duration-500 hover:-translate-y-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-purple-50 text-purple-600 rounded-xl sm:rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-300">
                <Sun className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl sm:text-2xl font-serif text-gray-900 mb-3 group-hover:text-[#357A32] transition-colors">
                Transparence
              </h3>
              <p className="font-seasons text-sm sm:text-base text-gray-500 leading-relaxed">
                Une traçabilité totale et un processus clair et honnête, de la
                terre de nos ancêtres jusqu'à votre table.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ════════ CALL TO ACTION ════════ */}
      <section className="py-16 sm:py-20 lg:py-24 bg-white border-t border-gray-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif text-[#4B2E05] mb-4 sm:mb-6">
            Prêt à goûter l'authentique ?
          </h2>
          <p className="text-sm sm:text-base md:text-lg text-gray-600 font-seasons mb-8 sm:mb-10 max-w-2xl mx-auto">
            Explorez notre collection de produits naturels, préparés avec soin
            selon des méthodes traditionnelles pour réveiller vos papilles.
          </p>
          <button
            onClick={() => navigate('/products')}
            className="inline-flex items-center gap-3 bg-[#4B2E05] text-white px-8 sm:px-10 py-4 sm:py-5 rounded-xl sm:rounded-2xl font-bold uppercase text-xs sm:text-sm tracking-widest hover:bg-[#357A32] transition-colors shadow-lg hover:shadow-xl active:scale-95 group"
          >
            Découvrir la boutique
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </section>

      {/* ════════ SECTION CARTE DES RÉGIONS ════════ */}
      <section className="bg-gray-50 border-t border-gray-100">
        {/* HEADER */}
        <div className="py-10 sm:py-16 border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <span className="inline-block px-3 py-1 rounded bg-[#357A32]/10 text-[#357A32] text-[10px] font-bold tracking-widest uppercase mb-4">
              🇹🇳 Explorateur de Régions
            </span>
            <h2 className="text-3xl md:text-5xl font-seasons text-[#4B2E05] mb-4">
              Nos Origines
            </h2>
            <p className="max-w-2xl mx-auto font-seasons text-sm md:text-base text-gray-600">
              Parcourez la Tunisie à travers ses spécialités locales et l'origine
              de nos produits.
            </p>
          </div>
        </div>

        {/* FILTRES & RECHERCHE */}
        <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative w-full sm:max-w-md group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 group-focus-within:text-[#357A32]" />
                <input
                  type="text"
                  placeholder="Rechercher une ville ou région..."
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-4 focus:ring-[#357A32]/10 focus:border-[#357A32] outline-none text-sm font-seasons transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <p className="text-xs font-seasons text-[#4B2E05]/80 sm:max-w-xs">
                {byRegion.length} région{byRegion.length > 1 ? 's' : ''} citée
                {byRegion.length > 1 ? 's' : ''} sur nos fiches produits
                {withoutRegion.length > 0
                  ? ` · ${withoutRegion.length} produit(s) sans origine renseignée`
                  : ''}
              </p>
            </div>
          </div>
        </div>

        {/* CONTENU PRINCIPAL — aucune carte n'est affichée : aucun produit ne
            porte de coordonnée réelle. Une liste factuelle vaut mieux qu'une
            carte où tout tombe au même point. */}
        <div className="max-w-7xl mx-auto px-4 py-8">
          {filteredRegions.length === 0 ? (
            <div className="text-center py-14 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <MapPin className="h-8 w-8 text-gray-500 mx-auto mb-3" aria-hidden="true" />
              <p className="text-sm text-gray-600 font-seasons">
                {byRegion.length === 0
                  ? 'Aucune origine n’est renseignée sur les fiches produits pour le moment.'
                  : 'Aucune région ne correspond à cette recherche.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRegions.map((region) => (
                <section
                  key={region.name}
                  className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm"
                  aria-labelledby={`about-region-${region.name}`}
                >
                  <div className="flex justify-between items-start gap-3 mb-2">
                    <h3
                      id={`about-region-${region.name}`}
                      className="text-lg font-seasons text-[#4B2E05]"
                    >
                      {region.name}
                    </h3>
                    <span className="bg-[#357A32]/10 text-[#2d6a2a] text-[10px] px-2 py-1 rounded-full font-bold whitespace-nowrap">
                      {region.count} produit{region.count > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 font-seasons leading-relaxed mb-3">
                    {regionDescription(region.name)}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/products?search=${encodeURIComponent(region.name)}`)
                    }
                    className="inline-flex items-center text-[10px] text-[#357A32] font-bold uppercase tracking-wider hover:text-[#4B2E05]"
                  >
                    Explorer la région
                    <ChevronRight className="w-3 h-3 ml-1" aria-hidden="true" />
                  </button>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default About;
