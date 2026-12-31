import type { Product } from '../types';
import { isAvailableProductImage, PRODUCT_IMAGE_FALLBACK } from './ProductImage';
import { getProductStockStatus, readStockCount } from '../utils/stock';
import { getVariationPrice, hasValidProductVariations, readMoneyAmount } from '../utils/pricing';

export type MapProductStatus = 'available' | 'out_of_stock' | 'popular' | 'unknown';

/** Une origine sans coordonnées précises ne reçoit pas de position fictive. */
export const getProductCoordinates = (product: Product): [number, number] | null => {
  const latitude = product.location?.latitude;
  const longitude = product.location?.longitude;
  return typeof latitude === 'number' && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
    typeof longitude === 'number' && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
    ? [latitude, longitude]
    : null;
};

const nonnegativeNumber = (value: unknown): number | null => {
  if ((typeof value !== 'number' && typeof value !== 'string') || (typeof value === 'string' && !value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

export const getMapProductStatus = (product: Product): MapProductStatus => {
  const stockStatus = getProductStockStatus(product);
  if (stockStatus === 'available') {
    const rating = nonnegativeNumber(product.rating);
    const reviews = readStockCount(product.reviewCount);
    return rating !== null && rating >= 4.5 && rating <= 5 && reviews !== null && reviews >= 10 ? 'popular' : 'available';
  }
  return stockStatus;
};

const imageSource = (value: unknown): string => {
  if (!isAvailableProductImage(value)) return PRODUCT_IMAGE_FALLBACK;
  const image = value.trim();
  // Les chemins locaux et les URL HTTPS sont seuls autorisés. Pas d'URL avec
  // identifiants, de protocole actif ni de chemin ambigu commençant par « // ».
  if (/^\/(?!\/)/.test(image) && !/[\\\s]/.test(image)) return image;
  try {
    const parsed = new URL(image);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
  } catch { /* Repli local ci-dessous. */ }
  return PRODUCT_IMAGE_FALLBACK;
};

/**
 * Leaflet accepte un HTMLElement : toutes les données variables sont affectées
 * avec textContent / propriétés DOM, jamais interpolées dans du HTML exécutable.
 */
export const createMapProductPopup = (product: Product, onProductClick: (product: Product) => void): HTMLElement => {
  const container = document.createElement('div');
  container.className = 'w-[270px] overflow-hidden rounded-2xl bg-white text-gray-900';

  const image = document.createElement('img');
  image.className = 'h-36 w-full object-cover';
  image.alt = product.name || 'Produit';
  image.src = imageSource(product.images?.[0]);
  image.addEventListener('error', () => { image.src = PRODUCT_IMAGE_FALLBACK; }, { once: true });
  container.appendChild(image);

  const content = document.createElement('div');
  content.className = 'space-y-2 p-3';
  container.appendChild(content);
  const text = (tag: 'p' | 'h3' | 'span', value: string, classes: string): HTMLElement => {
    const node = document.createElement(tag);
    node.className = classes;
    node.textContent = value;
    return node;
  };
  content.appendChild(text('h3', product.name || 'Produit', 'text-base font-bold text-[#4B2E05]'));
  content.appendChild(text('p', typeof product.origin === 'string' && product.origin.trim() ? product.origin : 'Origine non renseignée', 'text-xs text-gray-600'));

  const status = getMapProductStatus(product);
  const statusLabel: Record<MapProductStatus, string> = {
    available: 'Disponible', out_of_stock: 'En rupture', popular: 'Populaire', unknown: 'Disponibilité non renseignée',
  };
  content.appendChild(text('p', statusLabel[status], 'text-xs font-semibold text-[#357A32]'));

  const variationsMalformed = !hasValidProductVariations(product.variations);
  const firstVariation = Array.isArray(product.variations) && !variationsMalformed ? product.variations[0] : undefined;
  const price = variationsMalformed ? null : firstVariation
    ? getVariationPrice(product.price, firstVariation.price) : readMoneyAmount(product.price);
  content.appendChild(text('p', price === null ? 'Prix non renseigné' : `${price.toFixed(3)} DT`, 'text-sm font-bold text-[#357A32]'));
  if (typeof product.description === 'string' && product.description.trim()) content.appendChild(text('p', product.description, 'line-clamp-2 text-xs text-gray-600'));
  if (typeof product.weight === 'string' && product.weight.trim()) content.appendChild(text('p', product.weight, 'text-xs text-gray-500'));

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'w-full rounded-full bg-[#4B2E05] px-3 py-2 text-xs font-semibold text-white hover:bg-[#357A32]';
  const hasId = Boolean(product._id || product.id);
  button.textContent = hasId ? 'Voir la fiche complète' : 'Fiche indisponible';
  button.disabled = !hasId;
  if (hasId) button.addEventListener('click', () => onProductClick(product));
  content.appendChild(button);
  return container;
};
