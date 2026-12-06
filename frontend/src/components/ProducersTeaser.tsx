import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Sprout } from 'lucide-react';
import { getFirstPublishedProducer } from '../config/producers';

/**
 * Encart « Nos producteurs » de la page d'accueil (remplace l'ancien
 * bandeau de mots génériques). Présente le premier partenaire publié ;
 * tant qu'aucun portrait n'est validé, affiche un message de préparation
 * avec lien vers la boutique et invitation au partenariat.
 */
const ProducersTeaser: React.FC = () => {
  const producer = getFirstPublishedProducer();

  return (
    <section className="bg-[#F5F2EA] border-y border-[#4B2E05]/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="flex flex-col md:flex-row items-center gap-8 md:gap-12">
          {producer?.photo && (
            <img
              src={producer.photo}
              alt={producer.photoAlt || `Portrait de ${producer.name}`}
              className="w-full md:w-72 h-56 md:h-64 object-cover rounded-2xl shadow-lg"
              loading="lazy"
            />
          )}
          <div className="flex-1 text-center md:text-left">
            <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
              Nos producteurs
            </p>
            {producer ? (
              <>
                <h2 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">
                  {producer.name}
                </h2>
                <p className="flex items-center justify-center md:justify-start gap-2 text-[#4B2E05]/80 font-seasons mb-2">
                  <MapPin className="h-4 w-4 text-[#357A32]" /> {producer.locality}
                  <span aria-hidden="true">·</span> {producer.specialty}
                </p>
                <p className="font-seasons text-[#4B2E05]/70 max-w-xl mb-6">
                  {producer.history}
                </p>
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
                  Nous préparons une rubrique dédiée aux producteurs et fermes
                  partenaires de ROOT history : leur histoire, leur savoir-faire,
                  leur région — et leurs produits dans la boutique. Le premier
                  portrait arrive bientôt.
                </p>
                <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
                  >
                    <Sprout className="h-4 w-4" /> Découvrir la boutique
                  </Link>
                  <Link
                    to="/contact?subject=partenariat"
                    className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
                  >
                    Proposer un partenariat <ArrowRight className="h-4 w-4" />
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
