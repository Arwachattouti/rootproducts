import { z } from 'zod';

// Les identifiants du catalogue Supabase sont textuels : UUID, anciens
// ObjectId et identifiants de variantes générés sont tous possibles.
const productIdentifierSchema = z.string().trim().min(1, 'Identifiant requis').max(255, 'Identifiant trop long');

const orderItemSchema = z.object({
  product: productIdentifierSchema,
  quantity: z.number()
    .int('La quantité doit être un nombre entier')
    .min(1, 'La quantité doit être au minimum 1')
    .max(1000, 'La quantité ne doit pas dépasser 1000'),
  variationId: productIdentifierSchema.optional(),
  // Anciens clients : ces champs sont acceptés mais jamais utilisés pour le
  // prix ou le contenu enregistré. La RPC relit le catalogue en base.
  price: z.number().nonnegative().optional(),
  name: z.string().max(255).optional(),
  image: z.string().max(2048).optional(),
});

const shippingAddressSchema = z.object({
  street: z.string().trim().min(5, 'La rue doit contenir au moins 5 caractères').max(100).optional(),
  // Compatibilité avec le formulaire déjà déployé avant la correction.
  address: z.string().trim().min(5, 'La rue doit contenir au moins 5 caractères').max(100).optional(),
  city: z.string().trim().min(2, 'La ville doit contenir au moins 2 caractères').max(50),
  postalCode: z.string().trim().regex(/^\d{4}$/, 'Le code postal doit contenir 4 chiffres'),
  country: z.string().trim().min(2, 'Le pays est invalide').max(50),
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email('Adresse e-mail invalide').max(254).optional(),
  phone: z.string().trim().min(6, 'Numéro de téléphone invalide').max(30).optional(),
}).strict().superRefine((value, context) => {
  if (!value.street && !value.address) {
    context.addIssue({ code: 'custom', path: ['street'], message: 'Adresse de livraison requise' });
  }
}).transform(({ address, ...value }) => ({ ...value, street: value.street || address! }));

export const createOrderSchema = z.object({
  items: z.array(orderItemSchema)
    .min(1, 'Au moins un produit est requis')
    .max(100, 'Trop de produits dans la commande'),
  shippingAddress: shippingAddressSchema,
  couponCode: z.string().trim().max(50, 'Code coupon invalide').optional(),
  // Toléré pour les anciens clients, recalculé exclusivement côté serveur.
  discountApplied: z.number().nonnegative('La réduction doit être positive').optional(),
  idempotencyKey: z.string().uuid('Clé idempotence invalide').optional(),
  // Les anciens clients peuvent reprendre une commande existante sans devis ;
  // une nouvelle commande exige ce montant, vérifié dans la transaction SQL.
  expectedTotalMillimes: z.number().int().min(0).max(999_999_999_999).optional(),
}).strict();

export const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const, {
    message: 'Statut de commande invalide'
  }),
  notes: z.string().max(500, 'Les notes ne doivent pas dépasser 500 caractères').optional(),
}).strict();

export const createReviewSchema = z.object({
  rating: z.number()
    .int('La note doit être un nombre entier')
    .min(1, 'La note doit être au minimum 1')
    .max(5, 'La note doit être au maximum 5'),
  comment: z.string()
    .min(10, "L'avis doit contenir au moins 10 caractères")
    .max(1000, "L'avis ne doit pas dépasser 1000 caractères"),
}).strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const validateCreateOrder = (data: unknown) => createOrderSchema.safeParse(data);
export const validateUpdateOrderStatus = (data: unknown) => updateOrderStatusSchema.safeParse(data);
export const validateCreateReview = (data: unknown) => createReviewSchema.safeParse(data);
