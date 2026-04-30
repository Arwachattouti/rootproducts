import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useScrollReveal } from '../hooks/useScrollReveal';

const HeritageStory: React.FC = () => {
  const storyLeft = useScrollReveal(0.15);
  const storyRight = useScrollReveal(0.1);

  return (
    <section className="py-20 sm:py-32 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-24">
          
          {/* Colonne gauche — Titre et Badge */}
          <div
            ref={storyLeft.ref}
            className={`lg:w-1/3 transition-all duration-1000 ease-out ${
              storyLeft.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-12'
            }`}
          >
            <div className="inline-block px-4 py-1.5 rounded-full bg-[#357A32]/10 text-[#357A32] text-xs font-bold tracking-widest uppercase mb-8">
              Héritage Tunisien
            </div>
            <h2 className="text-[#4B2E05] font-seasons text-4xl md:text-6xl mb-8 leading-tight">
              Notre <br /> Histoire
            </h2>
            <div className={`h-1.5 bg-[#357A32] rounded transition-all duration-1000 delay-500 ${
              storyLeft.isVisible ? 'w-24' : 'w-0'
            }`} />
            <p className="mt-8 text-[#4B2E05]/60 font-seasons italic text-lg">
              Depuis 1986, nous cultivons plus que de la terre : nous cultivons une tradition.
            </p>
          </div>

          {/* Colonne droite — Texte et CTA */}
          <div
            ref={storyRight.ref}
            className={`lg:w-2/3 space-y-8 transition-all duration-1000 delay-200 ${
              storyRight.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-12'
            }`}
          >
            <div className="space-y-6 text-[#4B2E05] font-seasons text-lg md:text-2xl leading-relaxed">
              <p>
                <span className="font-bold text-[#357A32]">ROOT history</span> est un concept lancé en 
                <span className="text-[#357A32] font-bold ml-1">1986</span>, visant à valoriser les produits de terroir tunisiens et à préserver les traditions locales. 
              </p>
              <p className="font-light">
                La marque met en lumière le savoir-faire des producteurs artisans et des petits agriculteurs, en leur offrant une visibilité méritée pour développer une production de qualité supérieure.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-6 items-start pt-8">
              <Link
                to="/about"
                className="group relative inline-flex items-center gap-4 bg-[#4B2E05] text-[#F5F2EA] px-8 py-4 rounded-full font-seasons overflow-hidden transition-all hover:pr-12"
              >
                <span className="relative z-10">Découvrir l'Héritage</span>
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-2" />
                <div className="absolute inset-0 bg-[#357A32] translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
              </Link>
              
              <div className="flex -space-x-3 overflow-hidden p-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="inline-block h-10 w-10 rounded-full ring-2 ring-white bg-gray-100">
                    <img className="h-full w-full object-cover rounded-full" src={`https://i.pravatar.cc/100?img=${i+10}`} alt="Customer" />
                  </div>
                ))}
                <div className="flex items-center justify-center h-10 px-4 text-xs font-bold text-[#4B2E05] bg-[#F5F2EA] rounded-full ring-2 ring-white">
                  +2k Clients
                </div>
              </div>
            </div>
            
            <blockquote className="border-l-4 border-[#357A32] pl-6 py-2 italic text-[#4B2E05]/80 font-seasons text-xl">
              "ROOT history incarne l'âme du terroir et l'engagement pour une excellence responsable."
            </blockquote>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeritageStory;
