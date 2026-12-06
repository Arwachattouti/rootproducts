// frontend/src/pages/Home.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import {
  Eye, Users, Award, Leaf,
  ArrowRight, Star,ChevronLeft, ChevronRight, 
} from 'lucide-react';
import FeaturedProductsCarousel from '../../components/FeaturedProductsCarousel';
import { useGetProductsQuery } from '../../state/apiService';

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
    label: 'Huiles & Miels',
    image: 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346475/1773321214479-019ce22d-ad82-736d-b149-e7d059e8beb5_xck8mt.png', 
  },
  {
    id: 'epices',
    value: ['condiments', 'sauce', 'poudre' ],
    label: 'Ã‰pices & condiments',
    image: 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346464/1773321348111-019ce22f-ecd1-7213-afe7-dfb8db459960_t9hqds.png',
  }
  
];
const Home: React.FC = () => {
  const {
    data: products = [],
    isLoading,
    error,
  } = useGetProductsQuery();

  const featuredProducts = products.slice(0, 8);

  return (
    <div className="min-h-screen bg-white">

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          1. HERO SECTION
      â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
         <section className="relative w-full bg-[#f4f1ea]">
             {/* Conteneur principal qui respecte les proportions de l'image */}
             <div className="relative w-full h-auto aspect-[16/9] md:aspect-[21/9] lg:aspect-[2.5/1] overflow-hidden">
     
               {/* L'image : occupe tout l'espace sans Ãªtre dÃ©formÃ©e */}
               <img
                 src="/images/home-1920.webp"`n                 srcSet="/images/home-480.webp 480w, /images/home-768.webp 768w, /images/home-960.webp 960w, /images/home-1280.webp 1280w, /images/home-1600.webp 1600w, /images/home-1920.webp 1920w"`n                 sizes="100vw"`n                 width={1920}`n                 height={930}`n                 fetchPriority="high"
                 alt="Produits"
                 className="absolute inset-0 w-full h-full object-cover object-center"
               />
     
               {/* Overlay : dÃ©gradÃ© subtil pour la lisibilitÃ©, sans masquer le bas de l'image */}
               <div className="absolute inset-0 bg-black/30"></div>
     
               {/* Contenu textuel centrÃ© verticalement sur l'image */}
               <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6">
                 <div className="animate-in fade-in slide-in-from-top-6 duration-1000 max-w-sm sm:max-w-4xl">
     
                   {/* Badge : plus petit sur mobile */}
                   <div className="flex justify-center mb-2 md:mb-6">
                     <span className="px-2 py-0.5 rounded bg-[#357A32]/90 text-[#F5F2EA] text-[8px] md:text-xs font-bold tracking-[0.15em] uppercase">
                       Produit du Terroir
                     </span>
                   </div>
     
                   {/* Titre : rÃ©duction Ã  text-xl sur mobile pour libÃ©rer l'espace visuel */}
                   <h1 className="text-2xl sm:text-4xl md:text-6xl lg:text-7xl font-seasons text-white leading-tight mb-2 md:mb-6 drop-shadow-lg">
                     Lâ€™excellence de la <br />
                     <span className="text-[#F5F2EA] font-seasons">tradition tunisienne</span>
                   </h1>
     
                   {/* Description : plus courte et texte plus fin sur mobile */}
                   <p className="max-w-xs font-seasons sm:max-w-xl mx-auto text-sm sm:text-base md:text-lg text-white/90 mb-4 md:mb-8 leading-snug md:leading-relaxed font-medium drop-shadow-md">
                     Une alimentation durable, saine et responsable.
                   </p>
     
                   {/* Bouton : plus compact (px-4 py-1.5) sur mobile */}
                   <div className="flex justify-center">
                     <Link
                       to="/products"
                       className="bg-[#4B2E05] font-seasons hover:bg-[#5E2F00] text-white px-5 py-2 md:px-10 md:py-3 rounded-lg md:rounded-xl font-bold text-[11px] md:text-lg shadow-xl transition-all active:scale-95"
                     >
                       DÃ©couvrir nos produits
                     </Link>
                   </div>
                 </div>
               </div>
             </div>
           </section>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          2. NOS PRODUITS (Saison)
      â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <section className="py-8 sm:py-12 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">

          <h2
            className="
              font-seasons text-[#4B2E05]
              text-2xl sm:text-3xl md:text-5xl
              mb-4 sm:mb-6
            "
          >
            Nos produits
          </h2>

          <FeaturedProductsCarousel
            products={featuredProducts}
            isLoading={isLoading}
            error={error}
          />

          <div className="mt-6 sm:mt-8 md:mt-12">
            <Link
              to="/products"
              className="
                inline-flex font-seasons items-center
                text-black hover:text-[#357A32] transition-colors
                text-sm sm:text-base md:text-2xl
              "
            >
              Voir tous les produits
              <ArrowRight className="ml-1.5 h-4 w-4 md:h-5 md:w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          3. PRODUITS Ã‰QUITABLES
      â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
      <section className="py-8 sm:py-12 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">

          <h2
            className="
              font-seasons text-[#4B2E05]
              text-2xl sm:text-3xl md:text-5xl
              mb-4 sm:mb-6
            "
          >
            Produits Ã©quitables
          </h2>

          <FeaturedProductsCarousel
            products={featuredProducts}
            isLoading={isLoading}
            error={error}
            autoScrollInterval={4000}
          />

          <div className="mt-6 sm:mt-8 md:mt-12">
            <Link
              to="/products"
              className="
                inline-flex font-seasons items-center
                text-black hover:text-[#357A32] transition-colors
                text-sm sm:text-base md:text-2xl
              "
            >
              Voir tous les produits
              <ArrowRight className="ml-1.5 h-4 w-4 md:h-5 md:w-5" />
            </Link>
          </div>
        </div>
      </section>*/}

     <section className="py-14 md:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Title */}
        <div className="text-center mb-12 md:mb-16">
          <h2 className="font-seasons text-3xl md:text-4xl lg:text-5xl text-[#4B2E05]">
            Nos CatÃ©gories de Produits
          </h2>
          
        </div>

        {/* Categories */}
        <div className="
          flex gap-5 overflow-x-auto scrollbar-transparent snap-x snap-mandatory pb-4
          md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-8 md:overflow-visible
        ">

          {categories.filter(c => c.id !== 'all').map((cat) => (
            <div
              key={cat.id}
              className="
                relative group
                min-w-[260px] sm:min-w-[280px] md:min-w-0
                h-[320px] md:h-[380px]
                rounded-3xl overflow-hidden
                shadow-sm hover:shadow-xl
                transition-all duration-500
                snap-center
              "
            >

              {/* Image */}
              <img
                src={cat.image}
                alt={cat.label}
                className="
                  absolute inset-0 w-full h-full object-cover
                  transition-transform duration-700
                  group-hover:scale-110
                "
              />

              {/* Gradient overlay */}
              <div className="
                absolute inset-0
                bg-gradient-to-t from-black/70 via-black/30 to-transparent
                transition-opacity duration-500
              " />

              {/* Content */}
              <div className="absolute inset-0 flex items-end justify-center p-6 text-center">
                <h3 className="text-white font-seasons text-xl md:text-2xl tracking-wide">
                  {cat.label}
                </h3>
              </div>

            </div>
          ))}

        </div>

        {/* CTA */}
        <div className="mt-12 md:mt-16 text-center">
          <Link
            to="/products"
            className="
              inline-flex items-center
              font-seasons text-lg md:text-xl
              text-[#4B2E05]
              hover:text-[#357A32]
              transition-colors
            "
          >
            Voir tous les produits
            <ArrowRight className="ml-2 h-5 w-5" />
          </Link>
        </div>

      </div>
    </section>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          4. NOTRE HISTOIRE
      â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}

      <section className="py-10 sm:py-16 md:py-24 bg-white border-t border-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">

            {/* Colonne gauche : titre */}
            <div className="lg:w-1/3">
              <h2
                className="
                  text-[#4B2E05] font-seasons
                  text-2xl sm:text-3xl md:text-5xl
                  mb-3 sm:mb-6
                "
              >
                Notre histoire
              </h2>
              <div className="h-1 w-12 sm:w-16 md:w-20 bg-[#357A32]" />
              <p
                className="
                  mt-4 sm:mt-6 md:mt-8
                  text-[#357A32] font-bold uppercase
                  tracking-[0.1em] sm:tracking-[0.15em] md:tracking-[0.2em]
                  text-[9px] sm:text-[10px] md:text-xs
                "
              >
                HÃ©ritage Tunisien depuis 1986
              </p>
            </div>

            {/* Colonne droite : texte */}
            <div className="lg:w-2/3 space-y-4 sm:space-y-6 md:space-y-8">

              <p className="font-seasons text-sm sm:text-base md:text-xl lg:text-2xl leading-relaxed">
                <span className="text-[#4B2E05] font-semibold">
                  ROOT history
                </span>{' '}
                est un concept lancÃ© en{' '}
                <span className="text-[#357A32]">1986</span>, visant Ã 
                valoriser les produits de terroir tunisiens et Ã 
                prÃ©server les traditions locales. La marque met en
                lumiÃ¨re le savoir-faire des producteurs artisans et des
                petits agriculteurs, en leur offrant visibilitÃ© et
                soutien pour dÃ©velopper une production de qualitÃ©.
              </p>

              <p className="font-seasons text-sm sm:text-base md:text-xl lg:text-2xl leading-relaxed">
                ROOT history s'engage Ã  promouvoir une agriculture
                durable et responsable, tout en favorisant une
                alimentation saine et authentique. Ã€ travers ses
                initiatives, la marque contribue Ã  la richesse
                gastronomique de la Tunisie et de la rÃ©gion
                mÃ©diterranÃ©enne.
              </p>

              {/* Citation */}
              <div className="pt-4 sm:pt-6 md:pt-8 border-t border-gray-100">
                <div className="flex gap-3 sm:gap-4">
                  <div className="w-1 bg-[#357A32]/30 rounded hidden sm:block" />
                  <p
                    className="
                      text-[#4B2E05] font-seasons italic
                      text-sm sm:text-base md:text-xl lg:text-2xl
                      leading-snug sm:leading-relaxed
                    "
                  >
                    "ROOT history incarne la tradition, le terroir et
                    l'engagement pour une alimentation saine et
                    responsable."
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          5. NOS VALEURS
      â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <section className="py-10 sm:py-16 md:py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="text-center mb-8 sm:mb-12 md:mb-20">
            <h2
              className="
                font-seasons text-[#4B2E05]
                text-2xl sm:text-3xl md:text-5xl
                mb-3 sm:mb-4
              "
            >
              Nos valeurs
            </h2>
            <div className="h-px w-20 sm:w-32 bg-[#357A32]/30 mx-auto" />
          </div>

          <div
            className="
              grid gap-4 sm:gap-6 md:gap-8
              grid-cols-2
              lg:grid-cols-4
            "
          >
            {/* QualitÃ© */}
            <div
              className="
                text-center p-4 sm:p-6
                bg-white rounded-xl
                shadow-md hover:shadow-xl
                transition-all duration-300
              "
            >
              <Award
                className="
                  h-8 w-8 sm:h-10 sm:w-10
                  text-yellow-600 mx-auto mb-3 sm:mb-4
                "
              />
              <h3
                className="
                  font-seasons text-gray-900
                  text-base sm:text-xl md:text-2xl lg:text-3xl
                  mb-1 sm:mb-2
                "
              >
                QualitÃ©
              </h3>
              <p
                className="
                  font-seasons
                  text-xs sm:text-sm md:text-base lg:text-xl
                  text-gray-600
                "
              >
                Soutenir les petits agriculteurs pour offrir des
                produits sains et de haute qualitÃ©.
              </p>
            </div>

            {/* DurabilitÃ© */}
            <div
              className="
                text-center p-4 sm:p-6
                bg-white rounded-xl
                shadow-md hover:shadow-xl
                transition-all duration-300
              "
            >
              <Leaf
                className="
                  h-8 w-8 sm:h-10 sm:w-10
                  text-green-700 mx-auto mb-3 sm:mb-4
                "
              />
              <h3
                className="
                  font-seasons text-gray-900
                  text-base sm:text-xl md:text-2xl lg:text-3xl
                  mb-1 sm:mb-2
                "
              >
                DurabilitÃ©
              </h3>
              <p
                className="
                  font-seasons
                  text-xs sm:text-sm md:text-base lg:text-xl
                  text-gray-600
                "
              >
                Une agriculture respectueuse pour un impact positif sur
                les gÃ©nÃ©rations futures.
              </p>
            </div>

            {/* SolidaritÃ© */}
            <div
              className="
                text-center p-4 sm:p-6
                bg-white rounded-xl
                shadow-md hover:shadow-xl
                transition-all duration-300
              "
            >
              <Users
                className="
                  h-8 w-8 sm:h-10 sm:w-10
                  text-blue-600 mx-auto mb-3 sm:mb-4
                "
              />
              <h3
                className="
                  font-seasons text-gray-900
                  text-base sm:text-xl md:text-2xl lg:text-3xl
                  mb-1 sm:mb-2
                "
              >
                SolidaritÃ©
              </h3>
              <p
                className="
                  font-seasons
                  text-xs sm:text-sm md:text-base lg:text-xl
                  text-gray-600
                "
              >
                Valoriser le travail local et contribuer au
                dÃ©veloppement du terroir tunisien.
              </p>
            </div>

            {/* Transparence */}
            <div
              className="
                text-center p-4 sm:p-6
                bg-white rounded-xl
                shadow-md hover:shadow-xl
                transition-all duration-300
              "
            >
              <Eye
                className="
                  h-8 w-8 sm:h-10 sm:w-10
                  text-purple-600 mx-auto mb-3 sm:mb-4
                "
              />
              <h3
                className="
                  font-seasons text-gray-900
                  text-base sm:text-xl md:text-2xl lg:text-3xl
                  mb-1 sm:mb-2
                "
              >
                Transparence
              </h3>
              <p
                className="
                  font-seasons
                  text-xs sm:text-sm md:text-base lg:text-xl
                  text-gray-600
                "
              >
                Un processus clair et responsable de la terre jusqu'Ã 
                votre table.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          6. TÃ‰MOIGNAGES
      â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <section className="py-8 sm:py-16 md:py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <h2
            className="
              text-center font-seasons text-[#4B2E05]
              text-2xl sm:text-3xl md:text-5xl
              mb-6 sm:mb-10 md:mb-14
            "
          >
            Ce que disent nos clients
          </h2>

          <div
            className="
              grid gap-4 sm:gap-6 md:gap-8
              grid-cols-1 md:grid-cols-3
            "
          >
            {/* TÃ©moignage 1 */}
            <div className="bg-white p-5 sm:p-6 md:p-8 rounded-xl shadow-lg">
              <div className="flex items-center mb-3 sm:mb-4">
                <div className="flex text-yellow-500">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="h-4 w-4 sm:h-5 sm:w-5 fill-current"
                    />
                  ))}
                </div>
                <p className="text-[10px] sm:text-sm text-gray-500 ml-2 sm:ml-3 font-seasons">
                  Il y a 2 jours
                </p>
              </div>
              <div className="mb-2 sm:mb-4">
                <div className="font-seasons text-gray-900 text-sm sm:text-base">
                  Fatima Z.
                </div>
              </div>
              <p className="font-seasons text-xs sm:text-sm md:text-base lg:text-xl text-gray-700">
                "La meilleure mloukhia que j'ai goÃ»tÃ©e depuis longtemps !
                Le goÃ»t est authentique et la qualitÃ© irrÃ©prochable."
              </p>
            </div>

            {/* TÃ©moignage 2 */}
            <div className="bg-white p-5 sm:p-6 md:p-8 rounded-xl shadow-lg">
              <div className="flex items-center mb-3 sm:mb-4">
                <div className="flex text-yellow-500">
                  {[...Array(4)].map((_, i) => (
                    <Star
                      key={i}
                      className="h-4 w-4 sm:h-5 sm:w-5 fill-current"
                    />
                  ))}
                  <Star className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <p className="text-[10px] sm:text-sm text-gray-500 ml-2 sm:ml-3 font-seasons">
                  Il y a 5 jours
                </p>
              </div>
              <div className="mb-2 sm:mb-4">
                <div className="font-seasons text-gray-900 text-sm sm:text-base">
                  Youssef B.
                </div>
              </div>
              <p className="font-seasons text-xs sm:text-sm md:text-base lg:text-xl text-gray-700">
                "Livraison rapide et emballage soignÃ©. J'ai commandÃ© le
                coffret dÃ©couverte, excellent rapport qualitÃ©-prix."
              </p>
            </div>

            {/* TÃ©moignage 3 */}
            <div className="bg-white p-5 sm:p-6 md:p-8 rounded-xl shadow-lg">
              <div className="flex items-center mb-3 sm:mb-4">
                <div className="flex text-yellow-500">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="h-4 w-4 sm:h-5 sm:w-5 fill-current"
                    />
                  ))}
                </div>
                <p className="text-[10px] sm:text-sm text-gray-500 ml-2 sm:ml-3 font-seasons">
                  Il y a 1 semaine
                </p>
              </div>
              <div className="mb-2 sm:mb-4">
                <div className="font-seasons text-gray-900 text-sm sm:text-base">
                  Leila H.
                </div>
              </div>
              <p className="font-seasons text-xs sm:text-sm md:text-base lg:text-xl text-gray-700">
                "Mes enfants adorent ! Enfin une mloukhia de qualitÃ©
                premium accessible."
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;

