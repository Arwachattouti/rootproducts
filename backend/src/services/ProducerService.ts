import { deleteRows, insertRow, selectOne, selectRows, updateRows, DatabaseError } from '../db/supabaseRest';
import { logger } from '../utils/logger';

/**
 * Producteurs partenaires.
 *
 * Le catalogue produit reste la source des prix, images et stocks : la table de
 * liaison ne contient que des identifiants. Aucune donnée commerciale n'est
 * recopiée ici.
 */

export interface ProducerInput {
  slug?: string;
  name: string;
  locality: string;
  specialty: string;
  history: string;
  season?: string | null;
  photoUrl?: string | null;
  photoAlt?: string | null;
  contactEmail?: string | null;
  contactPublic?: boolean;
  status?: 'draft' | 'published';
  displayOrder?: number;
}

const slugify = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);

export class ProducerError extends Error {
  constructor(message: string, public readonly statusCode: number, public readonly code: string) {
    super(message);
    this.name = 'ProducerError';
  }
}

const validate = (input: Partial<ProducerInput>, { requireAll }: { requireAll: boolean }) => {
  const errors: { field: string; message: string }[] = [];

  if (requireAll || input.name !== undefined) {
    if (!input.name || input.name.trim().length < 2) errors.push({ field: 'name', message: 'Le nom doit contenir au moins 2 caractères.' });
  }
  if (requireAll || input.locality !== undefined) {
    if (!input.locality || input.locality.trim().length < 2) errors.push({ field: 'locality', message: 'La localité est requise.' });
  }
  if (requireAll || input.specialty !== undefined) {
    if (!input.specialty || input.specialty.trim().length < 2) errors.push({ field: 'specialty', message: 'Le savoir-faire est requis.' });
  }
  if (requireAll || input.history !== undefined) {
    if (!input.history || input.history.trim().length < 20) errors.push({ field: 'history', message: 'L’histoire doit contenir au moins 20 caractères.' });
  }
  if (input.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail)) {
    errors.push({ field: 'contactEmail', message: 'Adresse e-mail de contact invalide.' });
  }
  if (input.photoUrl && !/^(https?:\/\/|\/images\/)/.test(input.photoUrl)) {
    errors.push({ field: 'photoUrl', message: 'La photo doit être une URL https ou un fichier de /images/.' });
  }
  if (input.status && !['draft', 'published'].includes(input.status)) {
    errors.push({ field: 'status', message: 'Statut invalide.' });
  }

  if (errors.length) {
    throw new ProducerError(errors[0].message, 400, 'INVALID_PRODUCER');
  }
  return errors;
};

/** Le contact n'est exposé que s'il a été explicitement rendu public. */
const forPublic = (producer: Record<string, any>) => ({
  ...producer,
  contactEmail: producer.contactPublic ? producer.contactEmail : null,
});

const attachProducts = async (producers: Record<string, any>[]): Promise<Record<string, any>[]> => {
  if (producers.length === 0) return [];
  const links = await selectRows('producer_products', { limit: 5000 });
  const byProducer = new Map<string, string[]>();
  for (const link of links) {
    const key = String(link.producerId);
    byProducer.set(key, [...(byProducer.get(key) || []), String(link.productId)]);
  }
  return producers.map((producer) => ({
    ...producer,
    productIds: byProducer.get(String(producer.id)) || [],
  }));
};

/** Annuaire public — producteurs publiés uniquement. */
export const listPublishedProducers = async (): Promise<Record<string, any>[]> => {
  const producers = await selectRows('producers', {
    filters: { status: 'published' },
    order: 'display_order.asc',
    limit: 200,
  });
  const withProducts = await attachProducts(producers);
  return withProducts.map(forPublic);
};

export const getPublishedProducerBySlug = async (slug: string): Promise<Record<string, any> | null> => {
  const producer = await selectOne('producers', { slug, status: 'published' });
  if (!producer) return null;
  const [withProducts] = await attachProducts([producer]);
  return forPublic(withProducts);
};

/** Rattachement produit → producteur (utilisé par la fiche produit). */
export const getProducerForProduct = async (productId: string): Promise<Record<string, any> | null> => {
  const link = await selectOne('producer_products', { productId }, 'producer_id');
  if (!link) return null;
  const producer = await selectOne('producers', { id: (link as any).producerId, status: 'published' });
  if (!producer) return null;
  return { id: producer.id, slug: producer.slug, name: producer.name, locality: producer.locality };
};

/** Vue admin : tout, publiés et brouillons. */
export const listAllProducers = async (): Promise<Record<string, any>[]> => {
  const producers = await selectRows('producers', { order: 'display_order.asc', limit: 500 });
  return attachProducts(producers);
};

export const getProducerById = async (id: string): Promise<Record<string, any> | null> => {
  const producer = await selectOne('producers', { id });
  if (!producer) return null;
  const [withProducts] = await attachProducts([producer]);
  return withProducts;
};

const normalize = (input: Partial<ProducerInput>, requireAll: boolean) => {
  validate(input, { requireAll });
  const payload: Record<string, any> = {};
  const assign = (key: string, value: any) => {
    if (value !== undefined) payload[key] = value;
  };
  assign('name', input.name?.trim());
  assign('locality', input.locality?.trim());
  assign('specialty', input.specialty?.trim());
  assign('history', input.history?.trim());
  assign('season', input.season?.trim() || null);
  assign('photoUrl', input.photoUrl?.trim() || null);
  assign('photoAlt', input.photoAlt?.trim() || null);
  assign('contactEmail', input.contactEmail?.trim().toLowerCase() || null);
  assign('contactPublic', input.contactPublic);
  assign('status', input.status);
  assign('displayOrder', input.displayOrder);

  // Un contact ne peut être "public" que s'il existe.
  if (payload.contactPublic === true && !payload.contactEmail) {
    throw new ProducerError('Renseignez un e-mail de contact avant de le rendre public.', 400, 'CONTACT_REQUIRED');
  }
  return payload;
};

const syncProducts = async (producerId: string, productIds?: string[]) => {
  if (productIds === undefined) return;
  const clean = [...new Set(productIds.filter(Boolean))];
  const existing = await selectRows('producer_products', { filters: { producerId }, limit: 500 });
  const existingIds = existing.map((row) => String(row.productId));

  for (const id of existingIds.filter((id) => !clean.includes(id))) {
    await deleteRows('producer_products', { producerId, productId: id });
  }
  for (const id of clean.filter((id) => !existingIds.includes(id))) {
    const product = await selectOne('products', { id }, 'id');
    if (!product) throw new ProducerError(`Produit inconnu : ${id}`, 400, 'UNKNOWN_PRODUCT');
    await insertRow('producer_products', { producerId, productId: id });
  }
};

export const createProducer = async (input: Partial<ProducerInput> & { productIds?: string[] }): Promise<Record<string, any> | null> => {
  const payload = normalize(input, true);
  const slug = slugify(input.slug || input.name || '');
  if (!slug) throw new ProducerError('Slug invalide.', 400, 'INVALID_SLUG');

  const existing = await selectOne('producers', { slug }, 'id');
  if (existing) throw new ProducerError('Ce slug est déjà utilisé par un autre producteur.', 409, 'DUPLICATE_SLUG');

  try {
    const producer = await insertRow('producers', { ...payload, slug });
    await syncProducts(String(producer.id), input.productIds);
    logger.info('Producer created', { producerId: producer.id, slug });
    return getProducerById(String(producer.id));
  } catch (error: any) {
    if (error instanceof DatabaseError && error.code === '23505') {
      throw new ProducerError('Ce slug est déjà utilisé par un autre producteur.', 409, 'DUPLICATE_SLUG');
    }
    throw error;
  }
};

export const updateProducer = async (id: string, input: Partial<ProducerInput> & { productIds?: string[] }): Promise<Record<string, any> | null> => {
  const current = await selectOne('producers', { id });
  if (!current) throw new ProducerError('Producteur introuvable.', 404, 'PRODUCER_NOT_FOUND');

  const payload = normalize(input, false);

  // Garde-fou : on ne peut pas rendre public un contact absent.
  if (payload.contactPublic === true && !(payload.contactEmail ?? current.contactEmail)) {
    throw new ProducerError('Renseignez un e-mail de contact avant de le rendre public.', 400, 'CONTACT_REQUIRED');
  }

  if (input.slug !== undefined) {
    const slug = slugify(input.slug);
    if (!slug) throw new ProducerError('Slug invalide.', 400, 'INVALID_SLUG');
    const clash = await selectOne('producers', { slug }, 'id');
    if (clash && String(clash.id) !== String(id)) {
      throw new ProducerError('Ce slug est déjà utilisé par un autre producteur.', 409, 'DUPLICATE_SLUG');
    }
    payload.slug = slug;
  }

  await updateRows('producers', { id }, payload);
  await syncProducts(String(id), input.productIds);
  return getProducerById(String(id));
};

/**
 * Rattacher un produit à un producteur depuis la fiche produit.
 *
 * Jusqu'ici le lien ne pouvait être créé que depuis le formulaire producteur :
 * un produit créé dans le catalogue n'apparaissait donc sur aucune fiche
 * producteur tant qu'on n'était pas retourné éditer celle-ci.
 *
 * `producerId` vide détache explicitement le produit de son producteur.
 * Un brouillon est accepté (le lien est posé, la fiche restera invisible au
 * public tant que le producteur n'est pas publié).
 */
export const setProducerForProduct = async (productId: string, producerId: string | null) => {
  const product = await selectOne('products', { id: productId }, 'id');
  if (!product) throw new ProducerError('Produit introuvable.', 404, 'PRODUCT_NOT_FOUND');

  const existing = await selectRows('producer_products', { filters: { productId }, limit: 10 });

  if (!producerId) {
    if (existing.length > 0) await deleteRows('producer_products', { productId });
    return { productId, producerIds: [] as string[] };
  }

  const producer = await selectOne('producers', { id: producerId }, 'id,status');
  if (!producer) throw new ProducerError('Producteur introuvable.', 404, 'PRODUCER_NOT_FOUND');

  // Un produit n'appartient qu'à un seul producteur (contrainte de la fiche produit).
  for (const link of existing) {
    if (String(link.producerId) !== String(producerId)) {
      await deleteRows('producer_products', { productId, producerId: String(link.producerId) });
    }
  }
  if (!existing.some((link) => String(link.producerId) === String(producerId))) {
    await insertRow('producer_products', { producerId: String(producerId), productId: String(productId) });
  }

  return { productId, producerIds: [String(producerId)], producerStatus: producer.status };
};

export const deleteProducer = async (id: string) => {
  const producer = await selectOne('producers', { id }, 'id');
  if (!producer) throw new ProducerError('Producteur introuvable.', 404, 'PRODUCER_NOT_FOUND');
  await deleteRows('producers', { id });
  return { id };
};
