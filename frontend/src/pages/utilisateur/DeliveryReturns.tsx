import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { company, displayCompanyValue } from '../../config/company';

const DraftTodo = ({ children }: { children: React.ReactNode }) =>
  import.meta.env.DEV ? (
    <p className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      À faire avant publication : {children}
    </p>
  ) : null;

const DeliveryReturns = () => {
  const zones = displayCompanyValue(company.deliveryZones);
  const times = displayCompanyValue(company.deliveryTimes);
  const fees = displayCompanyValue(company.deliveryFees);
  const returns = displayCompanyValue(company.returnPolicy);
  const email = displayCompanyValue(company.contactEmail);

  return (
    <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Helmet>
        <title>Livraison et retours | {company.brandName}</title>
        <meta name="description" content="Zones desservies, délais, frais de livraison et procédure de réclamation." />
      </Helmet>
      <h1 className="text-3xl font-semibold text-[#4B2E05]">Livraison et retours</h1>
      <p className="mt-3 text-gray-700">
        Tout ce qu’il faut savoir sur la réception de votre commande et la marche à suivre en
        cas de problème.
      </p>
      <div className="mt-8 space-y-5">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Zones desservies</h2>
          <p className="mt-2">{zones ?? 'Livraison dans toute la Tunisie.'}</p>
          <DraftTodo>confirmer la liste exacte des zones desservies.</DraftTodo>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Délais et frais</h2>
          <p className="mt-2">
            {times ? `Délais indicatifs : ${times}.` : 'Le délai de préparation et de livraison est indiqué avant la validation de la commande.'}
            {fees ? ` Frais de livraison : ${fees}.` : ''}
          </p>
          <p className="mt-2 text-gray-700">
            Le montant exact des frais de livraison (et la gratuité éventuelle au-delà d’un
            certain montant) est calculé et affiché au moment du paiement, avant toute
            confirmation.
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Réclamation et retours</h2>
          <p className="mt-2">
            {returns ??
              'Si un produit arrive endommagé, incomplet ou ne correspond pas à votre commande, signalez-le avec votre numéro de commande : nous proposons un remplacement ou un remboursement après vérification.'}
          </p>
          <p className="mt-2">
            {email
              ? `Pour signaler un problème, écrivez à ${email} en précisant votre numéro de commande.`
              : 'Pour signaler un problème, utilisez le formulaire de contact en précisant votre numéro de commande.'}
          </p>
          <p className="mt-2">
            <Link className="font-semibold text-[#357A32] underline" to="/contact">Nous contacter</Link>
          </p>
          <DraftTodo>préciser l’adresse de retour, les délais et les modalités de remboursement.</DraftTodo>
        </section>
      </div>
    </article>
  );
};

export default DeliveryReturns;
