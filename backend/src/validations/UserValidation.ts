import { z } from 'zod';

// Email regex pour tunisie + format courant
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Mot de passe: min 8 chars, 1 majuscule, 1 chiffre, 1 caractère spécial
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])(?=.{8,})/;

/**
 * Numéro de téléphone normalisé en chiffres (`216XXXXXXXX` ou `XXXXXXXX`).
 *
 * P0-1 (audit Phase 1) : l'inscription ne collectait aucun téléphone, alors que
 * `orders.customer_phone` était rempli depuis le compte. Pour une commande
 * payée à la livraison, le livreur n'avait donc personne à appeler.
 * On accepte les formes réellement saisies : `98 123 456`, `+216 98 123 456`,
 * `21698123456`, `098123456`, `(+216) 98-123-456`.
 */
const normalizeTunisianPhone = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s.\-()]/g, ''))
  .refine((value) => /^(\+?216)?0?[2-9]\d{7}$/.test(value), {
    message: 'Numéro tunisien invalide (exemple : 98 123 456)',
  })
  .transform((value) => {
    // On stocke toujours la forme internationale sans `+`, sans le 0 initial.
    const local = value.replace(/^\+/, '').replace(/^216/, '').replace(/^0/, '');
    return `216${local}`;
  });

// Validation pour l'enregistrement
export const registerSchema = z.object({
  firstName: z.string()
    .min(2, 'Le prénom doit contenir au moins 2 caractères')
    .max(50, 'Le prénom ne doit pas dépasser 50 caractères')
    .regex(/^[a-zA-ZÀ-ÿ\s'-]+$/, 'Le prénom contient des caractères invalides'),

  lastName: z.string()
    .min(2, 'Le nom doit contenir au moins 2 caractères')
    .max(50, 'Le nom ne doit pas dépasser 50 caractères')
    .regex(/^[a-zA-ZÀ-ÿ\s'-]+$/, 'Le nom contient des caractères invalides'),

  email: z.string()
    .email('Format d\'email invalide')
    .max(255, 'L\'email ne doit pas dépasser 255 caractères')
    .regex(EMAIL_REGEX, 'Format d\'email invalide')
    .toLowerCase()
    .trim(),

  // Obligatoire : c'est le seul moyen de joindre le client pour une livraison.
  phone: normalizeTunisianPhone,

  password: z.string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .max(128, 'Le mot de passe ne doit pas dépasser 128 caractères')
    .regex(
      PASSWORD_REGEX,
      'Le mot de passe doit contenir au moins 1 majuscule, 1 chiffre et 1 caractère spécial'
    ),
});

// Validation pour la connexion
export const loginSchema = z.object({
  email: z.string()
    .email('Format d\'email invalide')
    .toLowerCase()
    .trim(),

  password: z.string()
    .min(1, 'Le mot de passe est requis'),
});

// Validation pour la mise à jour du profil
export const updateProfileSchema = z.object({
  firstName: z.string()
    .min(2, 'Le prénom doit contenir au moins 2 caractères')
    .max(50, 'Le prénom ne doit pas dépasser 50 caractères')
    .regex(/^[a-zA-ZÀ-ÿ\s'-]+$/, 'Le prénom contient des caractères invalides')
    .optional(),

  lastName: z.string()
    .min(2, 'Le nom doit contenir au moins 2 caractères')
    .max(50, 'Le nom ne doit pas dépasser 50 caractères')
    .regex(/^[a-zA-ZÀ-ÿ\s'-]+$/, 'Le nom contient des caractères invalides')
    .optional(),

  email: z.string()
    .email('Format d\'email invalide')
    .max(255, 'L\'email ne doit pas dépasser 255 caractères')
    .toLowerCase()
    .trim()
    .optional(),

  phone: normalizeTunisianPhone
    .optional()
    .or(z.literal('')),

  password: z.string()
    .regex(
      PASSWORD_REGEX,
      'Le mot de passe doit contenir au moins 1 majuscule, 1 chiffre et 1 caractère spécial'
    )
    .optional()
    .or(z.literal('')),

  address: z.object({
    street: z.string()
      .min(5, 'La rue doit contenir au moins 5 caractères')
      .max(100, 'La rue ne doit pas dépasser 100 caractères')
      .optional(),

    city: z.string()
      .min(2, 'La ville doit contenir au moins 2 caractères')
      .max(50, 'La ville ne doit pas dépasser 50 caractères')
      .optional(),

    postalCode: z.string()
      .regex(/^\d{4}$/, 'Le code postal doit être composé de 4 chiffres')
      .optional(),

    country: z.string()
      .max(50, 'Le pays ne doit pas dépasser 50 caractères')
      .optional(),

    // P1-11 : le gouvernorat est obligatoire au tunnel (P0-2) et la liste est
    // fermée. Sans ce champ, l'adresse du compte ne pouvait jamais être
    // réutilisée : le tunnel redemandait le gouvernorat à chaque commande.
    governorate: z.string()
      .max(50, 'Le gouvernorat ne doit pas dépasser 50 caractères')
      .optional(),
  }).optional().or(z.object({})),
}).strict(); // Rejeter les propriétés supplémentaires

// Exporter les types TypeScript générés par Zod
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

// Fonction helper pour valider
export const validateRegister = (data: unknown) => registerSchema.safeParse(data);
export const validateLogin = (data: unknown) => loginSchema.safeParse(data);
export const validateUpdateProfile = (data: unknown) => updateProfileSchema.safeParse(data);
