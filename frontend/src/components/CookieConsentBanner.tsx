import { useConsent } from '../context/consentContext';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';

export const CookieConsentBanner = () => {
  const { consent, choose } = useConsent();
  // Aucun suivi ni choix de mesure d'audience dans la simulation.
  if (isIsolatedPreview() || consent) return null;

  return (
    <section aria-label="Préférences de confidentialité" className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-4xl rounded-2xl border border-[#C8AD7F] bg-white p-5 shadow-2xl sm:inset-x-6 sm:p-6">
      <h2 className="text-lg font-semibold text-[#4B2E05]">Votre confidentialité compte</h2>
      <p className="mt-2 text-sm leading-6 text-gray-700">
        Les traceurs de mesure d’audience sont désactivés tant que vous n’avez pas choisi. Vous pouvez accepter ou refuser la mesure d’audience et modifier votre choix à tout moment.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => choose(true)} className="min-h-11 rounded-lg bg-[#357A32] px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Tout accepter</button>
        <button type="button" onClick={() => choose(false)} className="min-h-11 rounded-lg border border-gray-400 px-4 py-2 text-sm font-semibold text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Tout refuser</button>
        <a href="/privacy/preferences" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#357A32] underline">Personnaliser</a>
      </div>
    </section>
  );
};
