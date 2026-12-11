import { Helmet } from 'react-helmet-async';
import { company, displayCompanyValue } from '../../config/company';

const LegalDraftNotice = () => import.meta.env.DEV ? (
  <div role="note" className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
    Brouillon à valider par un conseil juridique avant publication.
  </div>
) : null;

/**
 * Ligne de mentions légales.
 *
 * Tant que le propriétaire n'a pas renseigné une information (raison sociale,
 * registre, identifiant fiscal…), on n'affiche pas le marqueur interne
 * « [À COMPLÉTER] » : la page publique reste sobre et invite à demander les
 * informations par le formulaire de contact. En développement, la valeur
 * manquante reste visible pour ne rien oublier avant publication.
 */
const LegalRow = ({ label, value }: { label: string; value: string }) => {
  const display = displayCompanyValue(value);
  if (!display) {
    if (!import.meta.env.DEV) return null;
    return (
      <>
        <dt>{label}</dt>
        <dd className="text-amber-700">À renseigner avant publication</dd>
      </>
    );
  }
  return (
    <>
      <dt>{label}</dt>
      <dd>{display}</dd>
    </>
  );
};

const Legal = () => {
  const email = displayCompanyValue(company.contactEmail);
  const phone = displayCompanyValue(company.contactPhone);
  const hosting = displayCompanyValue(company.hostingProvider);

  return (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <Helmet>
      <title>Mentions légales | {company.brandName}</title>
      <meta name="description" content={`Mentions légales de ${company.brandName} : éditeur, hébergement, propriété intellectuelle et contact.`} />
      <meta name="robots" content="noindex" />
    </Helmet>
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Mentions légales</h1>
    <p className="mt-2 text-sm text-gray-600">
      Informations relatives à l’éditeur du site et à son hébergement.
    </p>
    <div className="mt-8"><LegalDraftNotice /></div>
    <section className="mt-8 space-y-4 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-semibold">Éditeur du site</h2>
      <dl className="grid gap-3 sm:grid-cols-[15rem_1fr]">
        <dt>Nom commercial</dt><dd>{company.brandName}</dd>
        <LegalRow label="Raison sociale" value={company.legalName} />
        <LegalRow label="Forme juridique" value={company.legalForm} />
        <LegalRow label="Capital social" value={company.shareCapital} />
        <LegalRow label="Registre de commerce" value={company.registrationNumber} />
        <LegalRow label="Identifiant fiscal" value={company.taxNumber} />
        <LegalRow label="Adresse du siège" value={company.address} />
        {(email || phone) && (
          <>
            <dt>Contact</dt>
            <dd>{[email, phone].filter(Boolean).join(' · ')}</dd>
          </>
        )}
      </dl>
    </section>
    <section className="mt-6 space-y-3 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-semibold">Hébergement</h2>
      <p>Hébergeur : {hosting ?? 'Vercel Inc.'}</p>
      <p className="text-sm text-gray-600">
        Le site est déployé sur l’infrastructure Vercel (hébergement statique et fonctions
        serverless) ; la base de données est hébergée par Supabase.
      </p>
    </section>
    <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-semibold">Propriété intellectuelle et contact</h2>
      <p className="mt-3">
        Les textes, visuels, marques et autres contenus présents sur ce site sont protégés.
        Toute reproduction sans autorisation écrite est interdite.
        {email ? ` Pour toute demande : ${email}.` : ' Pour toute demande, utilisez le formulaire de contact.'}
      </p>
    </section>
  </article>
  );
};

export default Legal;
