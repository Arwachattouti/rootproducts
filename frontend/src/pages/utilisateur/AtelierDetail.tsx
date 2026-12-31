import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Send,
  Users,
} from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { getCanonicalUrl, publicContentRobots } from '../../utils/canonical';
import { useBookWorkshopMutation, useGetWorkshopBySlugQuery } from '../../state/apiService';
import {
  formatWorkshopDate,
  formatDuration,
  formatWorkshopPrice,
  isPast,
  seatsLeft,
} from '../../features/ateliers/workshopFormat';

type Feedback = { type: 'success' | 'error'; title: string; detail?: string } | null;

/**
 * Fiche d'un atelier daté + formulaire de réservation.
 *
 * Aucun paiement n'est demandé sur le site : la demande part en statut
 * « pending » et ROOT history confirme manuellement la place. Les places
 * restantes sont recalculées côté serveur ; l'interface ne fait qu'afficher
 * ce que l'API renvoie et message l'erreur si l'atelier vient de se remplir.
 */
const AtelierDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { currentData: workshop, isLoading, isFetching, isError, error, refetch } = useGetWorkshopBySlugQuery(slug || '', {
    skip: !slug,
  });
  // 404 = atelier inexistant ou retiré ; toute autre erreur = service indisponible.
  const missing = Boolean(isError && error && 'status' in error && error.status === 404) || Boolean(workshop && workshop.status !== 'published');
  const [bookWorkshop, { isLoading: isBooking }] = useBookWorkshopMutation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', seats: 1, message: '', consent: false });
  const [feedback, setFeedback] = useState<Feedback>(null);

  const left = workshop ? seatsLeft(workshop) : 0;
  const past = workshop ? isPast(workshop.startsAt) : false;
  const full = left === 0;
  const open = Boolean(workshop) && workshop?.status === 'published' && !past && !full;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!workshop || !slug) return;
    setFeedback(null);
    try {
      const result = await bookWorkshop({
        slug,
        body: {
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          seats: Number(form.seats),
          message: form.message || undefined,
        },
      }).unwrap();
      setFeedback({
        type: 'success',
        title: 'Votre demande de réservation est enregistrée.',
        detail:
          result?.message ||
          'ROOT history vous confirme votre place par e-mail. Aucun paiement n’a été demandé : le règlement se fait sur place.',
      });
      setForm({ name: '', email: '', phone: '', seats: 1, message: '', consent: false });
      refetch();
    } catch (caught) {
      const error = caught as { data?: { message?: unknown }; message?: unknown } | null;
      const message = error?.data?.message || error?.message;
      setFeedback({
        type: 'error',
        title: 'La réservation n’a pas pu être enregistrée.',
        detail:
          typeof message === 'string' && message.length > 0
            ? message
            : 'Réessayez dans un instant, ou écrivez-nous à l’adresse de contact.',
      });
      refetch();
    }
  };

  if ((isLoading || isFetching) && !workshop) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-20" role="status">
        <Loader2 className="h-10 w-10 animate-spin text-[#357A32] mb-4" />
        <p className="font-seasons text-[#4B2E05]/70">Chargement de l’atelier…</p>
      </div>
    );
  }

  if (isError || !workshop || workshop.status !== 'published') {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-20 text-center">
        <Helmet>
          <title>{missing ? 'Atelier introuvable' : 'Atelier indisponible'} | ROOT history</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <CalendarDays className="h-12 w-12 text-[#357A32] mb-4" aria-hidden="true" />
        <h1 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">
          {missing ? 'Atelier introuvable' : 'Atelier indisponible'}
        </h1>
        <p className="font-seasons text-[#4B2E05]/70 max-w-md mb-8">
          {missing
            ? 'Cet atelier n’existe pas, ou n’est plus proposé à la réservation.'
            : 'Cet atelier n’a pas pu être chargé. Réessayez dans un instant.'}
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          {!missing && (
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
            >
              Réessayer
            </button>
          )}
          <Link
            to="/ateliers"
            className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-xl transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous les ateliers
          </Link>
        </div>
      </div>
    );
  }

  const canonical = getCanonicalUrl(`/ateliers/${encodeURIComponent(workshop.slug)}`);
  const title = `${workshop.title} — Ateliers | ROOT history`;
  const description = `${workshop.title} — ${formatWorkshopDate(workshop.startsAt) || 'date à confirmer'} à ${workshop.location}. Places limitées, réservation en ligne, confirmation par ROOT history.`;

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>{title}</title>
        <meta name="robots" content={publicContentRobots()} />
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        {canonical && <link rel="canonical" href={canonical} />}
        {canonical && <meta property="og:url" content={canonical} />}
      </Helmet>

      <section className="py-12 sm:py-16 bg-white border-b border-[#4B2E05]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Link
            to="/ateliers"
            className="inline-flex items-center gap-2 font-seasons text-[#357A32] hover:text-[#4B2E05] mb-8 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous les ateliers
          </Link>
          <div className="flex flex-col md:flex-row gap-8 md:gap-12 items-start">
            {workshop.photoUrl && (
              <img
                src={workshop.photoUrl}
                alt={workshop.photoAlt || workshop.title}
                className="w-full md:w-96 h-64 md:h-80 object-cover rounded-2xl shadow-lg"
              />
            )}
            <div className="flex-1">
              <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
                Atelier daté
              </p>
              <h1 className="font-seasons text-4xl sm:text-5xl text-[#4B2E05] mb-4">{workshop.title}</h1>
              <ul className="font-seasons text-[#4B2E05]/80 space-y-2 mb-5">
                <li className="inline-flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#357A32]" />
                  {formatWorkshopDate(workshop.startsAt) || 'Date à confirmer'}
                </li>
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
                  {past ? 'Atelier passé' : full ? 'Complet' : `${left} place${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''}`}
                  {` · ${workshop.capacity} places au total`}
                </li>
              </ul>
              <p className="font-seasons text-2xl text-[#4B2E05] mb-4">{formatWorkshopPrice(workshop.price)}</p>
              {workshop.summary && (
                <p className="font-seasons text-[#4B2E05]/75 max-w-2xl leading-relaxed">{workshop.summary}</p>
              )}
              {workshop.producer && (
                <p className="font-seasons text-sm text-[#4B2E05]/70 mt-4">
                  Avec{' '}
                  <Link to={`/producteurs/${workshop.producer.slug}`} className="text-[#357A32] hover:underline">
                    {workshop.producer.name}
                  </Link>{' '}
                  — {workshop.producer.specialty}, {workshop.producer.locality}.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h2 className="font-seasons text-3xl text-[#4B2E05] mb-4">Au programme</h2>
          <div className="font-seasons text-[#4B2E05]/75 leading-relaxed whitespace-pre-line">
            {workshop.description || workshop.summary || 'Le déroulé détaillé sera communiqué avec la confirmation.'}
          </div>

          <div className="mt-10 bg-white border border-[#4B2E05]/10 rounded-2xl p-6">
            <h3 className="font-seasons text-xl text-[#4B2E05] mb-3">Comment ça marche</h3>
            <ol className="font-seasons text-sm text-[#4B2E05]/75 space-y-2 list-decimal list-inside">
              <li>Vous envoyez une demande de réservation depuis cette page (aucun paiement en ligne).</li>
              <li>ROOT history vérifie les places et vous confirme par e-mail.</li>
              <li>Le règlement se fait sur place, le jour de l’atelier.</li>
            </ol>
            <p className="font-seasons text-xs text-[#4B2E05]/55 mt-4 inline-flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              Une demande non confirmée ne garantit pas de place. En cas d’annulation de votre part, prévenez-nous
              pour libérer la place.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl p-6 sm:p-8 sticky top-24">
            <h2 className="font-seasons text-2xl text-[#4B2E05] mb-1">Réserver ma place</h2>
            <p className="font-seasons text-sm text-[#4B2E05]/60 mb-6">
              {formatWorkshopPrice(workshop.price)} par personne · règlement sur place
            </p>

            {feedback && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`mb-6 rounded-xl border p-4 flex items-start gap-3 ${
                  feedback.type === 'success'
                    ? 'bg-[#357A32]/10 border-[#357A32]/30'
                    : 'bg-red-50 border-red-200'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="h-5 w-5 text-[#357A32] mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <p className="font-seasons text-[#4B2E05]">{feedback.title}</p>
                  {feedback.detail && (
                    <p className="font-seasons text-sm text-[#4B2E05]/70 mt-1">{feedback.detail}</p>
                  )}
                </div>
              </div>
            )}

            {!open ? (
              <div className="font-seasons text-[#4B2E05]/75">
                <p className="mb-4">
                  {past
                    ? 'Cet atelier est déjà passé. Découvrez les prochaines dates dans le calendrier.'
                    : full
                      ? 'Cet atelier est complet. Écrivez-nous : en cas de désistement, une place peut se libérer.'
                      : 'Cet atelier n’est pas ouvert à la réservation.'}
                </p>
                <div className="flex flex-col gap-3">
                  {!past && (
                    <Link
                      to="/contact?subject=atelier"
                      className="inline-flex items-center justify-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-xl transition-colors"
                    >
                      <Mail className="h-4 w-4" /> Nous écrire
                    </Link>
                  )}
                  <Link
                    to="/ateliers"
                    className="inline-flex items-center justify-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
                  >
                    Voir les prochaines dates
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block">
                  <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Nom et prénom</span>
                  <input
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                  />
                </label>
                <label className="block">
                  <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">E-mail</span>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Téléphone (facultatif)</span>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(event) => setForm({ ...form, phone: event.target.value })}
                      className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Places</span>
                    <select
                      value={form.seats}
                      onChange={(event) => setForm({ ...form, seats: Number(event.target.value) })}
                      className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    >
                      {Array.from({ length: Math.min(left, 10) }, (_, index) => index + 1).map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Message (facultatif)</span>
                  <textarea
                    rows={3}
                    value={form.message}
                    onChange={(event) => setForm({ ...form, message: event.target.value })}
                    placeholder="Allergies, accessibilité, questions…"
                    className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                  />
                </label>
                <label className="flex items-start gap-3 font-seasons text-xs text-[#4B2E05]/70">
                  <input
                    required
                    type="checkbox"
                    checked={form.consent}
                    onChange={(event) => setForm({ ...form, consent: event.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-[#357A32]"
                  />
                  <span>
                    J’accepte d’être contacté(e) par ROOT history au sujet de cette réservation. Aucun paiement n’est
                    demandé en ligne.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={isBooking}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] disabled:opacity-60 text-white font-seasons px-5 py-3 rounded-xl transition-colors"
                >
                  {isBooking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Envoyer ma demande
                </button>
                <p className="font-seasons text-xs text-[#4B2E05]/55">
                  Confirmation par e-mail après vérification des places. Aucun paiement en ligne.
                </p>
              </form>
            )}

            <p className="font-seasons text-xs text-[#4B2E05]/45 mt-6">
              Besoin d’un renseignement ?{' '}
              <Link to="/contact?subject=atelier" className="text-[#357A32] hover:underline">
                Écrivez-nous
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AtelierDetail;
