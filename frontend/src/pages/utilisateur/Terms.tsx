import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { company, displayCompanyValue } from '../../config/company';

const LegalDraftNotice = () => import.meta.env.DEV ? (
  <div role="note" className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
    Brouillon à valider par un conseil juridique avant publication.
  </div>
) : null;

const DraftTodo = ({ children }: { children: React.ReactNode }) =>
  import.meta.env.DEV ? (
    <p className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      À faire avant publication : {children}
    </p>
  ) : null;

const Terms = () => {
  const legalName = displayCompanyValue(company.legalName);
  const legalForm = displayCompanyValue(company.legalForm);
  const address = displayCompanyValue(company.address);
  const registration = displayCompanyValue(company.registrationNumber);
  const tax = displayCompanyValue(company.taxNumber);
  const email = displayCompanyValue(company.contactEmail);
  const zones = displayCompanyValue(company.deliveryZones);
  const times = displayCompanyValue(company.deliveryTimes);
  const fees = displayCompanyValue(company.deliveryFees);
  const returns = displayCompanyValue(company.returnPolicy);

  const seller = [legalName ?? 'l’éditeur du site', legalForm, address].filter(Boolean).join(', ');

  return (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <Helmet>
      <title>Conditions générales de vente | {company.brandName}</title>
      <meta name="description" content="Conditions de vente : produits et prix, commande, paiement, livraison, retours et réclamations." />
      <meta name="robots" content="noindex" />
    </Helmet>
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Conditions générales de vente</h1>
    <p className="mt-2 text-sm text-gray-600">
      Ces conditions s’appliquent à toute commande passée sur la boutique {company.brandName}.
    </p>
    <div className="mt-8"><LegalDraftNotice /></div>
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Vendeur</h2>
        <p className="mt-3">
          {seller}.
          {registration ? ` Registre de commerce : ${registration}.` : ''}
          {tax ? ` Identifiant fiscal : ${tax}.` : ''}
        </p>
        <DraftTodo>renseigner raison sociale, forme juridique, registre de commerce et identifiant fiscal.</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Produits et prix</h2>
        <p className="mt-3">
          Les caractéristiques, ingrédients, allergènes, origine, quantités et conditions de
          conservation figurent sur la fiche de chaque produit lorsqu’ils sont disponibles.
          Les prix sont affichés en dinars tunisiens (TND), toutes taxes comprises, hors frais
          de livraison indiqués séparément avant la validation de la commande.
        </p>
        <p className="mt-3">
          Les produits proposés sont des denrées agricoles et artisanales ; leur disponibilité
          peut varier selon les récoltes et les ateliers.
        </p>
        <DraftTodo>confirmer les mentions alimentaires obligatoires et les justificatifs fournisseurs.</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Commande et paiement</h2>
        <p className="mt-3">
          Le client vérifie le contenu de son panier et le total avant de confirmer sa commande.
          Un récapitulatif de la commande est envoyé à l’adresse e-mail indiquée.
        </p>
        <p className="mt-3">
          Le paiement à la livraison est disponible. Le paiement en ligne, lorsqu’il est activé,
          est opéré par un prestataire de paiement ; les données de carte sont saisies chez ce
          prestataire et ne sont jamais stockées par la boutique.
        </p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Livraison</h2>
        <p className="mt-3">
          Zones desservies : {zones ?? 'Tunisie'}. Le délai et les frais applicables sont
          affichés au moment du paiement, avant confirmation, et rappelés dans le récapitulatif
          de commande.
          {times ? ` Délais indicatifs : ${times}.` : ''}
          {fees ? ` Frais de livraison : ${fees}.` : ''}
        </p>
        <DraftTodo>indiquer le transporteur, le suivi et les modalités en cas d’absence.</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Rétractation, retours et réclamations</h2>
        <p className="mt-3">
          {returns ??
            'Si un produit arrive endommagé ou ne correspond pas à la commande, contactez-nous dans les meilleurs délais avec votre numéro de commande : nous proposons un remplacement ou un remboursement après vérification.'}
        </p>
        <p className="mt-3">
          Les denrées périssables peuvent faire l’objet de conditions particulières ; elles
          sont précisées au cas par cas lors du traitement de la réclamation.
        </p>
        {email && <p className="mt-3">Contact réclamation : {email}.</p>}
        <DraftTodo>faire valider la politique de retour et l’adresse de retour.</DraftTodo>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Médiation et droit applicable</h2>
        <p className="mt-3">
          En cas de désaccord, une solution amiable est recherchée en priorité via le service
          client. À défaut, les juridictions compétentes et le dispositif de médiation
          applicable sont ceux prévus par la réglementation en vigueur.
        </p>
        <p className="mt-3">
          Pour toute question sur ces conditions, utilisez le{' '}
          <Link className="font-semibold text-[#357A32] underline" to="/contact">formulaire de contact</Link>.
        </p>
        <DraftTodo>désigner le médiateur compétent et la juridiction applicable.</DraftTodo>
      </section>
    </div>
  </article>
  );
};

export default Terms;
