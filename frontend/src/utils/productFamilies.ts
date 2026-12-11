/**
 * Familles de produits — SOURCE UNIQUE (P1-1, audit du 6 décembre 2026).
 *
 * Avant ce fichier, trois listes différentes vivaient dans le code :
 *  - l'en-tête (`Header.tsx`) qui envoyait « Céréales » vers la catégorie
 *    `grains`, « Produits de Saison » vers `saison` et « Divers » vers
 *    `divers` : trois valeurs qui n'existent dans AUCUN produit ;
 *  - la boutique (`Products.tsx`) qui utilisait ses propres libellés ;
 *  - l'accueil (`Home.tsx`) qui n'en montrait que trois, sans lien.
 *
 * Résultat : un client qui cliquait « Céréales » lisait « Aucun produit
 * trouvé » alors que cinq produits céréaliers existaient, et 10 produits sur
 * 17 n'étaient atteignables par aucune entrée de menu.
 *
 * Ce fichier couvre les 13 catégories réellement présentes en base, réparties
 * en 6 familles + « Toute la collection ». Toute évolution de catalogue se
 * fait ici, et nulle part ailleurs.
 */

export interface ProductFamily {
  /** Identifiant d'URL (`?category=epices`). */
  id: string;
  /** Libellé affiché. */
  label: string;
  /** Courte phrase de contexte (menu, accueil). */
  description: string;
  /**
   * Catégories réellement stockées dans `products.category`.
   * Tableau vide = pas de filtre (toute la collection).
   */
  categories: string[];
  /** Visuel de la carte d'accueil (facultatif). */
  image?: string;
}

export const PRODUCT_FAMILIES: ProductFamily[] = [
  {
    id: 'epices',
    label: 'Épices & condiments',
    description: 'Le cœur du goût tunisien',
    categories: ['condiments', 'sauce', 'poudre'],
    image:
      'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346464/1773321348111-019ce22f-ecd1-7213-afe7-dfb8db459960_t9hqds.png',
  },
  {
    id: 'huiles-miels',
    label: 'Huiles & miels',
    description: 'Or liquide et nectars du terroir',
    categories: ['huile', 'miel'],
    image:
      'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346475/1773321214479-019ce22d-ad82-736d-b149-e7d059e8beb5_xck8mt.png',
  },
  {
    id: 'douceurs',
    label: 'Douceurs & confitures',
    description: 'Plaisirs sucrés naturels',
    categories: ['confiture'],
    image:
      'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1773346371/1773322842509-019ce246-97b7-7756-b237-f69bce5891ca_wnofzl.png',
  },
  {
    id: 'cereales',
    label: 'Céréales & pâtes',
    description: 'Semoules, farines et pâtes artisanales',
    categories: ['graines', 'pâtes traditionnelles', 'produits céréaliers'],
  },
  {
    id: 'plantes',
    label: 'Plantes & infusions',
    description: 'Infusions, eaux florales et kits',
    categories: ['plantes aromatiques', 'kit'],
  },
  {
    id: 'fruits-secs',
    label: 'Fruits secs & saison',
    description: 'Récoltes du moment et fruits séchés',
    categories: ['fruits secs', 'produit de la saison'],
  },
];

/** Famille « tout le catalogue », utilisée par le menu et la boutique. */
export const ALL_PRODUCTS_FAMILY: ProductFamily = {
  id: 'all',
  label: 'Toute la collection',
  description: 'Découvrez l’ensemble de nos produits',
  categories: [],
};

/** Toutes les catégories connues, à plat (contrôle de complétude). */
export const ALL_CATEGORY_VALUES: string[] = PRODUCT_FAMILIES.flatMap(
  (family) => family.categories,
);

/** Retrouve une famille par son identifiant d'URL. */
export const findFamily = (id: string | null | undefined): ProductFamily | undefined =>
  id ? PRODUCT_FAMILIES.find((family) => family.id === id) : undefined;

/**
 * Lien vers la boutique filtrée. Passer par une fonction évite les trois
 * encodages différents qui existaient avant (`join('%2C')`, `join(',')`,
 * `?_=date`).
 */
export const familyHref = (family: Pick<ProductFamily, 'id'>): string =>
  family.id === 'all' ? '/products' : `/products?category=${encodeURIComponent(family.id)}`;

/** Le produit appartient-il à la famille ? */
export const productInFamily = (
  product: { category?: string | null },
  family: ProductFamily,
): boolean =>
  family.categories.length === 0 ||
  (typeof product.category === 'string' &&
    family.categories.includes(product.category.trim().toLowerCase()));

/**
 * Filtre par identifiant d'URL (`?category=epices`).
 * Tolère les anciennes URLs qui contenaient encore des catégories brutes
 * (`?category=condiments,sauce,poudre`) : elles continuent de fonctionner
 * au lieu d'afficher « aucun produit ».
 */
export const productsInFamilyId = <T extends { category?: string | null }>(
  products: T[],
  categoryId: string | null | undefined,
): T[] => {
  if (!categoryId) return products;

  const family = findFamily(categoryId);
  if (family) return products.filter((product) => productInFamily(product, family));

  // Ancienne URL : une ou plusieurs catégories brutes séparées par une virgule.
  const legacy = categoryId
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (legacy.length === 0) return products;
  return products.filter(
    (product) =>
      typeof product.category === 'string' &&
      legacy.includes(product.category.trim().toLowerCase()),
  );
};
