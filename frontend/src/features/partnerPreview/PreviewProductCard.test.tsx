import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreviewProductCard } from './PreviewProductCard';
import type { PreviewProduct } from './previewCatalog';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('photo locale du produit fictif', () => {
  it('affiche un fichier en mémoire et révoque son URL sans aucun téléversement', () => {
    const NativeURL = globalThis.URL;
    const create = vi.fn(() => 'blob:https://apercu.invalid/exemple');
    const revoke = vi.fn();
    vi.stubGlobal('URL', class extends NativeURL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    });
    const file = new File(['photo fictive'], 'exemple.jpg', { type: 'image/jpeg' });
    const product: PreviewProduct = {
      _id: 'exemple-fictif', name: 'Exemple de miel', description: 'Fiche fictive', category: 'miel',
      origin: 'Fictive', images: [], ingredients: [], benefits: [], variations: [], rating: 0, reviewCount: 0,
      previewSource: 'example', previewPhoto: file, previewPhotoAlt: 'Bocal fictif de miel', isDemo: true,
    };
    const network = vi.fn();
    vi.stubGlobal('fetch', network);
    const view = render(<PreviewProductCard product={product} />);
    expect(create).toHaveBeenCalledWith(file);
    expect(screen.getByRole('img', { name: 'Bocal fictif de miel' }).getAttribute('src')).toBe('blob:https://apercu.invalid/exemple');
    expect(network).not.toHaveBeenCalled();
    view.unmount();
    expect(revoke).toHaveBeenCalledWith('blob:https://apercu.invalid/exemple');
  });
});
