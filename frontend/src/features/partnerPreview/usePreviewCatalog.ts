import { useEffect, useState } from 'react';
import type { Product } from '../../types';

export interface PreviewCatalogData {
  data: Product[];
  fetchedAt: string;
  incomplete: boolean;
}

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

/** Défense côté interface : mêmes origines d'image que la politique de l'aperçu. */
export const isPreviewImage = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length > 2048 || value !== value.trim()) return false;
  if (/^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(value) &&
      !value.split('/').some((part) => part === '.' || part === '..')) return true;
  try {
    const url = new URL(value);
    return url.origin === 'https://res.cloudinary.com' && !url.username && !url.password && !url.search && !url.hash &&
      url.pathname.startsWith('/dxk2lvcjy/image/upload/') && /\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname);
  } catch {
    return false;
  }
};

export const readPreviewCatalog = (value: unknown): PreviewCatalogData => {
  const response = object(value);
  if (!response || !Array.isArray(response.data) || response.data.length > 1000 ||
      typeof response.fetchedAt !== 'string' || !Number.isFinite(Date.parse(response.fetchedAt)) ||
      typeof response.incomplete !== 'boolean') throw new Error('Réponse de catalogue invalide');
  const seen = new Set<string>();
  const data = response.data.map((value): Product => {
    const row = object(value);
    if (!row || row.isDemo !== false || typeof row._id !== 'string' || !row._id.trim() ||
        typeof row.name !== 'string' || !row.name.trim() || seen.has(row._id) ||
        !Array.isArray(row.images) || typeof row.category !== 'string' || typeof row.description !== 'string' ||
        typeof row.origin !== 'string' || !Array.isArray(row.ingredients) || !Array.isArray(row.benefits)) {
      throw new Error('Réponse de catalogue invalide');
    }
    seen.add(row._id);
    // Le serveur fournit une liste limitée de champs publics. Ne pas importer
    // d'avis, de coordonnées, de SKU ou d'identifiant utilisateur ici.
    return {
      _id: row._id,
      name: row.name,
      description: row.description,
      category: row.category,
      images: row.images.filter(isPreviewImage),
      origin: row.origin,
      ingredients: row.ingredients.filter((item): item is string => typeof item === 'string'),
      benefits: row.benefits.filter((item): item is string => typeof item === 'string'),
      price: typeof row.price === 'number' ? row.price : undefined,
      originalPrice: typeof row.originalPrice === 'number' ? row.originalPrice : undefined,
      countInStock: typeof row.countInStock === 'number' ? row.countInStock : undefined,
      variations: Array.isArray(row.variations) ? row.variations as Product['variations'] : undefined,
      weight: typeof row.weight === 'string' ? row.weight : undefined,
      brand: typeof row.brand === 'string' ? row.brand : undefined,
      rating: typeof row.rating === 'number' ? row.rating : 0,
      reviewCount: typeof row.reviewCount === 'number' ? row.reviewCount : 0,
      isDemo: false,
    };
  });
  return { data, fetchedAt: response.fetchedAt, incomplete: response.incomplete };
};

interface State {
  result?: PreviewCatalogData;
  isLoading: boolean;
  failed: boolean;
}

/** Charge uniquement la route interne autorisée en Preview ; aucune écriture. */
export const usePreviewCatalog = (enabled: boolean) => {
  const [state, setState] = useState<State>({ isLoading: enabled, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setState((current) => ({ ...current, isLoading: true, failed: false }));
    void fetch('/api/preview-catalog', {
      method: 'GET',
      // Les cookies de protection Vercel restent nécessaires sur l'aperçu ;
      // le serveur ne les transmet jamais à la boutique publique.
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('Catalogue indisponible');
      return readPreviewCatalog(await response.json());
    }).then((result) => {
      if (!controller.signal.aborted) setState({ result, isLoading: false, failed: false });
    }).catch(() => {
      if (!controller.signal.aborted) setState((current) => ({ ...current, isLoading: false, failed: true }));
    });
    return () => controller.abort();
  }, [enabled, attempt]);

  return { ...state, retry: () => setAttempt((value) => value + 1) };
};
