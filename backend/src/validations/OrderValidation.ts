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

// Validation pour l'adresse de livraison
/**
 * Adresse de livraison. Le frontend envoie `address`, l'API historique
 * attendait `street` : sans alias, toute commande était refusée. Les deux
 * clés sont acceptées, `street` étant normalisé pour la suite du traitement.
 */
const shippingAddressSchema = z.object({
  address: z.string().trim().min(5, 'L’adresse doit contenir au moins 5 caractères').max(100).optional(),
  street: z.string().trim().min(5, 'La rue doit contenir au moins 5 caractères').max(100).optional(),
  city: z.string().trim().min(2, 'La ville doit contenir au moins 2 caractères').max(50),
  postalCode: z.string().trim().regex(/^\d{4,5}$/, 'Le code postal doit contenir 4 ou 5 chiffres'),
  country: z.string().trim().min(2, 'Le pays est invalide').max(50).default('Tunisie'),
}).strict().refine((value) => Boolean(value.street || value.address), {
  message: 'L’adresse de livraison est requise',
  path: ['address'],
}).transform((value) => ({
  street: (value.street || value.address || '').trim(),
  city: value.city.trim(),
  postalCode: value.postalCode.trim(),
  country: value.country?.trim() || 'Tunisie',
}));

// Validation pour la création de commande
export const createOrderSchema = z.object({
  items: z.array(orderItemSchema)
    .min(1, 'Au moins un produit est requis')
    .max(100, 'Trop de produits dans la commande'),

  shippingAddress: shippingAddressSchema,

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
export const createReviewSchema = z.object({
  rating: z.number()
    .int('La note doit être un nombre entier')
    .min(1, 'La note doit être au minimum 1')
    .max(5, 'La note doit être au maximum 5'),
  comment: z.string()
    .min(10, 'L\'avis doit contenir au moins 10 caractères')
    .max(1000, 'L\'avis ne doit pas dépasser 1000 caractères'),
}).strict();

// Types TypeScript générés
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

// Fonctions de validation
export const validateCreateOrder = (data: unknown) => createOrderSchema.safeParse(data);
export const validateUpdateOrderStatus = (data: unknown) => updateOrderStatusSchema.safeParse(data);
export const validateCreateReview = (data: unknown) => createReviewSchema.safeParse(data);
