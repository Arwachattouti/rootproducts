/**
 * Lecture limitée du catalogue déjà public, pour l'aperçu uniquement.
 *
 * Le projet de préproduction ne reçoit aucune clé Supabase et ne contacte
 * jamais la base directement. La destination est fixe, aucun cookie ni en-tête
 * de la requête entrante n'est transmis et seules les colonnes utiles à la
 * présentation sont conservées. Les produits masqués/démo restent exclus.
 */
const PUBLIC_CATALOG = 'https://rootproducts.vercel.app/api/products';
const PAGE_SIZE = 100;
const MAX_PAGES = 10; // L'API publique historique est elle-même limitée à 1 000 lignes.
const MAX_PAGE_BYTES = 2 * 1024 * 1024;
const CACHE_MS = 60_000;
const FETCH_TIMEOUT_MS = 8_000;

interface SafeVariation {
  _id: string;
  weight: string;
  price: number | null;
  originalPrice?: number;
  countInStock?: number;
}

export interface PreviewPublicProduct {
  _id: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  origin: string;
  ingredients: string[];
  benefits: string[];
  isDemo: false;
  price?: number;
  originalPrice?: number;
  countInStock?: number;
  weight?: string;
  brand?: string;
  variations?: SafeVariation[];
  rating?: number;
  reviewCount?: number;
}

export interface PreviewPublicCatalog {
  data: PreviewPublicProduct[];
  fetchedAt: string;
  incomplete: boolean;
}

type JsonObject = Record<string, unknown>;
const asObject = (value: unknown): JsonObject | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : null;

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const amount = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  const raw = typeof value === 'string' ? value.trim() : String(value);
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(raw)) return undefined;
  const result = Number(raw);
  return Number.isFinite(result) && result <= 999_999_999.999 ? result : undefined;
};

const stock = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return undefined;
  const result = Number(value);
  return Number.isSafeInteger(result) && result >= 0 && result <= 2_147_483_647 ? result : undefined;
};

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.slice(0, 20).map((item) => text(item, 300)).filter(Boolean) : [];

/** Images déjà publiques du compte existant ou fichiers statiques de la boutique. */
export const previewImageUrl = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > 2048 || value !== value.trim()) return null;
  if (/^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(value) &&
      !value.split('/').some((part) => part === '.' || part === '..')) return value;
  try {
    const url = new URL(value);
    if (url.origin !== 'https://res.cloudinary.com' || url.username || url.password || url.search || url.hash ||
        !url.pathname.startsWith('/dxk2lvcjy/image/upload/') ||
        !/\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
};

const safeVariations = (value: unknown, id: string): SafeVariation[] | undefined => {
  if (!Array.isArray(value) || value.length > 50) return undefined;
  const seen = new Set<string>();
  const result: SafeVariation[] = [];
  for (const [index, item] of value.entries()) {
    const entry = asObject(item);
    if (!entry) return undefined;
    const suppliedId = entry._id;
    const variationId = suppliedId == null || suppliedId === '' ? `${id}-variation-${index + 1}` : suppliedId;
    if (typeof variationId !== 'string' || !variationId.trim() || variationId !== variationId.trim() ||
        variationId.length > 255 || seen.has(variationId) ||
        (entry.weight != null && typeof entry.weight !== 'string')) return undefined;
    const currentPrice = entry.price == null ? null : amount(entry.price);
    // Une valeur incorrecte ne doit pas être remplacée par le prix du produit.
    if (currentPrice === undefined) return undefined;
    seen.add(variationId);
    result.push({
      _id: variationId,
      weight: text(entry.weight, 120),
      price: currentPrice,
      ...(amount(entry.originalPrice) !== undefined ? { originalPrice: amount(entry.originalPrice) } : {}),
      ...(stock(entry.countInStock) !== undefined ? { countInStock: stock(entry.countInStock) } : {}),
    });
  }
  return result;
};

/** Les champs privés, avis nominatifs, coordonnées et identifiants utilisateur ne sortent pas. */
export const sanitizePublicProduct = (value: unknown): PreviewPublicProduct | null => {
  const row = asObject(value);
  if (!row || row.isDemo !== false) return null;
  const id = typeof row._id === 'string' ? row._id : row.id;
  if (typeof id !== 'string' || !id.trim() || id !== id.trim() || id.length > 255 ||
      typeof row.name !== 'string' || !row.name.trim()) return null;
  const images = Array.isArray(row.images)
    ? row.images.slice(0, 10).map(previewImageUrl).filter((item): item is string => item !== null).slice(0, 3)
    : [];
  const price = amount(row.price);
  const originalPrice = amount(row.originalPrice);
  const countInStock = stock(row.countInStock);
  const variations = safeVariations(row.variations, id);
  const rating = typeof row.rating === 'number' && Number.isFinite(row.rating) && row.rating >= 0 && row.rating <= 5
    ? row.rating : undefined;
  const reviewCount = stock(row.reviewCount);
  return {
    _id: id,
    name: text(row.name, 300),
    description: text(row.description, 4000),
    category: text(row.category, 150),
    images,
    origin: text(row.origin, 200),
    ingredients: stringList(row.ingredients),
    benefits: stringList(row.benefits),
    isDemo: false,
    ...(price !== undefined ? { price } : {}),
    ...(originalPrice !== undefined ? { originalPrice } : {}),
    ...(countInStock !== undefined ? { countInStock } : {}),
    ...(variations !== undefined ? { variations } : {}),
    ...(text(row.weight, 120) ? { weight: text(row.weight, 120) } : {}),
    ...(text(row.brand, 200) ? { brand: text(row.brand, 200) } : {}),
    ...(rating !== undefined ? { rating } : {}),
    ...(reviewCount !== undefined ? { reviewCount } : {}),
  };
};

interface PublicPage {
  data: unknown[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

const readLimitedBody = async (response: Response): Promise<string> => {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PAGE_BYTES) throw new Error('Réponse trop volumineuse');
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
};

const readPage = async (page: number, signal: AbortSignal): Promise<PublicPage> => {
  const url = new URL(PUBLIC_CATALOG);
  url.searchParams.set('limit', String(PAGE_SIZE));
  url.searchParams.set('page', String(page));
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'omit',
    redirect: 'error',
    signal,
  });
  if (!response.ok) throw new Error('Catalogue public indisponible');
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_PAGE_BYTES) throw new Error('Réponse trop volumineuse');
  const body = await readLimitedBody(response);
  const parsed = asObject(JSON.parse(body));
  const pagination = asObject(parsed?.pagination);
  if (!parsed || !Array.isArray(parsed.data) || parsed.data.length > PAGE_SIZE || !pagination ||
      pagination.page !== page || pagination.limit !== PAGE_SIZE ||
      typeof pagination.total !== 'number' || !Number.isSafeInteger(pagination.total) || pagination.total < 0 ||
      typeof pagination.pages !== 'number' || !Number.isSafeInteger(pagination.pages) ||
      pagination.pages !== Math.ceil(pagination.total / PAGE_SIZE)) throw new Error('Réponse de catalogue invalide');
  return { data: parsed.data, pagination: pagination as unknown as PublicPage['pagination'] };
};

const loadCatalog = async (): Promise<PreviewPublicCatalog> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const first = await readPage(1, controller.signal);
    const pageCount = Math.min(MAX_PAGES, first.pagination.pages);
    const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      readPage(index + 2, controller.signal),
    ));
    const pages = [first, ...rest];
    if (pages.some(({ pagination, data }) => pagination.total !== first.pagination.total ||
        pagination.pages !== first.pagination.pages ||
        data.length !== Math.min(PAGE_SIZE, Math.max(0, pagination.total - (pagination.page - 1) * PAGE_SIZE)))) {
      throw new Error('Catalogue modifié pendant la lecture');
    }
    const rows = pages.flatMap((page) => page.data);
    const seen = new Set<string>();
    let incomplete = first.pagination.total >= PAGE_SIZE * MAX_PAGES;
    const products: PreviewPublicProduct[] = [];
    for (const row of rows) {
      const sanitized = sanitizePublicProduct(row);
      if (!sanitized || seen.has(sanitized._id)) {
        incomplete = true;
        continue;
      }
      seen.add(sanitized._id);
      products.push(sanitized);
    }
    return { data: products, fetchedAt: new Date().toISOString(), incomplete };
  } finally {
    clearTimeout(timeout);
    // Stopper aussi les pages encore en vol si une lecture a échoué.
    controller.abort();
  }
};

let cached: { until: number; catalog: PreviewPublicCatalog } | undefined;
let pending: Promise<PreviewPublicCatalog> | undefined;

/** Cache court et partage d'une lecture concurrente pour ménager la boutique. */
export const readPreviewCatalog = async (): Promise<PreviewPublicCatalog> => {
  if (cached && cached.until > Date.now()) return cached.catalog;
  if (!pending) {
    pending = loadCatalog().then((catalog) => {
      cached = { until: Date.now() + CACHE_MS, catalog };
      return catalog;
    }).finally(() => { pending = undefined; });
  }
  return pending;
};

/** Test uniquement : aucune donnée n'est écrite dans la base ou sur disque. */
export const resetPreviewCatalogCache = (): void => { cached = undefined; pending = undefined; };
