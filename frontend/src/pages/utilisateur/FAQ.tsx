const faqs = [
  ['Comment passer commande ?', 'Ajoutez les produits au panier, vérifiez les quantités et l’adresse, puis confirmez. Les étapes de paiement proposées sont affichées au checkout.'],
  ['Quelles zones sont livrées ?', 'Zones actuellement desservies : [À COMPLÉTER par ROOT history].'],
  ['Quels sont les frais et délais de livraison ?', 'Frais : [À COMPLÉTER]. Délais indicatifs : [À COMPLÉTER]. Ils doivent être confirmés selon votre adresse avant la commande.'],
  ['Quels moyens de paiement sont disponibles ?', 'Les moyens de paiement réellement actifs sont affichés au moment de la commande. Informations à confirmer par ROOT history : [À COMPLÉTER].'],
  ['Comment demander un retour ou signaler un problème ?', 'Contactez ROOT history à [À COMPLÉTER] en indiquant votre numéro de commande et le motif. Les conditions et délais applicables sont précisés dans les conditions de vente après validation.'],
  ['Où trouver les ingrédients et allergènes ?', 'Consultez la fiche et l’étiquetage de chaque produit. Pour toute question sur un ingrédient, contactez-nous avant consommation : [À COMPLÉTER].'],
];

const FAQ = () => (
  <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-semibold text-[#4B2E05]">Questions fréquentes</h1>
    <p className="mt-3 text-gray-700">Les réponses entre crochets doivent être confirmées par ROOT history avant publication.</p>
    <div className="mt-8 space-y-4">
      {faqs.map(([question, answer]) => <details key={question} className="rounded-xl border bg-white p-5">
        <summary className="cursor-pointer text-lg font-semibold text-[#4B2E05]">{question}</summary>
        <p className="mt-3 leading-7 text-gray-700">{answer}</p>
      </details>)}
    </div>
  </article>
);

export default FAQ;
