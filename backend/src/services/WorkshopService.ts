import { deleteRows, insertRow, selectOne, selectRows, updateRows, DatabaseError } from '../db/supabaseRest';
import { logger } from '../utils/logger';

/**
 * Ateliers datés et réservations.
 *
 * Règles appliquées :
 *  - un atelier « draft » n'est jamais visible publiquement ;
 *  - une réservation ne dépasse jamais les places restantes (garde-fou SQL
 *    + vérification applicative pour un message clair) ;
 *  - les réservations sont confirmées manuellement (aucun paiement en ligne).
 */

export interface WorkshopInput {
  slug?: string;
  title: string;
  summary?: string;
  description?: string;
  photoUrl?: string | null;
  photoAlt?: string | null;
  location: string;
  durationMinutes: number;
  price: number;
  startsAt: string;
  capacity: number;
  producerId?: string | null;
  status?: 'draft' | 'published' | 'cancelled';
}

export interface BookingInput {
  name: string;
  email: string;
  phone?: string;
  seats: number;
  message?: string;
}

export class WorkshopError extends Error {
  constructor(message: string, public readonly statusCode: number, public readonly code: string) {
    super(message);
    this.name = 'WorkshopError';
  }
}

const slugify = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);

const asNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const validateWorkshop = (input: Partial<WorkshopInput>, requireAll: boolean) => {
  if (requireAll || input.title !== undefined) {
    if (!input.title || input.title.trim().length < 3) throw new WorkshopError('Le titre doit contenir au moins 3 caractères.', 400, 'INVALID_WORKSHOP');
  }
  if (requireAll || input.location !== undefined) {
    if (!input.location || input.location.trim().length < 2) throw new WorkshopError('Le lieu est requis.', 400, 'INVALID_WORKSHOP');
  }
  if (requireAll || input.startsAt !== undefined) {
    const date = new Date(String(input.startsAt));
    if (Number.isNaN(date.getTime())) throw new WorkshopError('Date et heure invalides.', 400, 'INVALID_DATE');
  }
  if (requireAll || input.capacity !== undefined) {
    const capacity = asNumber(input.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      throw new WorkshopError('La capacité doit être un entier entre 1 et 500.', 400, 'INVALID_CAPACITY');
    }
  }
  if (input.durationMinutes !== undefined) {
    const duration = asNumber(input.durationMinutes);
    if (duration < 15 || duration > 1440) throw new WorkshopError('La durée doit être comprise entre 15 minutes et 24 heures.', 400, 'INVALID_DURATION');
  }
  if (input.price !== undefined) {
    if (asNumber(input.price) < 0) throw new WorkshopError('Le prix ne peut pas être négatif.', 400, 'INVALID_PRICE');
  }
  if (input.status && !['draft', 'published', 'cancelled'].includes(input.status)) {
    throw new WorkshopError('Statut invalide.', 400, 'INVALID_STATUS');
  }
  if (input.photoUrl && !/^(https?:\/\/|\/images\/)/.test(input.photoUrl)) {
    throw new WorkshopError('La photo doit être une URL https ou un fichier de /images/.', 400, 'INVALID_PHOTO');
  }
};

const seatsTaken = async (workshopId: string): Promise<number> => {
  const bookings = await selectRows('workshop_bookings', {
    filters: { workshopId, status: { operator: 'neq', value: 'cancelled' } },
    select: 'seats',
    limit: 2000,
  });
  return bookings.reduce((sum, booking) => sum + asNumber(booking.seats), 0);
};

const decorate = async (workshops: Record<string, any>[]): Promise<Record<string, any>[]> => {
  if (workshops.length === 0) return [];
  const producerIds = [...new Set(workshops.map((w) => w.producerId).filter(Boolean).map(String))];
  const producers = producerIds.length
    ? await selectRows('producers', { limit: 500, select: 'id,slug,name,locality,specialty' })
    : [];
  const producersById = new Map(producers.map((p) => [String(p.id), p]));

  const decorated = [];
  for (const workshop of workshops) {
    const taken = await seatsTaken(String(workshop.id));
    const capacity = asNumber(workshop.capacity);
    decorated.push({
      ...workshop,
      seatsTaken: taken,
      seatsLeft: Math.max(capacity - taken, 0),
      producer: workshop.producerId ? producersById.get(String(workshop.producerId)) || null : null,
    });
  }
  return decorated;
};

export const listPublishedWorkshops = async (): Promise<Record<string, any>[]> => {
  const workshops = await selectRows('workshops', {
    filters: { status: 'published' },
    order: 'starts_at.asc',
    limit: 200,
  });
  return decorate(workshops);
};

export const getPublishedWorkshopBySlug = async (slug: string): Promise<Record<string, any> | null> => {
  const workshop = await selectOne('workshops', { slug, status: 'published' });
  if (!workshop) return null;
  const [decorated] = await decorate([workshop]);
  return decorated;
};

export const listAllWorkshops = async (): Promise<Record<string, any>[]> => {
  const workshops = await selectRows('workshops', { order: 'starts_at.asc', limit: 500 });
  return decorate(workshops);
};

export const getWorkshopById = async (id: string): Promise<Record<string, any> | null> => {
  const workshop = await selectOne('workshops', { id });
  if (!workshop) return null;
  const [decorated] = await decorate([workshop]);
  return decorated;
};

const normalize = (input: Partial<WorkshopInput>) => {
  const payload: Record<string, any> = {};
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.summary !== undefined) payload.summary = input.summary.trim();
  if (input.description !== undefined) payload.description = input.description.trim();
  if (input.photoUrl !== undefined) payload.photoUrl = input.photoUrl?.trim() || null;
  if (input.photoAlt !== undefined) payload.photoAlt = input.photoAlt?.trim() || null;
  if (input.location !== undefined) payload.location = input.location.trim();
  if (input.durationMinutes !== undefined) payload.durationMinutes = asNumber(input.durationMinutes);
  if (input.price !== undefined) payload.price = asNumber(input.price);
  if (input.startsAt !== undefined) payload.startsAt = new Date(String(input.startsAt)).toISOString();
  if (input.capacity !== undefined) payload.capacity = asNumber(input.capacity);
  if (input.producerId !== undefined) payload.producerId = input.producerId || null;
  if (input.status !== undefined) payload.status = input.status;
  return payload;
};

export const createWorkshop = async (input: Partial<WorkshopInput>): Promise<Record<string, any> | null> => {
  validateWorkshop(input, true);
  const slug = slugify(input.slug || input.title || '');
  if (!slug) throw new WorkshopError('Slug invalide.', 400, 'INVALID_SLUG');
  if (await selectOne('workshops', { slug }, 'id')) {
    throw new WorkshopError('Ce slug est déjà utilisé par un autre atelier.', 409, 'DUPLICATE_SLUG');
  }
  if (input.producerId && !(await selectOne('producers', { id: input.producerId }, 'id'))) {
    throw new WorkshopError('Producteur introuvable.', 400, 'UNKNOWN_PRODUCER');
  }

  try {
    const workshop = await insertRow('workshops', { ...normalize(input), slug });
    logger.info('Workshop created', { workshopId: workshop.id, slug });
    return getWorkshopById(String(workshop.id));
  } catch (error: any) {
    if (error instanceof DatabaseError && error.code === '23505') {
      throw new WorkshopError('Ce slug est déjà utilisé par un autre atelier.', 409, 'DUPLICATE_SLUG');
    }
    throw error;
  }
};

export const updateWorkshop = async (id: string, input: Partial<WorkshopInput>): Promise<Record<string, any> | null> => {
  const current = await selectOne('workshops', { id });
  if (!current) throw new WorkshopError('Atelier introuvable.', 404, 'WORKSHOP_NOT_FOUND');
  validateWorkshop(input, false);

  const payload = normalize(input);
  if (input.slug !== undefined) {
    const slug = slugify(input.slug);
    if (!slug) throw new WorkshopError('Slug invalide.', 400, 'INVALID_SLUG');
    const clash = await selectOne('workshops', { slug }, 'id');
    if (clash && String(clash.id) !== String(id)) {
      throw new WorkshopError('Ce slug est déjà utilisé par un autre atelier.', 409, 'DUPLICATE_SLUG');
    }
    payload.slug = slug;
  }
  if (input.capacity !== undefined) {
    const taken = await seatsTaken(String(id));
    if (asNumber(input.capacity) < taken) {
      throw new WorkshopError(`Capacité insuffisante : ${taken} place(s) déjà réservée(s).`, 400, 'CAPACITY_BELOW_BOOKINGS');
    }
  }
  if (input.producerId && !(await selectOne('producers', { id: input.producerId }, 'id'))) {
    throw new WorkshopError('Producteur introuvable.', 400, 'UNKNOWN_PRODUCER');
  }

  await updateRows('workshops', { id }, payload);
  return getWorkshopById(String(id));
};

export const deleteWorkshop = async (id: string) => {
  if (!(await selectOne('workshops', { id }, 'id'))) {
    throw new WorkshopError('Atelier introuvable.', 404, 'WORKSHOP_NOT_FOUND');
  }
  await deleteRows('workshops', { id });
  return { id };
};

export const listBookings = async (workshopId?: string): Promise<Record<string, any>[]> => {
  const filters: Record<string, string> = workshopId ? { workshopId } : {};
  const bookings = await selectRows('workshop_bookings', { filters, order: 'created_at.desc', limit: 1000 });
  const workshops = await selectRows('workshops', { limit: 500, select: 'id,slug,title,starts_at,capacity,price' });
  const byId = new Map(workshops.map((w) => [String(w.id), w]));
  return bookings.map((booking) => ({
    ...booking,
    workshop: byId.get(String(booking.workshopId)) || null,
  }));
};

const validateBooking = (input: Partial<BookingInput>) => {
  if (!input.name || input.name.trim().length < 2) throw new WorkshopError('Votre nom est requis.', 400, 'INVALID_NAME');
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new WorkshopError('Adresse e-mail invalide.', 400, 'INVALID_EMAIL');
  const seats = asNumber(input.seats, 1);
  if (!Number.isInteger(seats) || seats < 1 || seats > 10) throw new WorkshopError('Nombre de places invalide (1 à 10).', 400, 'INVALID_SEATS');
};

/**
 * Réservation publique. Aucun paiement : la réservation est « pending »
 * jusqu'à confirmation par ROOT history.
 */
export const createBooking = async (slug: string, input: Partial<BookingInput>): Promise<Record<string, any>> => {
  validateBooking(input);
  const workshop = await selectOne('workshops', { slug });
  if (!workshop) throw new WorkshopError('Atelier introuvable.', 404, 'WORKSHOP_NOT_FOUND');
  if (workshop.status !== 'published') throw new WorkshopError('Cet atelier n’est pas ouvert à la réservation.', 400, 'WORKSHOP_NOT_OPEN');

  const start = new Date(String(workshop.startsAt)).getTime();
  if (Number.isFinite(start) && start < Date.now()) {
    throw new WorkshopError('Cet atelier est déjà passé.', 400, 'WORKSHOP_PAST');
  }

  const seats = asNumber(input.seats, 1);
  const taken = await seatsTaken(String(workshop.id));
  const left = Math.max(asNumber(workshop.capacity) - taken, 0);
  if (seats > left) {
    throw new WorkshopError(
      left === 0 ? 'Cet atelier est complet.' : `Il ne reste que ${left} place(s) disponible(s).`,
      409,
      'NOT_ENOUGH_SEATS',
    );
  }

  const booking = await insertRow('workshop_bookings', {
    workshopId: workshop.id,
    name: input.name!.trim(),
    email: input.email!.trim().toLowerCase(),
    phone: input.phone?.trim() || null,
    seats,
    message: input.message?.trim() || null,
    status: 'pending',
  });
  logger.info('Workshop booking created', { bookingId: booking.id, workshopId: workshop.id, seats });
  return { ...booking, workshop: { slug: workshop.slug, title: workshop.title, startsAt: workshop.startsAt } };
};

export const updateBookingStatus = async (id: string, status: string): Promise<Record<string, any>> => {
  if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
    throw new WorkshopError('Statut de réservation invalide.', 400, 'INVALID_STATUS');
  }
  const booking = await selectOne('workshop_bookings', { id });
  if (!booking) throw new WorkshopError('Réservation introuvable.', 404, 'BOOKING_NOT_FOUND');

  if (status !== 'cancelled' && booking.status === 'cancelled') {
    // Réactivation : on revérifie les places disponibles.
    const workshop = await selectOne('workshops', { id: booking.workshopId });
    if (!workshop) throw new WorkshopError('Atelier introuvable.', 404, 'WORKSHOP_NOT_FOUND');
    const taken = await seatsTaken(String(workshop.id));
    if (taken + asNumber(booking.seats) > asNumber(workshop.capacity)) {
      throw new WorkshopError('Plus assez de places pour réactiver cette réservation.', 409, 'NOT_ENOUGH_SEATS');
    }
  }

  await updateRows('workshop_bookings', { id }, { status });
  return { ...booking, status };
};
