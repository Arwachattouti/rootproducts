import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye, Users, Award, Leaf,
  ArrowRight, Star,
} from 'lucide-react';
import FeaturedProductsCarousel from '../../components/FeaturedProductsCarousel';
import HeritageStory from '../../components/HeritageStory';
import ProducersTeaser from '../../components/ProducersTeaser';
import Newsletter from '../../components/Newsletter';
import { useGetProductsQuery } from '../../state/apiService';
import { useScrollReveal } from '../../hooks/useScrollReveal';
import { Helmet } from 'react-helmet-async';
import { getSiteUrl } from '../../config/company';

const categories = [
  {
    id: 'sucre',
    value: ['confiture'],
    label: 'Douceurs & confiture',
    image: 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346371/1773322842509-019ce246-97b7-7756-b237-f69bce5891ca_wnofzl.png',
  },
  {
    id: 'essentiels',
    value: ['huile', 'miel'],
    label: 'Huiles & miels',
    image: 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346475/1773321214479-019ce22d-ad82-736d-b149-e7d059e8beb5_xck8mt.png',
  },
  {
    id: 'epices',
    value: ['condiments', 'sauce', 'poudre'],
    label: 'Épices & condiments',
    image: 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346464/1773321348111-019ce22f-ecd1-7213-afe7-dfb8db459960_t9hqds.png',
  },
];

const Home: React.FC = () => {
  const {
    data: products = [],
    isLoading,
    error,
  } = useGetProductsQuery();

  const featuredProducts = products.slice(0, 8);

  // ── Hero entrance state ──
  const [heroLoaded, setHeroLoaded] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setHeroLoaded(true), 100);
    return () => clearTimeout(t);
  }, []);

  // ── Scroll reveal refs (un par section) ──
  const productsSection = useScrollReveal(0.1);
  const categoriesTitle = useScrollReveal(0.15);
  const categoriesGrid = useScrollReveal(0.1);
  const storyLeft = useScrollReveal(0.15);
  const storyRight = useScrollReveal(0.1);
  const valuesTitle = useScrollReveal(0.15);
  const valuesGrid = useScrollReveal(0.08);
  const testimTitle = useScrollReveal(0.15);
  const testimGrid = useScrollReveal(0.08);

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      <Helmet>
        <title>ROOT history | L'Excellence du Terroir Tunisien</title>
        <meta name="description" content="Découvrez ROOT history, votre boutique premium de produits du terroir tunisien : Mloukhia, Huile d'olive, Miels et plus encore." />
        <meta property="og:title" content="ROOT history | L'Excellence du Terroir Tunisien" />
        <meta property="og:description" content="Des produits 100% naturels, authentiques et savoureux, directement de la Tunisie à votre table." />
        <link rel="canonical" href={`${getSiteUrl()}/`} />
        <meta property="og:url" content={`${getSiteUrl()}/`} />
      </Helmet>


      {/* ═══════════════════════════════════════
          1. HERO SECTION
      ═══════════════════════════════════════ */}
      <section className="relative w-full bg-[#f4f1ea]">
        <div className="relative w-full h-auto aspect-[16/9] md:aspect-[21/9] lg:aspect-[2.5/1] overflow-hidden">

          {/* Image avec zoom lent */}
          <picture className="absolute inset-0">
            <source
              type="image/webp"
              srcSet="/images/home-480.webp 480w, /images/home-768.webp 768w, /images/home-960.webp 960w, /images/home-1280.webp 1280w, /images/home-1600.webp 1600w, /images/home-1920.webp 1920w"
              sizes="100vw"
            />
            <img
            src="/images/home-1920.webp"
            width={1920}
            height={930}
            alt="Sélection de produits du terroir tunisien"
            ref={(image) => {
              if (image) image.fetchPriority = 'high';
            }}
            className={`
              absolute inset-0 w-full h-full object-cover object-center
              transition-transform duration-[8000ms] ease-out
              ${heroLoaded ? 'scale-105' : 'scale-100'}
            `}
          />
          </picture>

          <div className="absolute inset-0 bg-black/30"></div>

          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6">
            <div className="max-w-sm sm:max-w-4xl">

              {/* Badge — fade-in-down */}
              <div
                className={`
                  flex justify-center mb-2 md:mb-6
                  transition-all duration-700 ease-out
                  ${heroLoaded
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 -translate-y-6'}
                `}
                style={{ transitionDelay: '300ms' }}
              >
                <span className="px-2 py-0.5 rounded bg-[#357A32]/90 text-[#F5F2EA] text-[8px] md:text-xs font-bold tracking-[0.15em] uppercase">
                  Produit du Terroir
                </span>
              </div>

              {/* Titre — fade-in-up */}
              <h1
                className={`
                  text-2xl sm:text-4xl md:text-6xl lg:text-7xl font-seasons
                  text-white leading-tight mb-2 md:mb-6 drop-shadow-lg
                  transition-all duration-1000 ease-out
                  ${heroLoaded
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-8'}
                `}
                style={{ transitionDelay: '500ms' }}
              >
                L'excellence de la <br />
                <span className="text-[#F5F2EA] font-seasons">tradition tunisienne</span>
              </h1>

              {/* Description — fade-in-up */}
              <p
                className={`
                  max-w-xs font-seasons sm:max-w-xl mx-auto text-sm sm:text-base
                  md:text-lg text-white/90 mb-4 md:mb-8 leading-snug
                  md:leading-relaxed font-medium drop-shadow-md
                  transition-all duration-1000 ease-out
                  ${heroLoaded
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-8'}
                `}
                style={{ transitionDelay: '700ms' }}
              >
                Une alimentation durable, saine et responsable.
              </p>

              {/* Boutons — fade-in-up + scale */}
              {/* Boutons responsive */}
              {/* Boutons — same line mobile */}
              <div
                className={`
    flex flex-row items-center justify-center
    gap-2 sm:gap-4
    transition-all duration-1000 ease-out
    ${heroLoaded
                    ? "opacity-100 translate-y-0 scale-100"
                    : "opacity-0 translate-y-6 scale-95"}
  `}
                style={{ transitionDelay: "900ms" }}
              >

                {/* Bouton produits */}
                <Link
                  to="/products"
                  className="
      bg-[#4B2E05] hover:bg-[#5E2F00]
      text-white font-seasons font-semibold
      px-3 py-1.5 sm:px-6 sm:py-2.5 md:px-10 md:py-3
      rounded-md sm:rounded-lg md:rounded-xl
      text-[10px] sm:text-sm md:text-lg
      shadow-md hover:shadow-lg
      transition-all duration-300
      active:scale-95
    "
                >
                  Découvrir
                </Link>

                {/* Bouton histoire */}
                <Link
                  to="/about"
                  className="
      border border-[#4B2E05]
       text-white
      hover:bg-[#4B2E05] hover:text-white
      font-seasons font-semibold
      px-3 py-1.5 sm:px-6 sm:py-2.5 md:px-10 md:py-3
      rounded-md sm:rounded-lg md:rounded-xl
      text-[10px] sm:text-sm md:text-lg
      transition-all duration-300
      active:scale-95
    "
                >
                  Notre histoire
                </Link>

              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          1.5 BRAND MARQUEE
      ═══════════════════════════════════════ */}
      <ProducersTeaser />

      {/* ═══════════════════════════════════════
          2. NOS PRODUITS (Saison)
      ═══════════════════════════════════════ */}
      <section className="py-8 sm:py-12 md:py-20 bg-white">
        <div
          ref={productsSection.ref}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
        >

          <h2
            className={`
              font-seasons text-[#4B2E05]
              text-2xl sm:text-3xl md:text-5xl
              mb-4 sm:mb-6
              transition-all duration-700 ease-out
              ${productsSection.isVisible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-10'}
            `}
          >
            Nos produits
          </h2>

          <div
            className={`
              transition-all duration-800 ease-out
              ${productsSection.isVisible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-12'}
            `}
            style={{ transitionDelay: '200ms' }}
          >
            <FeaturedProductsCarousel
              products={featuredProducts}
              isLoading={isLoading}
              error={error}
            />
          </div>

          <div
            className={`
    mt-6 sm:mt-8 md:mt-12
    transition-all duration-700 ease-out
    ${productsSection.isVisible
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-6"
              }
  `}
            style={{ transitionDelay: "400ms" }}
          >
            <Link
              to="/products"
              className="
      inline-flex items-center gap-3
      px-5 sm:px-6 py-2.5 sm:py-3
      font-seasons text-sm sm:text-base md:text-lg
      text-[#4B2E05]
      border border-[#4B2E05]
      rounded-full
      transition-all duration-300
      group relative overflow-hidden
    "
            >
              {/* Hover background */}
              <span className="absolute inset-0 bg-[#4B2E05] opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>

              {/* Text */}
              <span className="relative z-10 group-hover:text-white transition-colors duration-300">
                Voir tous les produits
              </span>

              {/* Icon */}
              <ArrowRight
                className="
        relative z-10
        h-4 w-4 md:h-5 md:w-5
        transition-all duration-300
        group-hover:translate-x-1 group-hover:text-white
      "
              />
            </Link>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          3. CATÉGORIES
      ═══════════════════════════════════════ */}
      <section className="py-14 md:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Title */}
          <div
            ref={categoriesTitle.ref}
            className={`
              text-center mb-12 md:mb-16
              transition-all duration-700 ease-out
              ${categoriesTitle.isVisible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-10'}
            `}
          >
            <h2 className="font-seasons text-3xl md:text-4xl lg:text-5xl text-[#4B2E05]">
              Nos Catégories
            </h2>
          </div>

          {/* Categories — staggered */}
          <div
            ref={categoriesGrid.ref}
            className="
              flex gap-5 overflow-x-auto scrollbar-transparent snap-x snap-mandatory pb-4
              md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-8 md:overflow-visible
            "
          >
            {categories.filter(c => c.id !== 'all').map((cat, index) => (
              <div
                key={cat.id}
                className={`
                  relative group
                  min-w-[260px] sm:min-w-[280px] md:min-w-0
                  h-[320px] md:h-[380px]
                  rounded-3xl overflow-hidden
                  shadow-sm hover:shadow-xl
                  transition-all duration-500
                  snap-center
                  ${categoriesGrid.isVisible
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-16 scale-95'}
                `}
                style={{
                  transitionDelay: categoriesGrid.isVisible
                    ? `${index * 150}ms`
                    : '0ms',
                  transitionDuration: '800ms',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <img
                  src={cat.image}
                  alt={cat.label}
                  className="
                    absolute inset-0 w-full h-full object-cover
                    transition-transform duration-700
                    group-hover:scale-110
                  "
                  loading="lazy"
                />

                <div className="
                  absolute inset-0
                  bg-gradient-to-t from-black/70 via-black/30 to-transparent
                  transition-opacity duration-500
                " />

                <div className="absolute inset-0 flex items-end justify-center p-6 text-center">
                  <h3 className="text-white font-seasons text-xl md:text-2xl tracking-wide">
                    {cat.label}
                  </h3>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div
            className={`
              mt-12 md:mt-16 text-center
              transition-all duration-700 ease-out
              ${categoriesGrid.isVisible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-6'}
            `}
            style={{ transitionDelay: '600ms' }}
          >


          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          4. NOTRE HISTOIRE (REFACTORED)
      ═══════════════════════════════════════ */}
      <HeritageStory />

      {/* ═══════════════════════════════════════
          5. NOS VALEURS
      ═══════════════════════════════════════ */}
      <section className="py-10 sm:py-16 md:py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            ref={valuesTitle.ref}
            className={`text-center mb-8 sm:mb-12 md:mb-20 transition-all duration-700 ease-out ${
              valuesTitle.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <h2 className="font-seasons text-[#4B2E05] text-2xl sm:text-3xl md:text-5xl mb-3 sm:mb-4">
              Nos valeurs
            </h2>
            <div
              className={`h-px bg-[#357A32]/30 mx-auto transition-all duration-1000 ease-out ${
                valuesTitle.isVisible ? 'w-20 sm:w-32' : 'w-0'
              }`}
              style={{ transitionDelay: '400ms' }}
            />
          </div>

          <div
            ref={valuesGrid.ref}
            className="grid gap-4 sm:gap-6 md:gap-8 grid-cols-2 lg:grid-cols-4"
          >
            {[
              {
                Icon: Award,
                color: 'text-yellow-600',
                title: 'Qualité',
                desc: 'Soutenir les petits agriculteurs pour offrir des produits sains et de haute qualité.',
              },
              {
                Icon: Leaf,
                color: 'text-green-700',
                title: 'Durabilité',
                desc: 'Une agriculture respectueuse pour un impact positif sur les générations futures.',
              },
              {
                Icon: Users,
                color: 'text-blue-600',
                title: 'Solidarité',
                desc: 'Valoriser le travail local et contribuer au développement du terroir tunisien.',
              },
              {
                Icon: Eye,
                color: 'text-purple-600',
                title: 'Transparence',
                desc: "Un processus clair et responsable de la terre jusqu'à votre table.",
              },
            ].map((val, index) => (
              <div
                key={val.title}
                className={`
                  text-center p-4 sm:p-6
                  bg-white rounded-xl
                  shadow-md hover:shadow-xl
                  hover:-translate-y-2
                  transition-all duration-500
                  ${valuesGrid.isVisible
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-12 scale-95'}
                `}
                style={{
                  transitionDelay: valuesGrid.isVisible
                    ? `${index * 120}ms`
                    : '0ms',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <val.Icon
                  className={`
                    h-8 w-8 sm:h-10 sm:w-10
                    ${val.color} mx-auto mb-3 sm:mb-4
                  `}
                />
                <h3
                  className="
                    font-seasons text-gray-900
                    text-base sm:text-xl md:text-2xl lg:text-3xl
                    mb-1 sm:mb-2
                  "
                >
                  {val.title}
                </h3>
                <p
                  className="
                    font-seasons
                    text-xs sm:text-sm md:text-base lg:text-xl
                    text-gray-600
                  "
                >
                  {val.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          6. TÉMOIGNAGES
      ═══════════════════════════════════════ */}
      <section className="py-8 sm:py-16 md:py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <h2
            ref={testimTitle.ref}
            className={`
              text-center font-seasons text-[#4B2E05]
              text-2xl sm:text-3xl md:text-5xl
              mb-6 sm:mb-10 md:mb-14
              transition-all duration-700 ease-out
              ${testimTitle.isVisible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-10'}
            `}
          >
            Ce que disent nos clients
          </h2>

          <div
            ref={testimGrid.ref}
            className="
              grid gap-4 sm:gap-6 md:gap-8
              grid-cols-1 md:grid-cols-3
            "
          >
            {[
              {
                name: 'Fatima Z.',
                stars: 5,
                date: 'Il y a 2 jours',
                text: "\"La meilleure mloukhia que j'ai goûtée depuis longtemps ! Le goût est authentique et la qualité irréprochable.\"",
              },
              {
                name: 'Youssef B.',
                stars: 4,
                date: 'Il y a 5 jours',
                text: "\"Livraison rapide et emballage soigné. J'ai commandé le coffret découverte, excellent rapport qualité-prix.\"",
              },
              {
                name: 'Leila H.',
                stars: 5,
                date: 'Il y a 1 semaine',
                text: '"Mes enfants adorent ! Enfin une mloukhia de qualité premium accessible."',
              },
            ].map((t, index) => (
              <div
                key={t.name}
                className={`
                  bg-white p-5 sm:p-6 md:p-8 rounded-xl shadow-lg
                  hover:-translate-y-2 hover:shadow-2xl
                  transition-all duration-500
                  ${testimGrid.isVisible
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-16'}
                `}
                style={{
                  transitionDelay: testimGrid.isVisible
                    ? `${index * 180}ms`
                    : '0ms',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <div className="flex items-center mb-3 sm:mb-4">
                  <div className="flex text-yellow-500">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 sm:h-5 sm:w-5 ${i < t.stars ? 'fill-current' : ''
                          }`}
                      />
                    ))}
                  </div>
                  <p className="text-[10px] sm:text-sm text-gray-500 ml-2 sm:ml-3 font-seasons">
                    {t.date}
                  </p>
                </div>
                <div className="mb-2 sm:mb-4">
                  <div className="font-seasons text-gray-900 text-sm sm:text-base">
                    {t.name}
                  </div>
                </div>
                <p className="font-seasons text-xs sm:text-sm md:text-base lg:text-xl text-gray-700">
                  {t.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          7. NEWSLETTER
      ═══════════════════════════════════════ */}
      <Newsletter />
    </div>
  );
};

export default Home;
