import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Send,
  Sprout,
} from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import {
  useGetProducerBySlugQuery,
  useGetProductsQuery,
  useSendMessageMutation,
} from '../../state/apiService';
import ProductCard from '../../components/ProductCard';
import { isCompanyValueComplete } from '../../config/company';
import { getCanonicalUrl, publicContentRobots } from '../../utils/canonical';

/**
 * Portrait individuel d'un partenaire publié — URL stable et partageable
 * (/producteurs/:slug). Le portrait vient de la base (API /api/producers) ;
 * les produits affichés sont lus en direct depuis le catalogue réel
 * (prix, images, disponibilité à jour). Aucun produit n'est recopié ici.
 */
const PortraitProducteur: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { currentData: producer, isLoading, isFetching, isError, error, refetch } = useGetProducerBySlugQuery(slug || '', {
    skip: !slug,
  });
  // 404 = portrait inexistant ou dépublié ; toute autre erreur = service indisponible.
  const missing = Boolean(isError && error && 'status' in error && error.status === 404);

  const productIds = useMemo(() => producer?.productIds ?? [], [producer]);
  const { data: products = [] } = useGetProductsQuery(undefined, { skip: !producer });

  const associatedProducts = useMemo(
    () => products.filter((product) => productIds.includes(product._id ?? '')),
    [products, productIds],
  );

  // Contact : formulaire public (aucune adresse e-mail exposée dans la page).
  const [sendMessage, { isLoading: isSending }] = useSendMessageMutation();
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' });
  const [contactState, setContactState] = useState<'idle' | 'sent' | 'error'>('idle');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!producer) return;
    try {
      await sendMessage({
        name: form.name,
        email: form.email,
        subject: `Message pour ${producer.name} (${producer.slug})`,
        message: form.message,
        website: form.website,
      }).unwrap();
      setContactState('sent');
      setForm({ name: '', email: '', message: '', website: '' });
    } catch {
      setContactState('error');
    }
  };

  if ((isLoading || isFetching) && !producer) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-20" role="status">
        <Loader2 className="h-10 w-10 animate-spin text-[#357A32] mb-4" />
        <p className="font-seasons text-[#4B2E05]/70">Chargement du portrait…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-20 text-center">
        <Helmet>
          <title>{missing ? 'Producteur introuvable' : 'Portrait indisponible'} | ROOT history</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <Sprout className="h-12 w-12 text-[#357A32] mb-4" aria-hidden="true" />
        <h1 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">
          {missing ? 'Producteur introuvable' : 'Portrait indisponible'}
        </h1>
        <p className="font-seasons text-[#4B2E05]/70 max-w-md mb-8">
          {missing
            ? "Ce portrait n'existe pas, ou n'est pas publié. Parcourez l'annuaire de nos producteurs."
            : "Ce portrait n'a pas pu être chargé. Réessayez dans un instant."}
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
            to="/producteurs"
            className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-xl transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous nos producteurs
          </Link>
        </div>
      </div>
    );
  }

  if (!producer || producer.status !== 'published') {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-20 text-center">
        <Helmet>
          <title>Producteur introuvable | ROOT history</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <Sprout className="h-12 w-12 text-[#357A32] mb-4" aria-hidden="true" />
        <h1 className="font-seasons text-3xl sm:text-4xl text-[#4B2E05] mb-3">Producteur introuvable</h1>
        <p className="font-seasons text-[#4B2E05]/70 max-w-md mb-8">
          Ce portrait n'existe pas (ou n'est plus publié). Parcourez l'annuaire de nos producteurs, ou découvrez la
          boutique.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link
            to="/producteurs"
            className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous nos producteurs
          </Link>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 border border-[#4B2E05]/30 hover:border-[#357A32] text-[#4B2E05] font-seasons px-5 py-3 rounded-xl transition-colors"
          >
            Découvrir la boutique
          </Link>
        </div>
      </div>
    );
  }

  const contactEmail = producer.contactPublic && producer.contactEmail ? producer.contactEmail : null;
  const emailUsable = contactEmail && isCompanyValueComplete(contactEmail);
  const canonical = getCanonicalUrl(`/producteurs/${encodeURIComponent(producer.slug)}`);
  const title = `${producer.name} — Nos producteurs | ROOT history`;
  const description = `${producer.name}, ${producer.specialty} à ${producer.locality}. Découvrez son histoire et ses produits du terroir tunisien chez ROOT history.`;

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
            to="/producteurs"
            className="inline-flex items-center gap-2 font-seasons text-[#357A32] hover:text-[#4B2E05] mb-8 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Tous nos producteurs
          </Link>
          <div className="flex flex-col md:flex-row gap-8 md:gap-12 items-start">
            {producer.photoUrl && (
              <img
                src={producer.photoUrl}
                alt={producer.photoAlt || `Photo de ${producer.name}`}
                className="w-full md:w-80 h-64 md:h-80 object-cover rounded-2xl shadow-lg"
              />
            )}
            <div className="flex-1">
              <p className="font-seasons text-[#357A32] uppercase tracking-[0.25em] text-xs sm:text-sm mb-3">
                Notre partenaire
              </p>
              <h1 className="font-seasons text-4xl sm:text-5xl text-[#4B2E05] mb-4">{producer.name}</h1>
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
              <p className="font-seasons text-[#4B2E05]/75 max-w-2xl leading-relaxed whitespace-pre-line">
                {producer.history}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h2 className="font-seasons text-3xl text-[#4B2E05] mb-2">Ses produits dans la boutique</h2>
        <p className="font-seasons text-[#4B2E05]/60 text-sm mb-8">
          Prix, formats et disponibilités sont lus en direct depuis la boutique. Ouvrez la fiche d'un article pour
          choisir le format et commander.
        </p>

        {associatedProducts.length === 0 ? (
          <div className="text-center bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl p-10 max-w-xl mx-auto">
            <h3 className="font-seasons text-2xl text-[#4B2E05] mb-3">Aucun produit associé pour le moment</h3>
            <p className="font-seasons text-[#4B2E05]/70 mb-6">
              Les articles de {producer.name} arriveront bientôt dans la boutique. En attendant, parcourez le reste
              de notre sélection du terroir.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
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

      <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
        <div className="bg-[#FDFCF9] border border-[#4B2E05]/10 rounded-2xl p-6 sm:p-8">
          <h2 className="font-seasons text-2xl text-[#4B2E05] mb-2">Écrire à {producer.name}</h2>
          <p className="font-seasons text-[#4B2E05]/70 text-sm mb-6">
            Le message est transmis à ROOT history, qui le relaie au producteur. Aucune adresse personnelle n'est
            publiée sur cette page.
          </p>

          {contactState === 'sent' ? (
            <div className="flex items-start gap-3 bg-[#357A32]/10 border border-[#357A32]/30 rounded-xl p-4" role="status">
              <CheckCircle2 className="h-5 w-5 text-[#357A32] mt-0.5" aria-hidden="true" />
              <p className="font-seasons text-[#4B2E05]">
                Message envoyé. Nous vous répondrons et transmettrons votre demande à {producer.name}.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Votre nom</span>
                  <input
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                  />
                </label>
                <label className="block">
                  <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Votre e-mail</span>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                  />
                </label>
              </div>
              {/* Piège à robots — jamais visible, jamais rempli par un humain */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={form.website}
                onChange={(event) => setForm({ ...form, website: event.target.value })}
                className="hidden"
              />
              <label className="block">
                <span className="font-seasons text-sm text-[#4B2E05] mb-1 block">Votre message</span>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={form.message}
                  onChange={(event) => setForm({ ...form, message: event.target.value })}
                  className="w-full font-seasons px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              {contactState === 'error' && (
                <p className="font-seasons text-sm text-red-700" role="alert">
                  L'envoi a échoué. Vérifiez votre connexion puis réessayez.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] disabled:opacity-60 text-white font-seasons px-5 py-3 rounded-xl transition-colors"
                >
                  {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Envoyer le message
                </button>
                {emailUsable && (
                  <a
                    href={`mailto:${contactEmail}`}
                    className="inline-flex items-center gap-2 font-seasons text-[#357A32] hover:text-[#4B2E05] transition-colors"
                  >
                    <Mail className="h-4 w-4" /> {contactEmail}
                  </a>
                )}
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};

export default PortraitProducteur;
