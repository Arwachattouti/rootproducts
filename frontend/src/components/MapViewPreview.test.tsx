import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MapView from './MapView';
import type { Product } from '../types';

const mocks = vi.hoisted(() => {
  const mapInstance = { remove: vi.fn() };
  const group = { clearLayers: vi.fn(), addTo: vi.fn() };
  group.addTo.mockReturnValue(group);
  const marker = { bindPopup: vi.fn(), addTo: vi.fn() };
  marker.bindPopup.mockReturnValue(marker);
  const popup = { setContent: vi.fn() };
  popup.setContent.mockReturnValue(popup);
  return {
    map: vi.fn(() => mapInstance),
    zoom: vi.fn(() => ({ addTo: vi.fn() })),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => group),
    marker: vi.fn(() => marker),
    popup: vi.fn(() => popup),
    setContent: popup.setContent,
    divIcon: vi.fn(() => ({})),
    point: vi.fn(() => ({})),
  };
});
vi.mock('leaflet', () => ({ default: {
  map: mocks.map,
  control: { zoom: mocks.zoom },
  tileLayer: mocks.tileLayer,
  layerGroup: mocks.layerGroup,
  marker: mocks.marker,
  popup: mocks.popup,
  divIcon: mocks.divIcon,
  point: mocks.point,
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('carte et simulation isolée', () => {
  it('indique son indisponibilité sans initialiser de tuiles externes', () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    render(<MapView products={[]} onProductClick={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toMatch(/Carte indisponible dans cet aperçu isolé/);
    expect(mocks.map).not.toHaveBeenCalled();
    expect(mocks.tileLayer).not.toHaveBeenCalled();
  });

  it('conserve l’initialisation de la carte hors aperçu', () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    render(<MapView products={[]} onProductClick={vi.fn()} />);
    expect(mocks.map).toHaveBeenCalledOnce();
    expect(mocks.tileLayer).toHaveBeenCalledWith('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', expect.anything());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('ne crée un marqueur que pour un produit localisé et branche son bouton', () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    const product: Product = {
      _id: 'p1', name: 'Produit test', description: 'Test', category: 'test', price: 4,
      images: [], countInStock: 1, origin: 'Tunis', ingredients: [], benefits: [], rating: 0, reviewCount: 0,
      location: { latitude: 36.8, longitude: 10.18 },
    };
    const onProductClick = vi.fn();
    render(<MapView products={[product, { ...product, _id: 'p2', location: undefined }]} onProductClick={onProductClick} />);
    expect(mocks.marker).toHaveBeenCalledOnce();
    expect(mocks.marker).toHaveBeenCalledWith([36.8, 10.18], expect.anything());
    const content = mocks.setContent.mock.calls[0][0] as HTMLElement;
    expect(content).toBeInstanceOf(HTMLElement);
    content.querySelector('button')?.click();
    expect(onProductClick).toHaveBeenCalledWith(product);
  });
});
