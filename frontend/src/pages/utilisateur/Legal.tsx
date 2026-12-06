import { company } from '../../config/company';

const LegalDraftNotice = () => import.meta.env.DEV ? (
  <div role="note" className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
    Brouillon à valider par un conseil juridique avant publication.
  </div>
) : null;

const Legal = () => (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Mentions légales</h1>
    <p className="mt-2 text-sm text-gray-600">Informations à compléter et vérifier avant mise en ligne.</p>
    <div className="mt-8"><LegalDraftNotice /></div>
    <section className="mt-8 space-y-4 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-semibold">Éditeur du site</h2>
      <dl className="grid gap-3 sm:grid-cols-[15rem_1fr]">
        <dt>Nom commercial</dt><dd>{company.brandName}</dd>
        <dt>Raison sociale</dt><dd>{company.legalName}</dd>
        <dt>Forme juridique</dt><dd>{company.legalForm}</dd>
        <dt>Capital social</dt><dd>{company.shareCapital}</dd>
        <dt>Registre de commerce</dt><dd>{company.registrationNumber}</dd>
        <dt>Identifiant fiscal</dt><dd>{company.taxNumber}</dd>
        <dt>Adresse du siège</dt><dd>{company.address}</dd>
        <dt>Contact</dt><dd>{company.contactEmail} · {company.contactPhone}</dd>
      </dl>
    </section>
    <section className="mt-6 space-y-3 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-semibold">Hébergement</h2>
      <p>Hébergeur : {company.hostingProvider}</p>
      <p>Le site utilise Vercel pour son déploiement technique, sous réserve de confirmation de l’entité contractante et de ses coordonnées : [À COMPLÉTER].</p>
    </section>
    <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-semibold">Propriété intellectuelle et contact</h2>
      <p className="mt-3">Les droits relatifs aux textes, visuels, marques et autres contenus doivent être confirmés par l’éditeur. Pour toute demande : {company.contactEmail}.</p>
    </section>
  </article>
);

export default Legal;
