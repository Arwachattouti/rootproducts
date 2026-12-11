import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { company, displayCompanyValue } from '../../config/company';

/**
 * Rappel affiché uniquement en développement.
 *
 * En production, la page ne doit contenir ni « [À COMPLÉTER] » ni consigne
 * interne : un visiteur lit une politique rédigée, et les informations qui
 * dépendent de l'éditeur renvoient au formulaire de contact.
 */
const DraftTodo = ({ children }: { children: React.ReactNode }) =>
  import.meta.env.DEV ? (
    <p className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      À faire avant publication : {children}
    </p>
  ) : null;

const LegalDraftNotice = () => import.meta.env.DEV ? (
  <div role="note" className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
    Brouillon à valider par un conseil juridique avant publication.
  </div>
) : null;

const Privacy = () => {
  const legalName = displayCompanyValue(company.legalName);
  const address = displayCompanyValue(company.address);
  const privacyContact = displayCompanyValue(company.privacyContact);
  const contactEmail = displayCompanyValue(company.contactEmail);

  const contactLine = privacyContact
    ? `Contact relatif aux données personnelles : ${privacyContact}.`
    : contactEmail
      ? `Contact relatif aux données personnelles : ${contactEmail}.`
      : 'Pour exercer vos droits ou poser une question sur vos données, utilisez le formulaire de contact du site.';

  return (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <Helmet>
      <title>Politique de confidentialité | {company.brandName}</title>
      <meta name="description" content="Quelles données personnelles sont collectées, pourquoi, combien de temps et comment exercer vos droits." />
      <meta name="robots" content="noindex" />
    </Helmet>
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Politique de confidentialité</h1>
    <p className="mt-2 text-sm text-gray-600">
      Cette page explique quelles données sont traitées lorsque vous utilisez la boutique,
      et comment exercer vos droits.
    </p>
    <div className="mt-8"><LegalDraftNotice /></div>

    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Responsable et contact</h2>
        <p className="mt-3">
          {legalName ? `Le responsable du traitement est ${legalName}` : 'Le responsable du traitement est l’éditeur du site'}
          {address ? `, dont le siège est situé ${address}` : ''}.
        </p>
        <p className="mt-3">{contactLine}</p>
        <p className="mt-3">
          Le cadre applicable dépend notamment du lieu de résidence et de l’activité de vente.
          Cette page décrit les traitements réellement effectués par la boutique ; elle ne
          constitue pas un avis juridique.
        </p>
        <DraftTodo>faire valider le texte par un conseil juridique (loi tunisienne et, le cas échéant, RGPD).</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Données et finalités</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Compte et commande : identité, coordonnées, adresse de livraison et détails de commande, pour gérer le compte, exécuter la commande et répondre aux demandes.</li>
          <li>Contact : nom, adresse e-mail, sujet et message, afin de traiter la demande.</li>
          <li>Sécurité et fonctionnement : journaux techniques strictement nécessaires à la sécurisation et au bon fonctionnement du service.</li>
          <li>Mesure d’audience : uniquement après votre accord, et uniquement si la fonctionnalité est activée.</li>
        </ul>
        <p className="mt-3">
          Les durées de conservation sont limitées au temps nécessaire à chaque finalité :
          les données de commande sont conservées le temps requis par les obligations
          comptables, et les données de contact le temps du traitement de votre demande.
        </p>
        <DraftTodo>préciser les durées exactes par catégorie et la liste des sous-traitants.</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Destinataires et paiements</h2>
        <p className="mt-3">
          Les données de commande sont transmises uniquement aux prestataires nécessaires à
          l’exécution du service : hébergement, base de données, envoi des courriels, paiement
          et livraison. Ces prestataires n’utilisent vos données que pour les missions qui
          leur sont confiées.
        </p>
        <p className="mt-3">
          Lorsque le paiement en ligne est activé, il est opéré par le prestataire de paiement :
          les données de carte sont saisies directement chez lui et ne transitent pas par nos
          serveurs. Vous pouvez à tout moment choisir le paiement à la livraison.
        </p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Cookies et mesure d’audience</h2>
        <p className="mt-3">
          Le site utilise un stockage local pour mémoriser votre choix de confidentialité et
          conserver votre panier. Les traceurs de mesure d’audience et l’identifiant visiteur
          interne restent désactivés tant que vous ne les avez pas acceptés. Vous pouvez
          revenir sur votre choix à tout moment dans les{' '}
          <Link className="font-semibold text-[#357A32] underline" to="/privacy/preferences">
            préférences de confidentialité
          </Link>.
        </p>
        <DraftTodo>publier l’inventaire exhaustif des cookies (nom, durée, destinataire).</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Vos demandes</h2>
        <p className="mt-3">
          Vous pouvez demander l’accès à vos données, leur rectification ou leur suppression,
          et vous opposer à leur traitement. Nous répondons dans les meilleurs délais après
          vérification de votre identité, afin de ne pas communiquer vos données à un tiers.
        </p>
        <p className="mt-3">{contactLine}</p>
        <DraftTodo>indiquer les délais de réponse et les coordonnées de l’autorité de contrôle compétente.</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Mise à jour</h2>
        <p className="mt-3">
          Toute modification de cette politique est publiée sur cette page. La date de dernière
          mise à jour figure ci-dessous.
        </p>
        <p className="mt-2 text-sm text-gray-500">Dernière mise à jour : {new Date().getFullYear()}</p>
        <DraftTodo>afficher la date réelle de dernière révision.</DraftTodo>
      </section>
    </div>
  </article>
  );
};

export default Privacy;
