/**
 * Proposition de travail, non contractuelle. Ces valeurs sont à modifier et
 * valider avec ROOT avant l'ouverture des candidatures ou des versements réels.
 */
export const partnerPolicyDraft = {
  commissionPercent: 15,
  preparationBusinessDays: 2,
  payoutBusinessDay: 10,
  claimCalendarDays: 7,
  responseBusinessDays: 5,
} as const;

export const proposedPartnerConditions: ReadonlyArray<readonly [string, string]> = [
  ['Commission et assiette', `${partnerPolicyDraft.commissionPercent} % du montant encaissé des produits après remises, hors livraison et taxes applicables.`],
  ['Frais éventuels', 'Aucun frais d’inscription ni abonnement. L’expédition directe est à la charge du producteur ; les frais d’une livraison organisée par ROOT sont indiqués au client. Tout autre frais nécessite un accord écrit préalable.'],
  ['Préparation', `Préparation sous ${partnerPolicyDraft.preparationBusinessDays} jours ouvrés après confirmation de la sous-commande, selon le mode convenu : remise à ROOT ou expédition directe.`],
  ['Reversement', `Reversement mensuel proposé au plus tard le ${partnerPolicyDraft.payoutBusinessDay}e jour ouvré du mois suivant, pour les commandes livrées et encaissées, après commission et remboursements ou ajustements convenus. Traitement fiscal à vérifier.`],
  ['Retours et réclamations', `Signalement demandé idéalement sous ${partnerPolicyDraft.claimCalendarDays} jours calendaires après réception ; cette indication ne limite aucun droit légal ni garantie applicable. La prise en charge est déterminée selon la cause et le transporteur, après échange.`],
  ['Délai de réponse à une candidature', `${partnerPolicyDraft.responseBusinessDays} jours ouvrés à compter de la réception du dossier complet, à titre indicatif.`],
];

/** Exemple pédagogique en millièmes, sans calcul comptable ni versement réel. */
export const examplePayout = () => {
  const grossMillimes = 100_000;
  const commissionMillimes = Math.round(grossMillimes * partnerPolicyDraft.commissionPercent / 100);
  return { grossMillimes, commissionMillimes, netMillimes: grossMillimes - commissionMillimes };
};

export const formatExampleAmount = (millimes: number) => `${(millimes / 1000).toFixed(3)} DT`;
