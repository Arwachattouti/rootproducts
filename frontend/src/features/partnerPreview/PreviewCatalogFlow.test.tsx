import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PartnerApplicationsPreview from '../../pages/admin/PartnerApplicationsPreview';
import ProducerPortalPreview from '../../pages/utilisateur/ProducerPortalPreview';
import Products from '../../pages/utilisateur/Products';
import { PartnerDemoProvider, usePartnerDemo } from './PartnerDemoContext';
import { emptyTraceability } from './traceability';
import { PreviewHomeProducts } from './PreviewHomeProducts';

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
  currentData: {
    data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0, hasNextPage: false, hasPreviousPage: false }, maxPrice: null,
  },
}));
vi.mock('../../state/apiService', () => ({
  useGetCatalogPageQuery: () => ({ currentData: mocks.currentData, isLoading: false, isFetching: false, refetch: mocks.refetch }),
}));
vi.mock('../../components/ProductCard', () => ({ default: ({ product }: { product: { name: string } }) => <article>{product.name}</article> }));

const response = (status = 200) => new Response(JSON.stringify({
  data: [{
    _id: 'fiche-publique-fictive', name: 'Miel existant de test', description: 'Description publique de test',
    category: 'miel', origin: 'Tunisie', price: 8.5, countInStock: 4, variations: [],
    images: ['/images/produits/laurier.jpg'], ingredients: [], benefits: [], isDemo: false,
  }],
  fetchedAt: '2026-12-30T12:00:00.000Z', incomplete: false,
}), { status, headers: { 'Content-Type': 'application/json' } });

let network: ReturnType<typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>>;
beforeEach(() => {
  vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
  network = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () => response());
  vi.stubGlobal('fetch', network);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const show = (path = '/producteur') => render(
  <HelmetProvider><MemoryRouter initialEntries={[path]}><PartnerDemoProvider>
    <nav aria-label="Navigation de test">
      <Link to="/producteur">Test producteur</Link>
      <Link to="/apercu/candidatures">Test admin</Link>
      <Link to="/products">Test catalogue</Link>
      <Link to="/">Test accueil</Link>
    </nav>
    <Routes>
      <Route path="/producteur" element={<ProducerPortalPreview />} />
      <Route path="/apercu/candidatures" element={<PartnerApplicationsPreview />} />
      <Route path="/products" element={<Products />} />
      <Route path="/" element={<PreviewHomeProducts />} />
    </Routes>
  </PartnerDemoProvider></MemoryRouter></HelmetProvider>,
);

describe('catalogue de l’aperçu et validation fictive', () => {
  it('affiche les fiches publiques et seulement les exemples approuvés, sans commande ni écriture', async () => {
    const actor = userEvent.setup();
    const view = show();
    await actor.click(screen.getByRole('button', { name: 'Mes produits' }));
    await actor.click(screen.getByRole('button', { name: 'Nouveau produit' }));
    const form = screen.getByRole('heading', { name: 'Brouillon produit' }).closest('form')!;
    await actor.type(within(form).getByLabelText('Nom'), 'Confiture fictive');
    await actor.type(within(form).getByLabelText('Catégorie'), 'miel');
    await actor.type(within(form).getByLabelText('Description'), 'Une fiche de démonstration');
    await actor.type(within(form).getByLabelText('Prix (DT)'), '12');
    await actor.type(within(form).getByLabelText('Origine'), 'Commune fictive');
    await actor.upload(within(form).getByLabelText(/Photo fictive/), new File(['fictif'], 'fictif.jpg', { type: 'image/jpeg' }));
    await actor.type(within(form).getByLabelText('Texte alternatif obligatoire'), 'Photo fictive');
    await actor.click(within(form).getByRole('button', { name: 'Enregistrer le brouillon' }));
    await actor.click(screen.getByRole('link', { name: 'Voir Nos produits' }));
    expect(await screen.findByRole('heading', { name: 'Miel existant de test' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Confiture fictive' })).toBeNull();

    await actor.click(screen.getByRole('link', { name: 'Test producteur' }));
    await actor.click(screen.getByRole('button', { name: 'Mes produits' }));
    await actor.click(screen.getByRole('button', { name: 'Modifier le brouillon' }));
    await actor.click(screen.getByRole('button', { name: 'Soumettre à validation' }));
    await actor.click(screen.getByRole('link', { name: 'Voir l’aperçu admin' }));
    await actor.click(screen.getByRole('button', { name: /Contenus à valider/ }));
    const review = screen.getByRole('heading', { name: 'Confiture fictive' }).closest('article')!;
    await actor.click(within(review).getByRole('button', { name: 'Approuver' }));
    expect(screen.getByRole('status').textContent).toMatch(/exemple ajouté.*aperçu seulement/i);
    await actor.click(screen.getByRole('link', { name: 'Voir Nos produits' }));

    const example = await screen.findByRole('heading', { name: 'Confiture fictive' });
    const exampleCard = example.closest('article')!;
    const realCard = (await screen.findByRole('heading', { name: 'Miel existant de test' })).closest('article')!;
    expect(within(exampleCard).getByText('Exemple fictif')).toBeTruthy();
    expect(within(realCard).getByText('Produit existant')).toBeTruthy();
    expect(within(exampleCard).queryByRole('button', { name: /panier|acheter/i })).toBeNull();
    expect(within(realCard).queryByRole('button', { name: /panier|acheter/i })).toBeNull();
    await actor.click(within(exampleCard).getByText('Voir la fiche'));
    expect(within(exampleCard).getByText(/photo reste dans cet onglet et n’est jamais envoyée/i)).toBeTruthy();

    await actor.click(screen.getByRole('link', { name: 'Test accueil' }));
    expect(await screen.findByRole('heading', { name: 'Miel existant de test' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Confiture fictive' })).toBeTruthy();
    expect(network.mock.calls.every(([url, options]) => url === '/api/preview-catalog' && options?.method === 'GET' && options.credentials === 'same-origin')).toBe(true);

    view.unmount();
    show('/products');
    expect(await screen.findByRole('heading', { name: 'Miel existant de test' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Confiture fictive' })).toBeNull();
  }, 20000);

  it('ne mélange jamais les exemples au catalogue hors aperçu', async () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    const SeedExample = () => {
      const { saveProduct } = usePartnerDemo();
      return <button onClick={() => saveProduct({
        id: 'fictif', name: 'Exemple à ne pas publier', category: 'miel', description: 'Fictif', price: '2', variations: '',
        stockOwner: 'root', stock: '', origin: 'Fictive', imageName: 'exemple.jpg', imageAlt: 'Fictif',
        traceability: emptyTraceability(), status: 'approved', refusalReason: '',
      })}>Simuler une approbation</button>;
    };
    render(<HelmetProvider><MemoryRouter initialEntries={['/products']}><PartnerDemoProvider>
      <SeedExample /><Products />
    </PartnerDemoProvider></MemoryRouter></HelmetProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'Simuler une approbation' }));
    expect(screen.queryByText('Exemple à ne pas publier')).toBeNull();
    expect(screen.queryByText('Exemple fictif')).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });

  it('signale une indisponibilité du catalogue public et permet de réessayer', async () => {
    network.mockResolvedValueOnce(response(503)).mockResolvedValueOnce(response());
    show('/products');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/impossible de charger les produits publics/i);
    expect(screen.getByRole('heading', { name: 'Catalogue public indisponible' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Aucun produit trouvé' })).toBeNull();
    await userEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: 'Miel existant de test' })).toBeTruthy();
  });
});
