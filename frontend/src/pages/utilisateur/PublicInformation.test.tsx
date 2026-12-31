import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Footer from '../../components/Footer';
import { company } from '../../config/company';
import About from './About';
import Contact from './Contact';

vi.mock('../../state/apiService', () => ({
  useSendMessageMutation: () => [vi.fn()],
  useGetProductsQuery: () => ({ data: [], isLoading: false }),
}));
vi.mock('../../components/MapView', () => ({ default: () => <div>Carte des origines</div> }));

const details = company as unknown as { address: string; contactEmail: string; contactPhone: string };
const original = { address: details.address, contactEmail: details.contactEmail, contactPhone: details.contactPhone };

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => {
  Object.assign(details, original);
  cleanup();
  vi.restoreAllMocks();
});

describe('informations publiques non confirmées', () => {
  it('masque les coordonnées absentes dans le pied de page et la page contact', () => {
    const { container } = render(<MemoryRouter><Footer /><Contact /></MemoryRouter>);
    expect(container.textContent).not.toMatch(/\[À COMPLÉTER\]/i);
    expect(container.textContent).not.toMatch(/24\s*[-–/]?\s*48\s*h|réponse sous 24/i);
    expect(screen.getByRole('link', { name: 'Nous contacter' }).getAttribute('href')).toBe('/contact');
    expect(screen.getByRole('button', { name: 'Envoyer le message' })).toBeTruthy();
    expect(screen.queryByText('Ligne Directe')).toBeNull();
  });

  it('affiche et relie les coordonnées lorsqu’elles sont renseignées', () => {
    details.address = 'Adresse fictive';
    details.contactEmail = 'exemple@exemple.invalid';
    details.contactPhone = '00 000 000';
    render(<MemoryRouter><Footer /><Contact /></MemoryRouter>);
    const mailLinks = screen.getAllByRole('link', { name: /exemple@exemple\.invalid/ });
    expect(mailLinks.every((link) => link.getAttribute('href') === 'mailto:exemple@exemple.invalid')).toBe(true);
    expect(screen.getByRole('link', { name: /Ligne Directe/ }).getAttribute('href')).toBe('tel:00000000');
    expect(screen.getByText('Adresse : Adresse fictive')).toBeTruthy();
  });

  it('ne présente pas des statistiques et délais éditoriaux sans source', () => {
    const { container } = render(<MemoryRouter><About /></MemoryRouter>);
    expect(container.textContent).not.toMatch(/35\+|50\+|100\s*%|24\s*h/);
    expect(screen.getByRole('heading', { name: 'Nos Racines' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nos Origines' })).toBeTruthy();
  });
});
