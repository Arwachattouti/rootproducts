import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Sprout } from 'lucide-react';
import { useGetProducersQuery } from '../state/apiService';

/**
 * Encart « Nos producteurs » de la page d'accueil.
 *
 * La source est la base de données (API /api/producers) : seuls les
 * producteurs publiés par l'administration apparaissent. Tant qu'aucun
 * portrait n'est publié, l'encart affiche un message de préparation et
 * n'affiche aucun nom inventé.
 */
const ProducersTeaser: React.FC = () => {
  const { data: producers = [] } = useGetProducersQuery();
  const producer = producers[0];

  return (
    <section className="bg-[#F5F2EA] border-y border-[#4B2E05]/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="flex flex-col md:flex-row items-center gap-8 md:gap-12">
          {producer?.photoUrl && (
            <img
              src={producer.photoUrl}
              width={576}
              height={512}
              alt={producer.photoAlt || `Photo de ${producer.name}`}
              className="w-full md:w-72 h-56 md:h-64 object-cover rounded-2xl shadow-lg"
              loading="lazy"
              decoding="async"
            />
          )}
          <div className="flex-1 text-center md:text-left">
            <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
              Nos producteurs
            </p>
            {producer ? (
              <>
                <h2 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">{producer.name}</h2>
                <p className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-[#4B2E05]/80 font-seasons mb-2">
                  <MapPin className="h-4 w-4 text-[#357A32]" /> {producer.locality}
                  <span aria-hidden="true">·</span> {producer.specialty}
                </p>
                <p className="font-seasons text-[#4B2E05]/70 max-w-xl mb-6 line-clamp-4">{producer.history}</p>
                <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                  <Link
                    to={`/producteurs/${producer.slug}`}
                    className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
                  >
                    Découvrir son portrait <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/producteurs"
                    className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
                  >
                    Tous nos producteurs
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">
                  Derrière chaque produit, une personne
                </h2>
                <p className="font-seasons text-[#4B2E05]/70 max-w-xl mb-6">
                  Nous rencontrons les producteurs et fermes partenaires de ROOT history : leur histoire, leur
                  savoir-faire, leur région — et leurs produits dans la boutique. Les premiers portraits arrivent
                  bientôt.
                </p>
                <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
                  >
                    <Sprout className="h-4 w-4" /> Découvrir la boutique
                  </Link>
                  <Link
                    to="/producteurs"
                    className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
                  >
                    La rubrique producteurs <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProducersTeaser;
