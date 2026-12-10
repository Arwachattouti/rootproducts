import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().min(3, "Le nom doit contenir au moins 3 caractères"),
  price: z.number().positive("Le prix doit être positif"),
  description: z.string().min(10, "La description doit contenir au moins 10 caractères"),
  images: z.array(z.string()).min(1, "Au moins une image est requise"),
  category: z.string().min(1, "La catégorie est requise"),
  countInStock: z.number().int().nonnegative().default(0),
  // Référence interne (facultative) : sans cette ligne, zod la supprimait en
  // silence et le SKU saisi dans le back-office n'était jamais enregistré.
  sku: z.string().trim().max(60).optional(),
  weight: z.string().optional(),
  ingredients: z.array(z.string()).optional(),
  benefits: z.array(z.string()).optional(),
  origin: z.string().optional(),
  location: z.object({
    latitude: z.number(),
    longitude: z.number(),
  }).optional(),
});

export const validateProduct = (data: any) => {
  return productSchema.safeParse(data);
};
