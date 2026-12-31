import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PartnerDemoProvider } from './PartnerDemoContext';
import PartnerApplication from '../../pages/utilisateur/PartnerApplication';
import PartnerApplicationsPreview from '../../pages/admin/PartnerApplicationsPreview';
import ProducerPortalPreview from '../../pages/utilisateur/ProducerPortalPreview';
import Partenaires from '../../pages/utilisateur/Partenaires';

const state = vi.hoisted(() => ({ preview: true }));
vi.mock('./sandbox', () => ({ isIsolatedPreview: () => state.preview }));

const renderDemo = (initial = '/partenaires/candidature') => render(
  <HelmetProvider><MemoryRouter initialEntries={[initial]}><PartnerDemoProvider><Routes>
    <Route path="/partenaires" element={<Partenaires />} />
    <Route path="/partenaires/candidature" element={<PartnerApplication />} />
    <Route path="/apercu/candidatures" element={<PartnerApplicationsPreview />} />
    <Route path="/producteur" element={<ProducerPortalPreview />} />
  </Routes></PartnerDemoProvider></MemoryRouter></HelmetProvider>,
);

beforeEach(() => { state.preview = true; vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('parcours partenaire simulé', () => {
  it('n’affiche aucune condition commerciale inventée dans la simulation ou hors aperçu', () => {
    const { unmount } = renderDemo('/partenaires');
    expect(screen.getByText(/conditions commerciales ne sont pas encore publiées/i)).toBeTruthy();
    expect(screen.getByText('Commission et assiette')).toBeTruthy();
    expect(screen.queryByText(/15 % du montant encaissé/i)).toBeNull();
    expect(screen.queryByText(/10e jour ouvré/i)).toBeNull();
    unmount();
    state.preview = false;
    renderDemo('/partenaires');
    expect(screen.getByText(/conditions commerciales ne sont pas encore publiées/i)).toBeTruthy();
    expect(screen.queryByText(/15 % du montant encaissé/i)).toBeNull();
  });

  it('ne collecte pas de candidatures hors de la simulation', () => {
    state.preview = false;
    renderDemo();
    expect(screen.getByRole('heading', { name: 'Candidatures en préparation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Simuler l’envoi' })).toBeNull();
    expect(screen.queryByLabelText(/Matricule fiscal/)).toBeNull();
  });

  it('simule une candidature, sa checklist et son approbation sans envoyer de fichier ni d’e-mail', async () => {
    const user = userEvent.setup();
    renderDemo();
    expect(screen.getByRole('link', { name: /Voir les informations sur les conditions/ }).getAttribute('target')).toBe('_blank');
    await user.click(screen.getByRole('button', { name: 'Remplir avec un exemple fictif' }));
    await user.click(screen.getByRole('checkbox', { name: /Je comprends/ }));
    await user.click(screen.getByRole('button', { name: 'Simuler l’envoi' }));
    expect(screen.getByRole('heading', { name: 'Candidature simulée' })).toBeTruthy();
    expect(screen.getByText(/Aucun dossier ni e-mail réel/)).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Voir le suivi admin simulé' }));
    const detail = screen.getByRole('region', { name: 'Détail de la candidature' });
    expect(within(detail).getByRole('heading', { name: 'Coopérative fictive' })).toBeTruthy();
    await user.click(within(detail).getByRole('button', { name: 'Approuver' }));
    expect(within(detail).getByRole('alert').textContent).toMatch(/checklist/);
    await user.click(within(detail).getByRole('checkbox', { name: /Identité/ }));
    await user.click(within(detail).getByRole('checkbox', { name: /Exemples de produits/ }));
    await user.click(within(detail).getByRole('button', { name: 'Approuver' }));
    expect(within(detail).getByText(/Approbation simulée/)).toBeTruthy();
    expect(within(detail).getByText(/Approuvé/)).toBeTruthy();
  });

  it('refuse une photo trop volumineuse même après avoir prérempli un exemple', async () => {
    const user = userEvent.setup();
    renderDemo();
    await user.click(screen.getByRole('button', { name: 'Remplir avec un exemple fictif' }));
    await user.click(screen.getByRole('checkbox', { name: /Je comprends/ }));
    const image = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'trop-grand.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Photo \(simulation\)/), image);
    expect(screen.getByRole('alert').textContent).toMatch(/2 Mo maximum/);
    await user.click(screen.getByRole('button', { name: 'Simuler l’envoi' }));
    expect(screen.getByRole('alert').textContent).toMatch(/photo/);
    expect(screen.queryByRole('heading', { name: 'Candidature simulée' })).toBeNull();
  });

  it('ne conserve pas de candidature lorsque le champ leurre est rempli', async () => {
    const user = userEvent.setup();
    const { container } = renderDemo();
    await user.click(screen.getByRole('button', { name: 'Remplir avec un exemple fictif' }));
    fireEvent.change(container.querySelector('#partner-website')!, { target: { value: 'leurre' } });
    await user.click(screen.getByRole('checkbox', { name: /Je comprends/ }));
    await user.click(screen.getByRole('button', { name: 'Simuler l’envoi' }));
    await user.click(screen.getByRole('link', { name: 'Voir le suivi admin simulé' }));
    expect(screen.queryByRole('heading', { name: 'Coopérative fictive' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Coopérative fictive du terroir' })).toBeTruthy();
  });

  it('présente les deux modes de préparation, les reversements et un message fictif', async () => {
    const user = userEvent.setup();
    renderDemo('/producteur');
    const orderCard = screen.getByText('Sous-commandes à préparer').closest('article')!;
    const productCard = screen.getByText('Produits approuvés').closest('article')!;
    expect(within(orderCard).getByText('—')).toBeTruthy();
    expect(within(productCard).getByText('—')).toBeTruthy();
    expect(screen.queryByText(/Échéance\s*:/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Reversements' }));
    expect(screen.getByText('Aucun reversement dans cette simulation.')).toBeTruthy();
    expect(screen.queryByText('15.000 DT')).toBeNull();
    expect(screen.queryByText('85.000 DT')).toBeNull();
    expect(screen.getByText(/Aucun virement réel/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Messages' }));
    expect(screen.getByText('Message fictif')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'À préparer' }));
    const direct = screen.getByRole('heading', { name: 'COMMANDE-FICTIVE-001' }).closest('article')!;
    const root = screen.getByRole('heading', { name: 'COMMANDE-FICTIVE-002' }).closest('article')!;
    expect(within(direct).getByLabelText('Numéro de suivi (simulation)')).toBeTruthy();
    expect(within(root).queryByLabelText('Numéro de suivi (simulation)')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Guide pratique' }));
    expect(screen.getByRole('heading', { name: 'Si ROOT prend en charge la préparation' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Si vous expédiez directement' })).toBeTruthy();
  });

  it('refuse une photo produit fictive supérieure à deux mégaoctets', async () => {
    const user = userEvent.setup();
    renderDemo('/producteur');
    await user.click(screen.getByRole('button', { name: 'Mes produits' }));
    await user.click(screen.getByRole('button', { name: 'Nouveau produit' }));
    const file = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'trop-grand.jpg', { type: 'image/jpeg' });
    await user.upload(screen.getByLabelText(/Photo fictive/), file);
    expect(screen.getByRole('alert').textContent).toMatch(/2 Mo maximum/);
  });

  it('simule un produit soumis puis approuvé, sans publication réelle', async () => {
    const user = userEvent.setup();
    renderDemo('/producteur');
    await user.click(screen.getByRole('button', { name: 'Mes produits' }));
    await user.click(screen.getByRole('button', { name: 'Nouveau produit' }));
    const form = screen.getByRole('heading', { name: 'Brouillon produit' }).closest('form')!;
    await user.type(within(form).getByLabelText('Nom'), 'Huile fictive');
    await user.type(within(form).getByLabelText('Catégorie'), 'Huile');
    await user.type(within(form).getByLabelText('Description'), 'Produit fictif pour test');
    await user.type(within(form).getByLabelText('Prix (DT)'), '12');
    await user.type(within(form).getByLabelText('Origine'), 'Commune fictive');
    const file = new File(['fake'], 'fictif.png', { type: 'image/png' });
    await user.upload(within(form).getByLabelText(/Photo fictive/), file);
    await user.type(within(form).getByLabelText('Texte alternatif obligatoire'), 'Photo fictive d’huile');
    for (const label of ['Origine des matières premières', 'Numéro de lot', 'Date de fabrication ou récolte', 'Date limite ou DDM (si applicable)', 'Poids net ou contenance', 'Méthode de production', 'Ingrédients (si applicable)', 'Allergènes (si applicable)', 'Conditions de conservation', 'Labels ou certifications (facultatif)']) {
      expect(within(form).getByLabelText(label)).toBeTruthy();
    }
    await user.type(within(form).getByLabelText('Origine des matières premières'), 'Région fictive');
    await user.type(within(form).getByLabelText('Numéro de lot'), 'LOT-TEST-42');
    await user.type(within(form).getByLabelText('Allergènes (si applicable)'), 'Aucun déclaré');
    fireEvent.change(within(form).getByLabelText('Date de fabrication ou récolte'), { target: { value: '2026-03-12' } });
    await user.click(within(form).getByRole('button', { name: 'Enregistrer le brouillon' }));
    await user.click(screen.getByRole('button', { name: 'Modifier le brouillon' }));
    const reopened = screen.getByRole('heading', { name: 'Brouillon produit' }).closest('form')!;
    expect((within(reopened).getByLabelText('Numéro de lot') as HTMLInputElement).value).toBe('LOT-TEST-42');
    expect((within(reopened).getByLabelText('Date de fabrication ou récolte') as HTMLInputElement).value).toBe('2026-03-12');
    await user.click(within(reopened).getByRole('button', { name: 'Aperçu' }));
    expect(within(reopened).getByText('LOT-TEST-42')).toBeTruthy();
    await user.click(within(reopened).getByRole('button', { name: 'Soumettre à validation' }));
    expect(screen.getByText(/Produit soumis à validation dans la simulation/)).toBeTruthy();
    expect(screen.getByText(/En attente de validation/)).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Voir l’aperçu admin' }));
    await user.click(screen.getByRole('button', { name: /Contenus à valider/ }));
    const card = screen.getByRole('heading', { name: 'Huile fictive' }).closest('article')!;
    expect(within(card).getByText('LOT-TEST-42')).toBeTruthy();
    expect(within(card).getByText('Région fictive')).toBeTruthy();
    expect(within(card).getByText('Aucun déclaré')).toBeTruthy();
    await user.click(within(card).getByRole('button', { name: 'Approuver' }));
    expect(screen.queryByRole('heading', { name: 'Huile fictive' })).toBeNull();
    expect(screen.getByText(/aucun contenu n’est publié sur le site réel/i)).toBeTruthy();
  });
});
