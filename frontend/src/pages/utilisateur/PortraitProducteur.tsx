import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, Loader2, MapPin, Sprout } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { getProducerBySlug } from '../../config/producers';
import { useGetProductsQuery } from '../../state/apiService';
import ProductCard from '../../components/ProductCard';

/**
 * Portrait individuel d'un partenaire publié — URL stable et partageable
 * (/producteurs/:slug). Les produits affichés sont lus en direct depuis
 * le catalogue réel (prix, images, formats et disponibilité à jour) :
 * seuls les identifiants des articles associés vivent dans le registre.
 */
const PortraitProducteur: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const producer = slug ? getProducerBySlug(slug) : undefined;
  const {
    data: products = [],
    isLoading,
    isError,
    refetch,
  } = useGetProductsQuery(undefined, { skip: !producer });

  if (!producer) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-20 text-center">
        <Sprout className="h-12 w-12 text-[#357A32] mb-4" aria-hidden="true" />
        <h1 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">
          Producteur introuvable
        </h1>
        <p className="font-seasons text-[#4B2E05]/70 max-w-md mb-8">
          Ce portrait n'existe pas (ou plus). Parcourez l'annuaire de nos
          producteurs, ou découvrez la boutique.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link
            to="/producteurs"
            className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous nos producteurs
          </Link>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
          >
            Découvrir la boutique
          </Link>
        </div>
      </div>
    );
  }

  const associatedProducts = products.filter((product) =>
    producer.productIds.includes(product._id ?? ''),
  );

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>{`${producer.name} — Nos producteurs | ROOT history`}</title>
        <meta
          name="description"
          content={`${producer.name}, ${producer.specialty} à ${producer.locality}. Découvrez son histoire et ses produits du terroir tunisien chez ROOT history.`}
        />
      </Helmet>

      <section className="py-12 sm:py-16 bg-[#F5F2EA] border-b border-[#4B2E05]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Link
            to="/producteurs"
            className="inline-flex items-center gap-2 font-seasons text-[#357A32] hover:text-[#4B2E05] mb-8 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous nos producteurs
          </Link>
          <div className="flex flex-col md:flex-row gap-8 md:gap-12 items-start">
            {producer.photo && (
              <img
                src={producer.photo}
                alt={producer.photoAlt || `Portrait de ${producer.name}`}
                className="w-full md:w-80 h-64 md:h-80 object-cover rounded-3xl shadow-lg"
              />
            )}
            <div>
              <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
                Notre partenaire
              </p>
              <h1 className="font-seasons text-4xl sm:text-5xl text-[#4B2E05] mb-4">
                {producer.name}
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-seasons text-[#4B2E05]/80 mb-5">
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#357A32]" /> {producer.locality}
                </span>
                <span aria-hidden="true">·</span>
                <span>{producer.specialty}</span>
                {producer.season && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-[#357A32]" /> {producer.season}
                    </span>
                  </>
                )}
              </p>
              <p className="font-seasons text-[#4B2E05]/75 max-w-2xl leading-relaxed">
                {producer.history}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h2 className="font-seasons text-3xl text-[#4B2E05] mb-2">
          Ses produits dans la boutique
        </h2>
        <p className="font-seasons text-[#4B2E05]/60 text-sm mb-8">
          Prix, formats et disponibilités sont lus en direct depuis la boutique.
          Ouvrez la fiche d'un article pour choisir le format et commander.
        </p>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16" role="status">
            <Loader2 className="h-10 w-10 animate-spin text-[#357A32] mb-4" />
            <p className="font-seasons text-[#4B2E05]/70">Chargement de ses produits…</p>
          </div>
        ) : isError ? (
          <div className="text-center bg-[#FDFCF9] border border-red-200 rounded-3xl p-10 max-w-xl mx-auto">
            <h3 className="font-seasons text-2xl text-[#4B2E05] mb-3">
              Impossible de charger ses produits
            </h3>
            <p className="font-seasons text-[#4B2E05]/70 mb-6">
              La boutique n'a pas répondu. Vérifiez votre connexion puis réessayez.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
            >
              Réessayer
            </button>
          </div>
        ) : associatedProducts.length === 0 ? (
          <div className="text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-3xl p-10 max-w-xl mx-auto">
            <h3 className="font-seasons text-2xl text-[#4B2E05] mb-3">
              Aucun produit associé pour le moment
            </h3>
            <p className="font-seasons text-[#4B2E05]/70 mb-6">
              Les articles de {producer.name} arriveront bientôt dans la boutique.
              En attendant, parcourez le reste de notre sélection du terroir.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
            >
              Découvrir la boutique <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:gap-6 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {associatedProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default PortraitProducteur;
