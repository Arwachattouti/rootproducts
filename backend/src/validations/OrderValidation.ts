import { z } from 'zod';

/**
 * Identifiant produit.
 *
 * Les produits vivent dans Supabase et leur clé primaire est un `uuid` (ou un
 * texte libre issu des imports). L'ancienne validation n'acceptait que les
 * ObjectId MongoDB sur 24 caractères hexadécimaux : chaque commande réelle
 * était donc rejetée en 400 avant même d'atteindre la base.
 */
const productIdSchema = z.string()
  .trim()
  .min(1, 'ID produit manquant')
  .max(64, 'ID produit invalide')
  .regex(/^[A-Za-z0-9_-]+$/, 'ID produit invalide');

// Identifiant de variante : même format, facultatif.
const variationIdSchema = z.string().trim().min(1).max(64).optional();

// Validation pour les items de commande
const orderItemSchema = z.object({
  product: productIdSchema,
  quantity: z.number()
    .int('La quantité doit être un nombre entier')
    .min(1, 'La quantité doit être au minimum 1')
    .max(1000, 'La quantité ne doit pas dépasser 1000'),
  price: z.number()
    .positive('Le prix doit être positif')
    .max(999999, 'Le prix est invalide'),
  name: z.string()
    .min(1, 'Le nom du produit est requis')
    .max(255, 'Le nom du produit est trop long'),
  // Les images du catalogue sont tantôt des URL absolues, tantôt des chemins
  // locaux (`/images/...`) : exiger une URL absolue rejetait les commandes
  // contenant un produit importé.
  image: z.string().max(500).optional(),
  variationId: variationIdSchema,
});

/**
 * Numéro de téléphone tunisien.
 *
 * Le tunnel de commande demande ce numéro depuis toujours, mais il n'était
 * jamais transmis : pour une commande payée à la livraison, le livreur n'avait
 * aucun moyen d'appeler le client. On accepte les formes réellement saisies
 * (`98 123 456`, `+216 98 123 456`, `21698123456`, `098123456`) et on normalise
 * en chiffres pour le stockage.
 */
const tunisianPhoneSchema = z.string()
  .trim()
  .transform((value) => value.replace(/[\s.\-()]/g, ''))
  .refine((value) => /^(\+?216)?0?[2-9]\d{7}$/.test(value), {
    message: 'Numéro tunisien invalide (exemple : 98 123 456)',
  })
  .transform((value) => {
    const digits = value.replace(/^\+/, '').replace(/^216/, '').replace(/^0/, '');
    return `216${digits}`;
  });

/** Les 24 gouvernorats : la ville libre ne suffit pas à livrer par zone. */
const GOVERNORATES = [
  'Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Gabès', 'Gafsa', 'Jendouba',
  'Kairouan', 'Kasserine', 'Kébili', 'Le Kef', 'Mahdia', 'La Manouba',
  'Médenine', 'Monastir', 'Nabeul', 'Sfax', 'Sidi Bouzid', 'Siliana', 'Sousse',
  'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan',
] as const;

// Validation pour l'adresse de livraison
/**
 * Adresse de livraison. Le frontend envoie `address`, l'API historique
 * attendait `street` : sans alias, toute commande était refusée. Les deux
 * clés sont acceptées, `street` étant normalisé pour la suite du traitement.
 *
 * `governorate` est facultatif pour ne pas casser les commandes déjà
 * enregistrées ni les appels des anciennes versions du tunnel, mais il est
 * validé contre la liste réelle quand il est fourni.
 */
const shippingAddressSchema = z.object({
  address: z.string().trim().min(5, 'L’adresse doit contenir au moins 5 caractères').max(100).optional(),
  street: z.string().trim().min(5, 'La rue doit contenir au moins 5 caractères').max(100).optional(),
  city: z.string().trim().min(2, 'La ville doit contenir au moins 2 caractères').max(50),
  governorate: z.enum(GOVERNORATES, {
    message: 'Choisissez un gouvernorat de la liste',
  }).optional(),
  postalCode: z.string().trim().regex(/^\d{4,5}$/, 'Le code postal doit contenir 4 ou 5 chiffres'),
  country: z.string().trim().min(2, 'Le pays est invalide').max(50).default('Tunisie'),
}).strict().refine((value) => Boolean(value.street || value.address), {
  message: 'L’adresse de livraison est requise',
  path: ['address'],
}).transform((value) => ({
  street: (value.street || value.address || '').trim(),
  city: value.city.trim(),
  ...(value.governorate ? { governorate: value.governorate } : {}),
  postalCode: value.postalCode.trim(),
  country: value.country?.trim() || 'Tunisie',
}));

// Validation pour la création de commande
export const createOrderSchema = z.object({
  items: z.array(orderItemSchema)
    .min(1, 'Au moins un produit est requis')
    .max(100, 'Trop de produits dans la commande'),

  shippingAddress: shippingAddressSchema,

  // Destinataire réel de la livraison. Facultatif pour rester compatible avec
  // les appels existants : la RPC retombe alors sur le nom et le téléphone du
  // compte, puis échoue proprement s'ils manquent aussi.
  customerName: z.string()
    .trim()
    .min(2, 'Le nom du destinataire doit contenir au moins 2 caractères')
    .max(80, 'Le nom du destinataire est trop long')
    .optional(),

  customerPhone: tunisianPhoneSchema.optional(),

  // `standard` = 5 DT (offerts dès le seuil) ; `express` = tarif express.
  shippingMethod: z.enum(['standard', 'express']).optional(),

  couponCode: z.string()
    .max(50, 'Code coupon invalide')
    .optional()
    .or(z.literal('')),

  discountApplied: z.number()
    .nonnegative('La réduction doit être positive')
    .optional(),

  idempotencyKey: z.string()
    .uuid('Clé idempotence invalide')
    .optional(),
}).strict();

// Validation pour la mise à jour du statut
export const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const, {
    message: 'Statut de commande invalide'
  }),
  notes: z.string()
    .max(500, 'Les notes ne doivent pas dépasser 500 caractères')
    .optional(),
}).strict();

// Validation pour l'évaluation de produit
/**
 * Avis client (P0-4). La longueur minimale est celle de la contrainte SQL
 * (`char_length(comment) between 10 and 1000`) : plus de refus en base après
 * une validation passée.
 */
export const createReviewSchema = z.object({
  rating: z.number()
    .int('La note doit être un nombre entier')
    .min(1, 'La note doit être au minimum 1')
    .max(5, 'La note doit être au maximum 5'),
  comment: z.string()
    .trim()
    .min(10, 'L\'avis doit contenir au moins 10 caractères')
    .max(1000, 'L\'avis ne doit pas dépasser 1000 caractères'),
}).strict();

/**
 * Décision de modération. Un refus doit être motivé : c'est ce motif qui est
 * conservé et qui explique au client pourquoi son avis n'est pas publié.
 */
export const moderateReviewSchema = z.object({
  status: z.enum(['approved', 'rejected'], {
    message: 'Décision invalide : approuver ou refuser',
  }),
  rejectionReason: z.string().trim().max(500).optional(),
}).strict().refine(
  (value) => value.status === 'approved' || Boolean(value.rejectionReason?.trim()),
  { message: 'Le motif du refus est obligatoire', path: ['rejectionReason'] },
);

// Types TypeScript générés
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

// Fonctions de validation
export const validateCreateOrder = (data: unknown) => createOrderSchema.safeParse(data);
export const validateUpdateOrderStatus = (data: unknown) => updateOrderStatusSchema.safeParse(data);
export const validateCreateReview = (data: unknown) => createReviewSchema.safeParse(data);
export const validateModerateReview = (data: unknown) => moderateReviewSchema.safeParse(data);
