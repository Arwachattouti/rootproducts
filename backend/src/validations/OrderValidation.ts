import { z } from 'zod';
import mongoose from 'mongoose';

// Validation pour MongoDB ObjectId
const objectIdSchema = z.string()
  .regex(/^[0-9a-f]{24}$/i, 'ID produit invalide');

// Validation pour les items de commande
const orderItemSchema = z.object({
  product: objectIdSchema,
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
  image: z.string()
    .url('L\'URL de l\'image est invalide')
    .optional(),
  variationId: objectIdSchema.optional(),
});

// Validation pour l'adresse de livraison
const shippingAddressSchema = z.object({
  street: z.string()
    .min(5, 'La rue doit contenir au moins 5 caractères')
    .max(100, 'La rue ne doit pas dépasser 100 caractères'),
  city: z.string()
    .min(2, 'La ville doit contenir au moins 2 caractères')
    .max(50, 'La ville ne doit pas dépasser 50 caractères'),
  postalCode: z.string()
    .regex(/^\d{4}$/, 'Le code postal doit être 4 chiffres'),
  country: z.string()
    .min(2, 'Le pays est invalide')
    .max(50, 'Le pays est invalide'),
}).strict();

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
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'], {
    errorMap: () => ({ message: 'Statut de commande invalide' })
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
