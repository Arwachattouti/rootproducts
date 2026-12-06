import { useConsent } from '../../context/consentContext';

const PrivacyPreferences = () => {
  const { consent, choose } = useConsent();

  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-[#4B2E05]">Préférences de confidentialité</h1>
      <p className="mt-4 text-gray-700">Les cookies nécessaires au fonctionnement du site ne peuvent pas être désactivés. La mesure d’audience reste facultative.</p>
      <div className="mt-8 rounded-xl border bg-white p-6">
        <h2 className="text-xl font-semibold">Mesure d’audience</h2>
        <p className="mt-2 text-sm text-gray-700">Google Analytics, si un identifiant est configuré, et le suivi des visites interne ne se lancent qu’après votre accord.</p>
        <p className="mt-3 text-sm">État actuel : {consent ? (consent.analytics ? 'acceptée' : 'refusée') : 'aucun choix enregistré'}.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => choose(true)} className="min-h-11 rounded-lg bg-[#357A32] px-4 py-2 font-semibold text-white">Autoriser la mesure</button>
          <button type="button" onClick={() => choose(false)} className="min-h-11 rounded-lg border border-gray-400 px-4 py-2 font-semibold">Refuser / retirer mon accord</button>
        </div>
      </div>
    </section>
  );
};

export default PrivacyPreferences;
