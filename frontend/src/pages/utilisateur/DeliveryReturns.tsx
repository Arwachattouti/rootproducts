import { company } from '../../config/company';

const DeliveryReturns = () => (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Livraison et retours</h1>
    <p className="mt-3 text-gray-700">Les informations ci-dessous doivent être complétées et vérifiées par ROOT history avant publication.</p>
    <div className="mt-8 space-y-5">
      <section className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-semibold">Zones desservies</h2><p className="mt-2">{company.deliveryZones}</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-semibold">Délais et frais</h2><p className="mt-2">Délais annoncés : {company.deliveryTimes}. Frais : {company.deliveryFees}.</p><p className="mt-2">Le délai définitif et le prix applicable doivent être indiqués clairement avant validation de la commande.</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-semibold">Réclamation et retours</h2><p className="mt-2">Politique : {company.returnPolicy}. Pour signaler un problème, contactez {company.contactEmail} avec votre numéro de commande. Conditions, adresse de retour, délais et modalités de remboursement : [À COMPLÉTER et à faire valider selon les règles applicables].</p></section>
    </div>
  </article>
);

export default DeliveryReturns;
