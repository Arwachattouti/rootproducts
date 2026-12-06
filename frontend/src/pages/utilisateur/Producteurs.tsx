import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, MapPin, Sprout } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { publishedProducers } from '../../config/producers';

/**
 * Annuaire public des partenaires publiés (registre éditorial
 * frontend/src/config/producers.ts). Tant qu'aucun portrait n'est validé,
 * un message de préparation est affiché, avec lien vers l'atelier de
 * démonstration « Carnets de terroir ».
 */
const Producteurs: React.FC = () => {
  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Nos producteurs | ROOT history</title>
        <meta
          name="description"
          content="Découvrez les producteurs et fermes partenaires de ROOT history : leur histoire, leur savoir-faire, leur région — et leurs produits du terroir tunisien."
        />
      </Helmet>

      <section className="py-12 sm:py-16 bg-[#F5F2EA] border-b border-[#4B2E05]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
            Rencontres
          </p>
          <h1 className="font-seasons text-4xl sm:text-5xl text-[#4B2E05] mb-4">
            Nos producteurs
          </h1>
          <p className="font-seasons text-[#4B2E05]/70 max-w-2xl mx-auto">
            Derrière chaque produit du terroir, il y a une personne, un lieu,
            un savoir-faire. Cette rubrique présente les fermes et producteurs
            partenaires de ROOT history — et leurs produits dans la boutique.
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {publishedProducers.length === 0 ? (
          <div className="max-w-2xl mx-auto text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-3xl p-8 sm:p-12 shadow-sm">
            <Sprout className="h-10 w-10 text-[#357A32] mx-auto mb-4" aria-hidden="true" />
            <h2 className="font-seasons text-2xl sm:text-3xl text-[#4B2E05] mb-3">
              Les premiers portraits sont en préparation
            </h2>
            <p className="font-seasons text-[#4B2E05]/70 mb-8">
              Nous rencontrons nos partenaires, nous visitons leurs fermes et
              nous préparons leurs portraits. En attendant, découvrez leurs
              produits dans la boutique — ou proposez-nous un partenariat.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
              >
                Découvrir la boutique <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact?subject=partenariat"
                className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
              >
                Proposer un partenariat
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {publishedProducers.map((producer) => (
              <Link
                key={producer.slug}
                to={`/producteurs/${producer.slug}`}
                className="group bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-3xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow"
              >
                {producer.photo && (
                  <img
                    src={producer.photo}
                    alt={producer.photoAlt || `Portrait de ${producer.name}`}
                    className="w-full h-48 object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    loading="lazy"
                  />
                )}
                <div className="p-6">
                  <h2 className="font-seasons text-2xl text-[#4B2E05] mb-1">
                    {producer.name}
                  </h2>
                  <p className="flex items-center gap-2 font-seasons text-sm text-[#357A32] mb-2">
                    <MapPin className="h-4 w-4" /> {producer.locality}
                  </p>
                  <p className="font-seasons text-[#4B2E05]/70 text-sm mb-4">
                    {producer.specialty}
                    {producer.season ? ` · ${producer.season}` : ''}
                  </p>
                  <span className="inline-flex items-center gap-2 font-seasons text-[#357A32] group-hover:text-[#4B2E05] transition-colors">
                    Lire le portrait <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Lien vers l'atelier de démonstration */}
        <div className="max-w-2xl mx-auto text-center mt-14 bg-[#F5F2EA] border border-dashed border-[#4B2E05]/25 rounded-3xl p-8">
          <BookOpen className="h-8 w-8 text-[#4B2E05] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-seasons text-xl sm:text-2xl text-[#4B2E05] mb-2">
            Carnets de terroir — atelier de démonstration
          </h2>
          <p className="font-seasons text-[#4B2E05]/70 text-sm mb-5">
            Explorez des portraits illustrés d'exemple, modifiables librement
            dans votre navigateur. Collection de démonstration : aucun produit
            n'y est commandable et rien n'y est publié dans la boutique.
          </p>
          <Link
            to="/atelier-producteurs"
            className="inline-flex items-center gap-2 bg-[#4B2E05] hover:bg-[#357A32] text-white font-seasons px-5 py-3 rounded-full transition-colors"
          >
            Ouvrir l'atelier <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Producteurs;
