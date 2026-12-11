import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, MailCheck, AlertCircle } from 'lucide-react';
import { Helmet } from 'react-helmet-async';

/**
 * P1-12 : page de désinscription newsletter.
 *
 * Le lien reçu par e-mail contient un jeton opaque
 * (`/newsletter/desinscription?token=…`), jamais l'adresse en clair. La
 * désinscription est effective dès l'ouverture de la page : un clic suffit,
 * sans formulaire ni confirmation supplémentaire, et sans JavaScript imposé
 * côté serveur (la route GET existe aussi pour les liens d'e-mail).
 */
const NewsletterUnsubscribe: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!token) {
        setState('error');
        setMessage(
          'Ce lien est incomplet : il manque le jeton de désinscription. Ouvrez le lien tel qu’il figure dans l’e-mail reçu.',
        );
        return;
      }
      try {
        const response = await fetch(`/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`);
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) {
          setState('error');
          setMessage(
            body?.message ?? 'La désinscription n’a pas pu être enregistrée. Réessayez plus tard.',
          );
          return;
        }
        setState('ok');
        setMessage(body?.message ?? 'Votre adresse est désinscrite.');
      } catch {
        if (cancelled) return;
        setState('error');
        setMessage('Connexion impossible. Réessayez dans quelques instants.');
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-white py-16 px-4">
      <Helmet>
        <title>Désinscription de la newsletter | ROOT history</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="max-w-xl mx-auto text-center">
        {state === 'loading' && (
          <div role="status">
            <Loader2 className="h-8 w-8 animate-spin text-[#357A32] mx-auto mb-3" aria-hidden="true" />
            <p className="font-seasons text-[#4B2E05]">Désinscription en cours…</p>
          </div>
        )}

        {state === 'ok' && (
          <div role="status">
            <MailCheck className="h-10 w-10 text-[#357A32] mx-auto mb-4" aria-hidden="true" />
            <h1 className="font-seasons text-2xl sm:text-3xl text-[#4B2E05] mb-3">
              Désinscription confirmée
            </h1>
            <p className="text-sm text-gray-600 mb-6">{message}</p>
            <p className="text-xs text-gray-600">
              Vous pouvez vous réinscrire à tout moment depuis le pied de page.
            </p>
          </div>
        )}

        {state === 'error' && (
          <div role="alert">
            <AlertCircle className="h-10 w-10 text-rose-700 mx-auto mb-4" aria-hidden="true" />
            <h1 className="font-seasons text-2xl sm:text-3xl text-[#4B2E05] mb-3">
              Désinscription impossible
            </h1>
            <p className="text-sm text-gray-600 mb-6">{message}</p>
          </div>
        )}

        <Link
          to="/"
          className="inline-block mt-8 text-sm font-bold text-[#357A32] underline underline-offset-4"
        >
          Retour à l’accueil
        </Link>
      </div>
    </div>
  );
};

export default NewsletterUnsubscribe;
