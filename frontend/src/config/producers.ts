/**
 * Registre éditorial des partenaires publiés — rubrique « Nos producteurs ».
 *
 * Ce fichier est la SEULE source des portraits publics. Il ne crée aucun
 * compte vendeur et ne donne aucun droit d'accès à l'administration :
 * un producteur publié ici ne peut ni se connecter, ni modifier le
 * catalogue. Les prix, images et stocks affichés sur son portrait sont
 * toujours lus depuis le catalogue réel (API produits), jamais recopiés ici.
 *
 * Pour publier un partenaire validé par ROOT history :
 *   1. Ajouter une entrée dans `publishedProducers` ci-dessous.
 *   2. `slug` : identifiant stable et partageable (URL /producteurs/:slug).
 *      Ne plus le modifier ensuite (liens Facebook/Instagram déjà diffusés).
 *   3. `productIds` : identifiants (UUID) des produits RÉELLEMENT associés,
 *      tels qu'ils existent dans le catalogue.
 *   4. `photo` : URL publique (Cloudinary) ou chemin local, avec `photoAlt`.
 *
 * Aucun partenaire n'est validé à ce jour : le registre est vide et
 * l'interface affiche un message de préparation. Les exemples de l'atelier
 * « Carnets de terroir » vivent séparément dans
 * frontend/src/features/atelier/producerNotebook.ts (localStorage local,
 * jamais publiés automatiquement).
 */

export interface Producer {
  /** Identifiant stable utilisé dans l'URL /producteurs/:slug */
  slug: string;
  /** Nom public du producteur, de la ferme ou du groupement */
  name: string;
  /** Localité publique (commune, gouvernorat) — jamais d'adresse précise */
  locality: string;
  /** Spécialité / savoir-faire principal */
  specialty: string;
  /** Histoire courte du partenaire */
  history: string;
  /** Saison de production, si pertinent */
  season?: string;
  /** Photo publique (URL ou chemin local), facultative */
  photo?: string;
  /** Texte alternatif de la photo (accessibilité) */
  photoAlt?: string;
  /** Identifiants des produits réels associés dans le catalogue */
  productIds: string[];
}

/**
 * Partenaires validés et publiés. Vide tant qu'aucun portrait n'est validé :
 * l'accueil, l'annuaire et les fiches produits affichent alors un état
 * de préparation (voir ProducersTeaser, Producteurs, PortraitProducteur).
 */
export const publishedProducers: Producer[] = [
  // Exemple de structure (à décommenter et compléter après validation) :
  // {
  //   slug: 'nom-du-producteur',
  //   name: 'Nom public',
  //   locality: 'Nefza, Béja',
  //   specialty: 'Apiculture familiale traditionnelle',
  //   history: '…',
  //   season: 'Printemps / été',
  //   photo: 'https://res.cloudinary.com/…/photo.webp',
  //   photoAlt: 'Portrait de …',
  //   productIds: ['uuid-du-produit-dans-le-catalogue'],
  // },
];

export const getProducerBySlug = (slug: string): Producer | undefined =>
  publishedProducers.find((producer) => producer.slug === slug);

export const getProducerByProductId = (productId: string): Producer | undefined =>
  publishedProducers.find((producer) => producer.productIds.includes(productId));

export const getFirstPublishedProducer = (): Producer | undefined =>
  publishedProducers[0];
