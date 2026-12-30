import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import Breadcrumbs from './Breadcrumbs';

afterEach(() => cleanup());

describe('fil d’Ariane des fiches produit', () => {
  it('renvoie à la boutique sans exposer l’identifiant technique', () => {
    render(<MemoryRouter initialEntries={['/product/produit-123']}><Breadcrumbs /></MemoryRouter>);
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Boutique' }).getAttribute('href')).toBe('/products');
    expect(within(breadcrumb).getByText('Produit').getAttribute('aria-current')).toBe('page');
    expect(within(breadcrumb).queryByText('produit-123')).toBeNull();
  });
});
