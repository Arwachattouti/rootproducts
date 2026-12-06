import { company } from '../../config/company';

const LegalDraftNotice = () => import.meta.env.DEV ? (
  <div role="note" className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
    Brouillon à valider par un conseil juridique avant publication.
  </div>
) : null;

const Terms = () => (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Conditions générales de vente</h1>
    <p className="mt-2 text-sm text-gray-600">Projet à compléter avec les informations vérifiées de l’entreprise et les conditions réellement appliquées.</p>
    <div className="mt-8"><LegalDraftNotice /></div>
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-semibold">Vendeur</h2><p className="mt-3">{company.legalName}, {company.legalForm}, {company.address}. Registre : {company.registrationNumber}. Identifiant fiscal : {company.taxNumber}.</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-semibold">Produits et prix</h2><p className="mt-3">Les caractéristiques, ingrédients, allergènes, origine, quantités et conditions de conservation sont indiqués sur la fiche de chaque produit lorsqu’ils sont disponibles. Les informations à afficher et justificatifs alimentaires doivent être confirmés par le vendeur : [À COMPLÉTER]. Les prix sont affichés en dinars tunisiens (TND) lorsque cette devise est proposée au checkout ; taxes et frais applicables : [À COMPLÉTER].</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-semibold">Commande et paiement</h2><p className="mt-3">Le client vérifie le contenu et le total avant confirmation. Moyens de paiement réellement disponibles : [À COMPLÉTER]. Une confirmation de commande est envoyée par le canal configuré après validation effective : [À COMPLÉTER].</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-semibold">Livraison</h2><p className="mt-3">Zones : {company.deliveryZones}. Délais : {company.deliveryTimes}. Frais : {company.deliveryFees}. Transporteur, suivi et modalités en cas d’impossibilité : [À COMPLÉTER].</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-semibold">Rétractation, retours et réclamations</h2><p className="mt-3">Les délais et conditions applicables dépendent des règles en vigueur, de la destination et de la nature des produits. Politique effective de retour, échange, remboursement, exceptions éventuelles pour les denrées et adresse de retour : {company.returnPolicy}. Ces modalités doivent être validées par un conseil juridique avant publication ; aucune exclusion n’est présumée ici.</p><p className="mt-3">Contact réclamation : {company.contactEmail}.</p></section>
      <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-semibold">Médiation et droit applicable</h2><p className="mt-3">Droit applicable, dispositif de règlement amiable ou médiation compétent : [À COMPLÉTER après vérification juridique selon la clientèle et les territoires de vente].</p><p className="mt-3">Date de mise à jour : [À COMPLÉTER].</p></section>
    </div>
  </article>
);

export default Terms;
