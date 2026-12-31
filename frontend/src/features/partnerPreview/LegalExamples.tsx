import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { legalExampleLinks, type LegalExampleKind } from './legalExampleRoutes';

/**
 * Contenu de maquette uniquement : ne pas importer ces valeurs dans company.ts,
 * les métadonnées SEO, les formulaires, l'API ou les factures.
 * Les identifiants et le domaine réservés ci-dessous ne sont pas des contacts.
 */
const identity = {
  legalName: 'Société Exemple Terroir — entité fictive',
  legalForm: 'SARL — forme donnée à titre d’exemple',
  shareCapital: '10 000 DT — montant fictif',
  registration: 'RCS-EXEMPLE-0000',
  taxNumber: 'FISCAL-EXEMPLE-0000',
  address: 'Rue Imaginaire, Ville Exemple, Tunisie',
  email: 'contact@root-history.example',
  privacyEmail: 'confidentialite@root-history.example',
  phone: '+216 00 000 000 — numéro fictif',
  site: 'https://boutique.root-history.example',
  hosting: 'Hébergeur Exemple — société fictive',
} as const;

type Section = { title: string; content: ReactNode };
type ExampleDocument = { title: string; sections: Section[] };

const deliveryFees = (
  <>
    <p>Pour cette maquette, les réglages confirmés sont : livraison standard à <strong>5,000 DT</strong>, gratuite dès <strong>25,000 DT</strong>, et réglage express à <strong>10,000 DT</strong>.</p>
    <p className="mt-3">Le paiement actuel ne propose que la livraison standard : le seuil s’applique au montant après réduction ; si ce montant vaut zéro, la livraison vaut également zéro. L’express n’est pas sélectionnable et ses conditions, notamment l’application du seuil, restent à définir.</p>
  </>
);

const returnExample = (
  <p>Exemple de rédaction : pour signaler un problème, le client transmet la référence de commande et la description du problème au service concerné ; le vendeur examine la demande et communique les étapes possibles. Les délais, frais, adresse, exceptions éventuelles et modalités de remboursement restent à définir et à faire valider. Cette trame ne limite aucun droit applicable.</p>
);

const documents: Record<LegalExampleKind, ExampleDocument> = {
  legal: {
    title: 'Mentions légales — exemple',
    sections: [
      {
        title: 'Identité de l’éditeur fictif',
        content: <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-[13rem_1fr]">
          <dt>Raison sociale</dt><dd>{identity.legalName}</dd>
          <dt>Forme juridique</dt><dd>{identity.legalForm}</dd>
          <dt>Capital</dt><dd>{identity.shareCapital}</dd>
          <dt>Registre</dt><dd>{identity.registration}</dd>
          <dt>Identifiant fiscal</dt><dd>{identity.taxNumber}</dd>
          <dt>Siège fictif</dt><dd>{identity.address}</dd>
        </dl>,
      },
      {
        title: 'Contacts et domaine fictifs',
        content: <dl className="grid gap-x-5 gap-y-2 break-words sm:grid-cols-[13rem_1fr]">
          <dt>Adresse e-mail</dt><dd>{identity.email}</dd>
          <dt>Téléphone</dt><dd>{identity.phone}</dd>
          <dt>Domaine d’exemple</dt><dd>{identity.site}</dd>
          <dt>Hébergeur fictif</dt><dd>{identity.hosting}</dd>
        </dl>,
      },
      { title: 'Avant publication', content: <p>Remplacer ces exemples par l’identité, les coordonnées, le domaine et les mentions réellement vérifiés. Les droits sur les contenus et les coordonnées contractuelles de l’hébergeur doivent aussi être confirmés.</p> },
    ],
  },
  privacy: {
    title: 'Confidentialité — exemple',
    sections: [
      { title: 'Responsable et contact fictifs', content: <p>Exemple : {identity.legalName}, {identity.address}. Contact fictif pour les données : {identity.privacyEmail}.</p> },
      { title: 'Données et usages — trame à compléter', content: <p>Exemple : les coordonnées et le contenu d’une commande peuvent servir à son traitement ; les messages peuvent servir à répondre aux demandes. Les données réellement collectées, leurs finalités, bases légales et durées de conservation doivent être recensées et validées.</p> },
      { title: 'Prestataires, transferts et droits', content: <p>Identifier les destinataires et sous-traitants réellement utilisés, les éventuels transferts et les modalités d’exercice des droits. Vérifier les obligations applicables avant toute publication.</p> },
      { title: 'Cookies et choix', content: <p>Établir un inventaire vérifié des cookies et stockages, leurs durées et les choix proposés. Une politique fictive ne remplace pas le contrôle du fonctionnement réel.</p> },
    ],
  },
  terms: {
    title: 'Conditions générales de vente — exemple',
    sections: [
      { title: 'Vendeur fictif', content: <p>Exemple : {identity.legalName}, {identity.legalForm}, {identity.address}, {identity.registration}.</p> },
      { title: 'Produits, commande et paiement', content: <p>Exemple de trame : le client consulte les caractéristiques et le prix avant de confirmer sa commande. Les taxes, moyens de paiement, étapes contractuelles et conditions effectivement applicables restent à vérifier et à compléter.</p> },
      { title: 'Livraison : état des réglages', content: deliveryFees },
      { title: 'Réclamations et retours — trame fictive', content: returnExample },
      { title: 'Droit applicable et litiges', content: <p>Le droit applicable, les recours et les éventuelles mentions obligatoires doivent être déterminés avec un conseil compétent selon l’activité et la clientèle. Aucune clause de cette maquette n’est validée.</p> },
    ],
  },
  faq: {
    title: 'Questions fréquentes — exemple',
    sections: [
      { title: 'Comment passer commande ?', content: <p>Exemple de réponse : consulter les produits, vérifier le panier et les coordonnées, puis suivre les étapes affichées. Les parcours réels et leurs conditions restent à vérifier séparément.</p> },
      { title: 'Quels frais de livraison sont prévus ?', content: deliveryFees },
      { title: 'Comment signaler un problème ?', content: returnExample },
      { title: 'Quelles zones et quels délais ?', content: <p>Exemple de réponse : les zones desservies, délais et modalités sont à définir avant publication ; aucune durée ni couverture géographique n’est promise dans cette maquette.</p> },
    ],
  },
  delivery: {
    title: 'Livraison et retours — exemple',
    sections: [
      { title: 'Zones et délais — trame fictive', content: <p>Exemple de rédaction : les zones desservies et les modalités de livraison sont précisées avant la commande. Zones, transporteurs et délais restent à définir et ne constituent pas ici un engagement.</p> },
      { title: 'Frais : état des réglages', content: deliveryFees },
      { title: 'Réclamations et retours — trame fictive', content: returnExample },
      { title: 'Contact fictif', content: <p>Exemple non fonctionnel : {identity.email}. L’adresse de retour et les coordonnées réelles restent à confirmer.</p> },
    ],
  },
};

const LegalExamples = ({ kind }: { kind: LegalExampleKind }) => {
  const document = documents[kind];
  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div role="note" className="rounded-xl border-2 border-amber-400 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
        <p className="font-bold">Aperçu fictif — ne pas publier</p>
        <p className="mt-1">L’identité, les contacts, le domaine et les textes de politique sont des exemples, pas des informations ou conditions réelles. Les contacts ne fonctionnent pas. Seuls les réglages de livraison indiqués comme confirmés reflètent la décision communiquée. Tout doit être vérifié et validé avant publication ; ces exemples ne servent ni aux factures ni aux métadonnées canoniques.</p>
      </div>
      <h1 className="mt-8 text-3xl font-semibold text-[#4B2E05]">{document.title}</h1>
      <p className="mt-3 text-sm text-gray-600">Maquette de travail, sans valeur contractuelle ni avis juridique.</p>
      <nav aria-label="Documents d’exemple" className="mt-6 flex flex-wrap gap-2">
        {legalExampleLinks.map((link) => <Link
          key={link.kind}
          to={link.path}
          aria-current={link.kind === kind ? 'page' : undefined}
          className={`rounded-full border px-3 py-2 text-sm font-semibold ${link.kind === kind ? 'border-[#357A32] bg-[#357A32] text-white' : 'border-gray-300 text-[#357A32] underline'}`}
        >{link.label}</Link>)}
      </nav>
      <div className="mt-8 space-y-5">
        {document.sections.map((section) => <section key={section.title} className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-semibold text-[#4B2E05]">{section.title}</h2>
          <div className="mt-3 leading-7 text-gray-700">{section.content}</div>
        </section>)}
      </div>
    </article>
  );
};

export default LegalExamples;
