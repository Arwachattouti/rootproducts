// components/FeaturedProductsCarousel.tsx
import React, { useRef, useEffect, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import ProductCard from './ProductCard';
import ProductCardSkeleton from './ProductCardSkeleton';
import { Product } from '../types';  // ← Importer le VRAI type
import { messageFromApiError } from '../utils/apiError';

interface FeaturedProductsCarouselProps {
  products: Product[];          // ← Utiliser le vrai type ici
  isLoading: boolean;
  /** Erreur RTK Query : le message serveur est extrait à l'affichage. */
  error?: unknown;
  autoScrollInterval?: number;
}

const FeaturedProductsCarousel: React.FC<FeaturedProductsCarouselProps> = ({
  products,
  isLoading,
  error,
  autoScrollInterval = 3000,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  /**
   * P1-5 : le défilement automatique (3 s, mobile seulement) n'avait ni pause,
   * ni flèches, ni respect de `prefers-reduced-motion` — un contenu qui bouge
   * sans moyen de l'arrêter (WCAG 2.2.2). Il est désormais :
   *  - arrêté au survol et au focus clavier ;
   *  - arrêté par un bouton pause explicite ;
   *  - désactivé d'office si le visiteur a demandé moins d'animations ;
   *  - complété par deux flèches qui ne dépendent pas du défilement auto.
   */
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  const step = (direction: 1 | -1) => {
    const container = scrollRef.current;
    if (!container) return;
    const firstCard = container.firstChild as HTMLElement | null;
    const cardWidth = (firstCard?.offsetWidth ?? container.clientWidth * 0.8) + 12;
    container.scrollBy({ left: direction * cardWidth, behavior: 'smooth' });
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || products.length === 0) return;
    // Aucune animation automatique si le visiteur la refuse ou l'a mise en pause.
    if (prefersReducedMotion || isPaused) return;

    const isMobile = window.innerWidth < 768;
    if (!isMobile) return;

    const firstCard = container.firstChild as HTMLElement;
    if (!firstCard) return;
    const cardWidth = firstCard.offsetWidth + 12;

    const interval = setInterval(() => {
      if (container.scrollLeft + container.offsetWidth >= container.scrollWidth - 8) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: cardWidth, behavior: 'smooth' });
      }
    }, autoScrollInterval);

    return () => clearInterval(interval);
  }, [products, autoScrollInterval, isPaused, prefersReducedMotion]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
        {[...Array(4)].map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (error) {
    const errorMessage = messageFromApiError(error, 'Erreur lors du chargement des produits phares.');
    return (
      <div className="flex justify-center items-center py-10 text-red-600">
        <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6 mr-2" />
        <p className="text-sm sm:text-base">{errorMessage}</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-8 sm:py-12">
        <p className="text-gray-500 text-sm sm:text-lg">
          Aucun produit phare disponible pour le moment.
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative w-full"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsPaused(false);
      }}
    >
      {/* Contrôles : toujours visibles, utilisables au clavier et au doigt. */}
      <div className="flex justify-end items-center gap-1.5 mb-2 md:hidden">
        <button
          type="button"
          onClick={() => setIsPaused((paused) => !paused)}
          aria-pressed={isPaused || prefersReducedMotion}
          aria-label={
          prefersReducedMotion
            ? 'Défilement automatique désactivé (préférence système)'
            : isPaused
              ? 'Reprendre le défilement'
              : 'Mettre le défilement en pause'
        }
          className="p-2 rounded-full border border-[#4B2E05]/20 text-[#4B2E05] bg-white"
        >
          {isPaused || prefersReducedMotion ? (
            <Play className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Produit précédent"
          className="p-2 rounded-full border border-[#4B2E05]/20 text-[#4B2E05] bg-white"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Produit suivant"
          className="p-2 rounded-full border border-[#4B2E05]/20 text-[#4B2E05] bg-white"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={scrollRef}
        tabIndex={0}
        aria-label="Produits mis en avant, faites défiler horizontalement"
        role="region"
        className="
          flex flex-nowrap overflow-x-auto
          gap-3 pb-4 sm:pb-8
          scrollbar-hide snap-x snap-mandatory
          px-2 sm:px-4 scroll-smooth
          md:grid md:grid-cols-2
          lg:grid-cols-3 xl:grid-cols-4
          md:gap-4 lg:gap-6
          md:overflow-x-visible md:px-0
        "
      >
        {products.map((product) => (
          <div
            key={product._id}
            className="
              snap-start flex-shrink-0
              w-[75vw] sm:w-[60vw] md:w-full
              h-full
            "
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </div>
  );
};

export default FeaturedProductsCarousel;
