import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MapView from './MapView';

const mocks = vi.hoisted(() => {
  const mapInstance = { remove: vi.fn() };
  const group = { clearLayers: vi.fn(), addTo: vi.fn() };
  group.addTo.mockReturnValue(group);
  return {
    map: vi.fn(() => mapInstance),
    zoom: vi.fn(() => ({ addTo: vi.fn() })),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => group),
  };
});
vi.mock('leaflet', () => ({ default: {
  map: mocks.map,
  control: { zoom: mocks.zoom },
  tileLayer: mocks.tileLayer,
  layerGroup: mocks.layerGroup,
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
});
