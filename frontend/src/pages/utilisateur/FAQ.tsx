import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { company, displayCompanyValue } from '../../config/company';

const DraftTodo = ({ children }: { children: React.ReactNode }) =>
  import.meta.env.DEV ? (
    <p className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      À faire avant publication : {children}
    </p>
  ) : null;

/**
 * Réponses rédigées à partir du comportement réel de la boutique.
 * Les éléments qui dépendent du propriétaire (zones, frais, délais) sont
 * lus depuis `config/company.ts` et ne sont affichés que s'ils sont renseignés.
 */
const buildFaqs = () => {
  const zones = displayCompanyValue(company.deliveryZones);
  const times = displayCompanyValue(company.deliveryTimes);
  const fees = displayCompanyValue(company.deliveryFees);
  const email = displayCompanyValue(company.contactEmail);

  return [
    {
      question: 'Comment passer commande ?',
      answer:
        'Ajoutez les produits au panier, choisissez le format souhaité, vérifiez les quantités, puis renseignez votre adresse de livraison. Le total, les frais de livraison et la réduction éventuelle sont affichés avant la confirmation.',
    },
    {
      question: 'Quels sont les modes de paiement ?',
      answer:
        'Le paiement à la livraison est disponible. Lorsque le paiement en ligne est activé, vous êtes redirigé vers le prestataire de paiement sécurisé : les données de carte ne transitent jamais par nos serveurs.',
    },
    {
      question: 'Quelles zones sont livrées ?',
      answer: zones
        ? `Nous livrons : ${zones}.`
        : 'La livraison est assurée en Tunisie. Les zones couvertes sont confirmées lors de la saisie de votre adresse.',
    },
    {
      question: 'Quels sont les frais et délais de livraison ?',
      answer:
        'Les frais de livraison exacts sont calculés selon votre adresse et affichés au moment du paiement, avant validation. La livraison est offerte au-delà d’un certain montant de panier.' +
        (times ? ` Délais indicatifs : ${times}.` : '') +
        (fees ? ` Frais : ${fees}.` : ''),
    },
    {
      question: 'Comment suivre ma commande ?',
      answer:
        'Une fois connecté, ouvrez « Mon espace » puis l’onglet des commandes : chaque commande affiche son statut (en attente, confirmée, expédiée, livrée) et son détail.',
    },
    {
      question: 'Comment demander un retour ou signaler un problème ?',
      answer:
        'Si un produit arrive endommagé ou ne correspond pas à votre commande, signalez-le avec votre numéro de commande : nous proposons un remplacement ou un remboursement après vérification.' +
        (email ? ` Contact : ${email}.` : ' Utilisez le formulaire de contact.'),
    },
    {
      question: 'Où trouver les ingrédients et allergènes ?',
      answer:
        'Les ingrédients, l’origine et les informations de conservation figurent sur la fiche de chaque produit lorsqu’ils sont disponibles. En cas de doute ou d’allergie, contactez-nous avant de consommer.',
    },
  ];
};

const FAQ = () => {
  const faqs = buildFaqs();

  return (
    <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Helmet>
        <title>Questions fréquentes | {company.brandName}</title>
        <meta name="description" content="Commande, paiement, livraison, suivi et retours : les réponses aux questions les plus fréquentes." />
      </Helmet>
      <h1 className="text-3xl font-semibold text-[#4B2E05]">Questions fréquentes</h1>
      <p className="mt-3 text-gray-700">
        Commande, paiement, livraison et retours : l’essentiel en quelques lignes.
        Vous ne trouvez pas votre réponse ?{' '}
        <Link className="font-semibold text-[#357A32] underline" to="/contact">Écrivez-nous</Link>.
      </p>
      <div className="mt-8 space-y-4">
        {faqs.map(({ question, answer }) => (
          <details key={question} className="rounded-xl border bg-white p-5">
            <summary className="cursor-pointer text-lg font-semibold text-[#4B2E05]">{question}</summary>
            <p className="mt-3 leading-7 text-gray-700">{answer}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-sm text-gray-600">
        Voir aussi les{' '}
        <Link className="underline" to="/conditions-generales-de-vente">conditions générales de vente</Link>,{' '}
        <Link className="underline" to="/livraison-retours">la livraison et les retours</Link> et{' '}
        <Link className="underline" to="/privacy">la politique de confidentialité</Link>.
      </p>
      <DraftTodo>confirmer zones, frais et délais de livraison.</DraftTodo>
    </article>
  );
};

export default FAQ;
