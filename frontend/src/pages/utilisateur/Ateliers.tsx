import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock, Loader2, MapPin, Users } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { useGetWorkshopsQuery } from '../../state/apiService';
import {
  formatWorkshopDay,
  formatDuration,
  formatWorkshopPrice,
  isPast,
  seatsLeft,
  sortWorkshops,
} from '../../features/ateliers/workshopFormat';

/**
 * Rubrique « Ateliers & visites » : ateliers datés avec réservation, distincte
 * de l'atelier éditorial « Carnets de terroir » (/atelier-producteurs), qui
 * reste une démonstration locale. Aucun paiement en ligne : la réservation est
 * une demande, confirmée ensuite par ROOT history.
 */
const Ateliers: React.FC = () => {
  const { data: workshops = [], isLoading, isError, refetch } = useGetWorkshopsQuery();
  const [showPast, setShowPast] = useState(false);

  const sorted = useMemo(() => sortWorkshops(workshops), [workshops]);
  const upcoming = sorted.filter((workshop) => !isPast(workshop.startsAt));
  const past = sorted.filter((workshop) => isPast(workshop.startsAt));
  const visible = showPast ? sorted : upcoming;

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Ateliers & visites | ROOT history</title>
        <meta
          name="description"
          content="Ateliers datés chez les producteurs partenaires de ROOT history : tailler l'olivier, récolter, cuisiner. Places limitées, réservation en ligne, confirmation par ROOT history."
        />
      </Helmet>

      <section className="py-12 sm:py-16 bg-[#F5F2EA] border-b border-[#4B2E05]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
            Sur le terrain
          </p>
          <h1 className="font-seasons text-4xl sm:text-5xl text-[#4B2E05] mb-4">Ateliers & visites</h1>
          <p className="font-seasons text-[#4B2E05]/70 max-w-2xl mx-auto">
            Des rendez-vous datés, en petit nombre, chez nos producteurs partenaires. Vous réservez votre place en
            ligne ; nous confirmons par e-mail. Aucun paiement n'est demandé sur le site.
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20" role="status">
            <Loader2 className="h-10 w-10 animate-spin text-[#357A32] mb-4" />
            <p className="font-seasons text-[#4B2E05]/70">Chargement du calendrier…</p>
          </div>
        ) : isError ? (
          <div className="max-w-xl mx-auto text-center bg-[#FDFCF9] border border-red-200 rounded-2xl p-10">
            <h2 className="font-seasons text-2xl text-[#4B2E05] mb-3">Calendrier momentanément indisponible</h2>
            <p className="font-seasons text-[#4B2E05]/70 mb-6">
              Le calendrier des ateliers n'a pas pu être chargé. Réessayez dans un instant.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
            >
              Réessayer
            </button>
          </div>
        ) : workshops.length === 0 ? (
          <div className="max-w-2xl mx-auto text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl p-8 sm:p-12">
            <CalendarDays className="h-10 w-10 text-[#357A32] mx-auto mb-4" aria-hidden="true" />
            <h2 className="font-seasons text-2xl sm:text-3xl text-[#4B2E05] mb-3">Le calendrier se prépare</h2>
            <p className="font-seasons text-[#4B2E05]/70 mb-6">
              Aucun atelier n'est ouvert à la réservation pour l'instant. Nous préparons les prochaines dates avec nos
              producteurs — revenez bientôt, ou écrivez-nous pour être prévenu.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link
                to="/producteurs"
                className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
              >
                Rencontrer nos producteurs <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact?subject=atelier"
                className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-xl transition-colors"
              >
                Être prévenu des prochaines dates
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <p className="font-seasons text-[#4B2E05]/70" role="status">
                {upcoming.length} atelier{upcoming.length > 1 ? 's' : ''} à venir
                {past.length > 0 ? ` · ${past.length} déjà passé${past.length > 1 ? 's' : ''}` : ''}
              </p>
              {past.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPast((value) => !value)}
                  aria-pressed={showPast}
                  className="font-seasons text-sm px-4 py-2 rounded-xl border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                >
                  {showPast ? 'Masquer les ateliers passés' : 'Afficher les ateliers passés'}
                </button>
              )}
            </div>

            {visible.length === 0 ? (
              <div className="max-w-xl mx-auto text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl p-10">
                <h2 className="font-seasons text-2xl text-[#4B2E05] mb-2">Aucune date à venir</h2>
                <p className="font-seasons text-[#4B2E05]/70 mb-6">
                  Les prochains ateliers seront annoncés ici. Vous pouvez déjà découvrir les ateliers déjà passés ou
                  écrire à ROOT history pour être prévenu.
                </p>
                <button
                  type="button"
                  onClick={() => setShowPast(true)}
                  className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-xl transition-colors"
                >
                  Voir les ateliers passés
                </button>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((workshop) => {
                  const left = seatsLeft(workshop);
                  const pastWorkshop = isPast(workshop.startsAt);
                  return (
                    <Link
                      key={workshop.slug}
                      to={`/ateliers/${workshop.slug}`}
                      className="group relative flex flex-col bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow"
                    >
                      {/* P1-10 : l'état de l'atelier se voit sur la carte, sans
                          avoir à lire la ligne « places restantes ». */}
                      {pastWorkshop ? (
                        <span className="absolute top-3 left-3 z-10 bg-[#4B2E05] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                          Passé
                        </span>
                      ) : left === 0 ? (
                        <span className="absolute top-3 left-3 z-10 bg-rose-700 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                          Complet
                        </span>
                      ) : left > 0 && left <= 3 ? (
                        <span className="absolute top-3 left-3 z-10 bg-[#357A32] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                          Dernières places
                        </span>
                      ) : null}
                      {workshop.photoUrl ? (
                        <img
                          src={workshop.photoUrl}
                          width={768}
                          height={352}
                          alt={workshop.photoAlt || workshop.title}
                          className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform duration-500"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="w-full h-44 bg-[#F5F2EA] flex items-center justify-center" aria-hidden="true">
                          <CalendarDays className="h-10 w-10 text-[#357A32]/60" />
                        </div>
                      )}
                      <div className="flex flex-col flex-1 p-6">
                        <p className="font-seasons text-sm text-[#357A32] mb-2 inline-flex items-center gap-2">
                          <CalendarDays className="h-4 w-4" /> {formatWorkshopDay(workshop.startsAt) || 'Date à confirmer'}
                        </p>
                        <h2 className="font-seasons text-2xl text-[#4B2E05] mb-2">{workshop.title}</h2>
                        {workshop.summary && (
                          <p className="font-seasons text-[#4B2E05]/70 text-sm mb-4 line-clamp-3">{workshop.summary}</p>
                        )}
                        <ul className="font-seasons text-sm text-[#4B2E05]/70 space-y-1 mb-4">
                          <li className="inline-flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-[#357A32]" /> {workshop.location}
                          </li>
                          {formatDuration(workshop.durationMinutes) && (
                            <li className="inline-flex items-center gap-2">
                              <Clock className="h-4 w-4 text-[#357A32]" /> {formatDuration(workshop.durationMinutes)}
                            </li>
                          )}
                          <li className="inline-flex items-center gap-2">
                            <Users className="h-4 w-4 text-[#357A32]" />
                            {pastWorkshop
                              ? 'Atelier passé'
                              : left === 0
                                ? 'Complet'
                                : `${left} place${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''}`}
                          </li>
                        </ul>
                        <div className="mt-auto flex items-center justify-between">
                          <span className="font-seasons text-lg text-[#4B2E05]">
                            {formatWorkshopPrice(workshop.price)}
                          </span>
                          <span className="inline-flex items-center gap-2 font-seasons text-[#357A32] group-hover:text-[#4B2E05] transition-colors">
                            Découvrir <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}

      </section>
    </div>
  );
};

export default Ateliers;
