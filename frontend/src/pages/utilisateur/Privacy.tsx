import { company } from '../../config/company';

const LegalDraftNotice = () => import.meta.env.DEV ? (
  <div role="note" className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
    Brouillon à valider par un conseil juridique avant publication.
  </div>
) : null;

const Privacy = () => (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Politique de confidentialité</h1>
    <p className="mt-2 text-sm text-gray-600">Version de travail — les éléments entre crochets exigent une confirmation de ROOT history.</p>
    <div className="mt-8"><LegalDraftNotice /></div>

    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Responsable et contact</h2>
        <p className="mt-3">Responsable du traitement : {company.legalName}, {company.address}. Contact relatif aux données personnelles : {company.privacyContact}.</p>
        <p className="mt-3">Le cadre applicable dépend notamment du lieu de résidence et de l’activité de vente. Le texte doit être vérifié au regard de la loi tunisienne sur la protection des données personnelles et, si des personnes dans l’UE sont concernées, des règles applicables à ces traitements. Cette page ne constitue pas un avis juridique.</p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Données et finalités</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Compte et commande : identité, coordonnées, adresse de livraison et détails de commande pour gérer le compte, exécuter la commande et répondre aux demandes.</li>
          <li>Contact : nom, adresse e-mail, sujet et message afin de traiter la demande.</li>
          <li>Sécurité et fonctionnement : journaux techniques et données strictement nécessaires à la sécurisation du service ; détails et durée : [À COMPLÉTER].</li>
          <li>Mesure d’audience : uniquement après accord, si la fonctionnalité est configurée. Elle peut inclure Google Analytics avec un identifiant fourni par l’éditeur et un identifiant visiteur interne.</li>
        </ul>
        <p className="mt-3">Bases légales exactes, durées de conservation par catégorie, sous-traitants, lieux de traitement et éventuels transferts : [À COMPLÉTER après cartographie et validation juridique].</p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Destinataires et paiements</h2>
        <p className="mt-3">Les données de commande peuvent être transmises aux prestataires nécessaires au paiement, à l’hébergement, aux courriels et à la livraison. Les noms des prestataires effectivement activés, leurs pays et durées de conservation doivent être confirmés : [À COMPLÉTER].</p>
        <p className="mt-3">Le paiement en ligne est préparé via Paymee lorsqu’il est activé. Les données de carte sont saisies auprès du prestataire ; les données effectivement reçues ou conservées par chaque partie doivent être confirmées avant publication.</p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Cookies et mesure d’audience</h2>
        <p className="mt-3">Le site utilise un stockage local pour mémoriser votre choix de confidentialité. Les traceurs de mesure d’audience et l’identifiant visiteur interne restent désactivés tant que vous ne les avez pas acceptés. Vous pouvez refuser ou retirer votre choix dans les <a className="font-semibold text-[#357A32] underline" href="/privacy/preferences">préférences de confidentialité</a>.</p>
        <p className="mt-3">Inventaire exhaustif des cookies et stockages du site, durée et destinataire : [À COMPLÉTER après vérification en production].</p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Vos demandes</h2>
        <p className="mt-3">Les droits applicables, modalités de vérification d’identité, délais de réponse et coordonnées de l’autorité compétente doivent être décrits après validation juridique : [À COMPLÉTER]. Contact provisoire : {company.privacyContact}.</p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Mise à jour</h2>
        <p className="mt-3">Date d’entrée en vigueur : [À COMPLÉTER]. Les modifications seront publiées sur cette page après validation.</p>
      </section>
    </div>
  </article>
);

export default Privacy;
