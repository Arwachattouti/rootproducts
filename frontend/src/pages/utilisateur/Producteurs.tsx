import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Loader2, MapPin, Search, Sprout, X } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { useGetProducersQuery } from '../../state/apiService';

/**
 * Annuaire public des producteurs partenaires.
 *
 * La source est la base de données (API /api/producers) : seuls les
 * producteurs publiés par l'administration sont renvoyés. L'atelier
 * « Carnets de terroir » reste séparé : c'est une démonstration locale,
 * jamais une source de partenaires réels.
 */
const Producteurs: React.FC = () => {
  const { data: producers = [], isLoading, isError, refetch } = useGetProducersQuery();
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('Tous');

  const specialties = useMemo(
    () => ['Tous', ...Array.from(new Set(producers.map((p) => p.specialty).filter(Boolean))).sort()],
    [producers],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return producers.filter((producer) => {
      const matchSpecialty = specialty === 'Tous' || producer.specialty === specialty;
      if (!matchSpecialty) return false;
      if (!term) return true;
      return [producer.name, producer.locality, producer.specialty, producer.history]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [producers, search, specialty]);

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Nos producteurs | ROOT history</title>
        <meta
          name="description"
          content="Découvrez les producteurs et fermes partenaires de ROOT history : leur histoire, leur savoir-faire, leur région — et leurs produits du terroir tunisien."
        />
      </Helmet>

      <section className="py-12 sm:py-16 bg-white border-b border-[#4B2E05]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">Rencontres</p>
          <h1 className="font-seasons text-4xl sm:text-5xl text-[#4B2E05] mb-4">Nos producteurs</h1>
          <p className="font-seasons text-[#4B2E05]/70 max-w-2xl mx-auto">
            Derrière chaque produit du terroir, il y a une personne, un lieu, un savoir-faire. Cette rubrique
            présente les fermes et producteurs partenaires de ROOT history — et leurs produits dans la boutique.
          </p>
          <Link to="/partenaires" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#a9bda3] px-5 py-2.5 text-sm font-semibold text-[#315f32] hover:border-[#357A32]">
            Devenir producteur partenaire <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20" role="status">
            <Loader2 className="h-10 w-10 animate-spin text-[#357A32] mb-4" />
            <p className="font-seasons text-[#4B2E05]/70">Chargement des producteurs…</p>
          </div>
        ) : isError ? (
          <div className="max-w-xl mx-auto text-center bg-[#FDFCF9] border border-red-200 rounded-3xl p-10">
            <h2 className="font-seasons text-2xl text-[#4B2E05] mb-3">Annuaire momentanément indisponible</h2>
            <p className="font-seasons text-[#4B2E05]/70 mb-6">
              La liste des producteurs n'a pas pu être chargée. Réessayez dans un instant.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
            >
              Réessayer
            </button>
          </div>
        ) : producers.length === 0 ? (
          <div className="max-w-2xl mx-auto text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-3xl p-8 sm:p-12 shadow-sm">
            <Sprout className="h-10 w-10 text-[#357A32] mx-auto mb-4" aria-hidden="true" />
            <h2 className="font-seasons text-2xl sm:text-3xl text-[#4B2E05] mb-3">
              Les premiers portraits sont en préparation
            </h2>
            <p className="font-seasons text-[#4B2E05]/70 mb-8">
              Nous rencontrons nos partenaires, nous visitons leurs fermes et nous préparons leurs portraits.
              En attendant, découvrez leurs produits dans la boutique — ou proposez-nous un partenariat.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-full transition-colors"
              >
                Découvrir la boutique <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/partenaires"
                className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
              >
                Proposer un partenariat
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col lg:flex-row lg:items-center gap-4 mb-8">
              <label className="relative flex-1">
                <span className="sr-only">Rechercher un producteur</span>
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#4B2E05]/50" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Nom, localité, savoir-faire…"
                  className="w-full font-seasons pl-11 pr-10 py-3 rounded-xl border border-[#4B2E05]/20 bg-[#FDFCF9] text-[#4B2E05] placeholder:text-[#4B2E05]/40 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B2E05]/50 hover:text-[#4B2E05]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par savoir-faire">
                {specialties.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSpecialty(value)}
                    aria-pressed={specialty === value}
                    className={`font-seasons text-sm px-4 py-2 rounded-full border transition-colors ${
                      specialty === value
                        ? 'bg-[#357A32] text-white border-[#357A32]'
                        : 'bg-white text-[#4B2E05] border-[#4B2E05]/20 hover:border-[#357A32]'
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <p className="font-seasons text-sm text-[#4B2E05]/60 mb-6" role="status">
              {filtered.length} producteur{filtered.length > 1 ? 's' : ''} sur {producers.length}
            </p>

            {filtered.length === 0 ? (
              <div className="text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-3xl p-10 max-w-xl mx-auto">
                <h2 className="font-seasons text-2xl text-[#4B2E05] mb-2">Aucun producteur ne correspond</h2>
                <p className="font-seasons text-[#4B2E05]/70 mb-6">
                  Essayez un autre savoir-faire ou effacez votre recherche.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSpecialty('Tous');
                  }}
                  className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-full transition-colors"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((producer) => (
                  <Link
                    key={producer.slug}
                    to={`/producteurs/${producer.slug}`}
                    className="group bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow"
                  >
                    {producer.photoUrl ? (
                      <img
                        src={producer.photoUrl}
                        alt={producer.photoAlt || `Photo de ${producer.name}`}
                        className="w-full h-48 object-cover group-hover:scale-[1.02] transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-48 bg-white flex items-center justify-center" aria-hidden="true">
                        <Sprout className="h-10 w-10 text-[#357A32]/60" />
                      </div>
                    )}
                    <div className="p-6">
                      <h2 className="font-seasons text-2xl text-[#4B2E05] mb-1">{producer.name}</h2>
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
          </>
        )}

        {/* Lien vers l'atelier de démonstration (contenu local, jamais publié) */}
        <div className="max-w-2xl mx-auto text-center mt-14 bg-white border border-dashed border-[#4B2E05]/25 rounded-2xl p-8">
          <BookOpen className="h-8 w-8 text-[#4B2E05] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-seasons text-xl sm:text-2xl text-[#4B2E05] mb-2">
            Carnets de terroir — atelier de démonstration
          </h2>
          <p className="font-seasons text-[#4B2E05]/70 text-sm mb-5">
            Explorez des portraits illustrés d'exemple, modifiables librement dans votre navigateur. Collection de
            démonstration : aucun produit n'y est commandable et rien n'y est publié dans la boutique.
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
