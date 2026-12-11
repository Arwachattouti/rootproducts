import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Loader2,
  MapPin,
  ChevronRight,
  Package,
} from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { getSiteUrl } from '../../config/company';
import { useGetProductsQuery } from '../../state/apiService';
import { productPath } from '../../utils/productUrl';
import type { Product } from '../../types';
import {
  PRODUCER_REGIONS,
  primaryRegion,
  regionCoordinates,
  regionDescription,
} from '../../utils/producerRegions';

/**
 * « Nos origines » — P1-9 (audit du 6 décembre 2026).
 *
 * La page affichait une carte Leaflet où **17 produits sur 17** tombaient sur
 * le même point (aucun n'a de coordonnée en base) : une carte qui ne montrait
 * aucune région. Elle regroupait par ailleurs le champ `origin` brut, ce qui
 * donnait une région nommée « Tunisie » (9 produits) et une autre nommée
 * « Soliman, Nabeul, Tunisie ».
 *
 * Désormais : regroupement par région **réellement reconnue**, aucun point
 * inventé, et les produits dont l'origine n'est pas renseignée sont annoncés
 * comme tels au lieu d'être placés sur une carte.
 */
const Carte: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const { data: products = [], isLoading } = useGetProductsQuery();

  /** Produits par région connue + produits sans origine exploitable. */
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
      description: region.description,
      products: map.get(region.name) ?? [],
      count: map.get(region.name)?.length ?? 0,
      coordinates: regionCoordinates(region.name),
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
        <p className="mt-4 font-seasons text-gray-600">Chargement de la carte...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Nos origines — régions de production | ROOT history</title>
        <meta
          name="description"
          content="Les régions de Tunisie d’où viennent nos produits : Béja, Nabeul, Soliman, Tunis, Tozeur… et les origines encore à préciser."
        />
        <link rel="canonical" href={`${getSiteUrl()}/carte`} />
      </Helmet>

      {/* HEADER */}
      <section className="py-10 sm:py-16 bg-gray-50 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <span className="inline-block px-3 py-1 rounded bg-[#357A32]/10 text-[#357A32] text-[10px] font-bold tracking-widest uppercase mb-4">
            Régions de production
          </span>
          <h1 className="text-3xl md:text-5xl font-seasons text-[#4B2E05] mb-4">
            Nos origines
          </h1>
          <p className="max-w-2xl mx-auto font-seasons text-sm md:text-base text-gray-600">
            Les régions de Tunisie citées sur nos fiches produits, et les
            produits dont l’origine est encore à préciser.
          </p>
        </div>
      </section>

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
              {byRegion.length} région{byRegion.length > 1 ? 's' : ''} de production
              {withoutRegion.length > 0 ? ` · ${withoutRegion.length} produit(s) sans origine renseignée` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* CONTENU PRINCIPAL — une carte n'est affichée que si des coordonnées
          existent réellement. Aucun point n'est inventé. */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {filteredRegions.length === 0 ? (
          <div className="text-center py-16 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
            <MapPin className="h-8 w-8 text-gray-500 mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm text-gray-600 font-seasons">
              {byRegion.length === 0
                ? 'Aucune origine n’est renseignée sur les fiches produits pour le moment.'
                : 'Aucune région ne correspond à cette recherche.'}
            </p>
            {byRegion.length === 0 && (
              <Link
                to="/products"
                className="inline-block mt-4 text-sm font-bold text-[#357A32] underline underline-offset-4"
              >
                Voir tous les produits
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRegions.map((region) => (
              <section
                key={region.name}
                className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm"
                aria-labelledby={`region-${region.name}`}
              >
                <div className="flex justify-between items-start gap-3 mb-2">
                  <h2
                    id={`region-${region.name}`}
                    className="text-lg font-seasons text-[#4B2E05]"
                  >
                    {region.name}
                  </h2>
                  <span className="bg-[#357A32]/10 text-[#2d6a2a] text-[10px] px-2 py-1 rounded-full font-bold whitespace-nowrap">
                    {region.count} produit{region.count > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-xs text-gray-600 font-seasons leading-relaxed mb-3">
                  {regionDescription(region.name)}
                </p>
                <ul className="space-y-1.5 mb-3">
                  {region.products.slice(0, 4).map((product) => (
                    <li key={product._id}>
                      <Link
                        to={productPath(product)}
                        className="text-sm text-[#4B2E05] hover:text-[#357A32] underline-offset-4 hover:underline"
                      >
                        {product.name}
                      </Link>
                    </li>
                  ))}
                  {region.count > 4 && (
                    <li className="text-xs text-gray-600">et {region.count - 4} autre(s)…</li>
                  )}
                </ul>
                <Link
                  to={`/products?search=${encodeURIComponent(region.name)}`}
                  className="inline-flex items-center text-[10px] text-[#357A32] font-bold uppercase tracking-wider hover:text-[#4B2E05]"
                >
                  Voir les produits de la région
                  <ChevronRight className="w-3 h-3 ml-1" aria-hidden="true" />
                </Link>
              </section>
            ))}
          </div>
        )}

        {withoutRegion.length > 0 && (
          <section className="mt-10 bg-[#F5F2EA] rounded-2xl p-5 border border-[#4B2E05]/10">
            <h2 className="text-base font-seasons text-[#4B2E05] mb-2 flex items-center gap-2">
              <Package className="h-4 w-4" aria-hidden="true" />
              Produits dont l’origine reste à préciser
            </h2>
            <p className="text-xs text-[#4B2E05]/70 font-seasons leading-relaxed mb-3">
              Ces fiches n’indiquent pas encore de région de production. Nous ne leur
              attribuons pas d’origine par défaut : la liste sera complétée par l’équipe.
            </p>
            <ul className="flex flex-wrap gap-2">
              {withoutRegion.slice(0, 12).map((product) => (
                <li key={product._id}>
                  <Link
                    to={productPath(product)}
                    className="inline-block text-xs px-2.5 py-1 rounded-full bg-white border border-[#4B2E05]/15 text-[#4B2E05] hover:border-[#357A32]"
                  >
                    {product.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};

export default Carte;
