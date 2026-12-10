/**
 * Formatage partagé des ateliers datés (rubrique « Ateliers & visites »).
 *
 * Règles :
 *  - les dates sont affichées en heure tunisienne, en français ;
 *  - un atelier sans date valide n'est jamais affiché comme à venir ;
 *  - un atelier passé ou complet reste consultable mais n'accepte plus de
 *    réservation (le formulaire est remplacé par un message clair) ;
 *  - aucun prix n'est inventé : un prix absent ou nul s'affiche « Gratuit ».
 */

export type WorkshopLike = {
  startsAt?: string | null;
  capacity?: number;
  seatsTaken?: number;
  seatsLeft?: number;
  status?: string;
};

const TZ = 'Africa/Tunis';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
});

/** « samedi 12 décembre 2026 à 09:30 » ou null si la date est invalide. */
export const formatWorkshopDate = (startsAt?: string | null): string | null => {
  if (!startsAt) return null;
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return null;
  const day = dateFormatter.format(date);
  const time = timeFormatter.format(date);
  return `${day} à ${time.replace(':', 'h')}`;
};

/** Version courte pour les cartes : « 12 déc. 2026 ». */
export const formatWorkshopDay = (startsAt?: string | null): string | null => {
  if (!startsAt) return null;
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};

export const isPast = (startsAt?: string | null, now: number = Date.now()): boolean => {
  if (!startsAt) return false;
  const time = new Date(startsAt).getTime();
  return Number.isFinite(time) ? time < now : false;
};

/** Places restantes : jamais négatives, jamais supérieures à la capacité. */
export const seatsLeft = (workshop: WorkshopLike): number => {
  const capacity = Math.max(Number(workshop.capacity) || 0, 0);
  if (typeof workshop.seatsLeft === 'number' && Number.isFinite(workshop.seatsLeft)) {
    return Math.min(Math.max(workshop.seatsLeft, 0), capacity);
  }
  const taken = Math.max(Number(workshop.seatsTaken) || 0, 0);
  return Math.max(capacity - taken, 0);
};

export const isFull = (workshop: WorkshopLike): boolean => seatsLeft(workshop) === 0;

/** Peut-on réserver ? Atelier publié, à venir, avec au moins une place. */
export const canBook = (workshop: WorkshopLike, now: number = Date.now()): boolean =>
  workshop.status === 'published' && !isPast(workshop.startsAt, now) && !isFull(workshop);

/** « 35 TND », « 12,5 TND » ou « Gratuit ». */
export const formatWorkshopPrice = (price?: number | string | null): string => {
  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0) return 'Gratuit';
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(value);
  return `${formatted} TND`;
};

/** « 2 h », « 1 h 30 », « 45 min ». */
export const formatDuration = (minutes?: number | null): string | null => {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) return null;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${String(rest).padStart(2, '0')}`;
};

/** Tri chronologique des ateliers à venir, puis des ateliers passés. */
export const sortWorkshops = <T extends WorkshopLike>(workshops: T[], now: number = Date.now()): T[] => {
  const time = (workshop: T) => {
    const value = workshop.startsAt ? new Date(workshop.startsAt).getTime() : Number.NaN;
    return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
  };
  return [...workshops].sort((a, b) => {
    const pastA = isPast(a.startsAt, now);
    const pastB = isPast(b.startsAt, now);
    if (pastA !== pastB) return pastA ? 1 : -1;
    return pastA ? time(b) - time(a) : time(a) - time(b);
  });
};
