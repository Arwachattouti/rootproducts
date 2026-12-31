import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import AtelierProducteurs from './AtelierProducteurs';
import { NOTEBOOK_STORAGE_KEY } from '../../features/atelier/producerNotebook';

/**
 * Parcours UI réel de l'atelier (§7) : ajouter → modifier → recharger
 * (démontage + remontage du composant, localStorage conservé) → supprimer.
 */

const renderAtelier = () =>
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/atelier-producteurs']}>
        <AtelierProducteurs />
      </MemoryRouter>
    </HelmetProvider>,
  );

/** « Rechargement » réel : démontage complet du composant, puis nouveau montage
 *  en conservant le localStorage (l'état ne survit que via le stockage). */
const reloadAtelier = (previous: RenderResult) => {
  previous.unmount();
  return renderAtelier();
};

const openCard = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  const stored = JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]');
  const fiche = stored.find((p: { name: string }) => p.name === name);
  expect(fiche, `fiche « ${name} » introuvable dans le stockage`).toBeTruthy();
  await user.click(screen.getByTestId(`fiche-${fiche.id}`));
};

describe('Atelier Carnets de terroir — parcours navigateur', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('affiche les trois exemples de démonstration', () => {
    renderAtelier();
    expect(screen.getByRole('heading', { name: 'Carnets de terroir' })).toBeTruthy();
    const stored = JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]');
    expect(stored.map((p: { name: string }) => p.name)).toEqual([
      'Jamel Chattouti',
      'Le Verger de Sejnane',
      'La Figueraie des Collines',
    ]);
    expect(screen.getAllByText('Jamel Chattouti').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Le Verger de Sejnane')).toBeTruthy();
    expect(screen.getByText('La Figueraie des Collines')).toBeTruthy();
    expect(screen.getAllByText('3 fiches').length).toBeGreaterThan(0);
    expect(screen.getByText(/non commandables/i)).toBeTruthy();
  });

  it('ajoute une fiche, la renomme, la conserve après rechargement, puis la supprime', async () => {
    const user = userEvent.setup();
    const rendered = renderAtelier();

    // --- AJOUT ---
    await user.click(screen.getByRole('button', { name: /Nouvelle fiche/i }));
    await user.type(screen.getByLabelText(/^Nom/), 'Ferme des Tests');
    await user.type(screen.getByLabelText(/^Localité/), 'Zaghouan');
    await user.type(screen.getByLabelText(/^Savoir-faire/), 'Apiculture');
    await user.type(screen.getByLabelText(/^Saison/), 'Été');
    await user.type(screen.getByLabelText(/^Histoire/), 'Une histoire vérifiée par test.');
    await user.type(screen.getByLabelText(/Produits illustratifs/), 'Miel\nPollen');
    await user.click(screen.getByRole('button', { name: /Ajouter la fiche/i }));

    expect(screen.getAllByText('Ferme des Tests').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('4 fiches')).toBeTruthy();

    // --- PERSISTANCE APRÈS RECHARGEMENT ---
    const reloaded = reloadAtelier(rendered);
    expect(screen.getByText('Ferme des Tests')).toBeTruthy();
    const stored = JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]');
    expect(stored.some((p: { name: string }) => p.name === 'Ferme des Tests')).toBe(true);

    // --- MODIFICATION DU NOM ---
    await openCard(user, 'Ferme des Tests');
    await user.click(screen.getByRole('button', { name: /Modifier la fiche/i }));
    const nameInput = screen.getByLabelText(/^Nom/);
    await user.clear(nameInput);
    await user.type(nameInput, 'Ferme Renommée');
    await user.click(screen.getByRole('button', { name: /Enregistrer les modifications/i }));

    const afterRename = reloadAtelier(reloaded);
    expect(screen.getAllByText('Ferme Renommée').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Ferme des Tests')).toBeNull();
    expect(screen.getByText('4 fiches')).toBeTruthy();

    // --- SUPPRESSION APRÈS CONFIRMATION ---
    await openCard(user, 'Ferme Renommée');
    await user.click(screen.getByRole('button', { name: /^Supprimer$/i }));
    await user.click(screen.getByRole('button', { name: /Confirmer la suppression/i }));

    reloadAtelier(afterRename);
    expect(screen.queryByText('Ferme Renommée')).toBeNull();
    expect(screen.getByText('3 fiches')).toBeTruthy();
    const finalStored = JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]');
    expect(finalStored.length).toBe(3);
    expect(screen.getAllByText('Jamel Chattouti').length).toBeGreaterThan(0);
  }, 15000);

  it('annuler une suppression ne change rien', async () => {
    const user = userEvent.setup();
    renderAtelier();

    await openCard(user, 'Jamel Chattouti');
    await user.click(screen.getByRole('button', { name: /^Supprimer$/i }));
    await user.click(screen.getByRole('button', { name: /^Annuler$/i }));

    expect(screen.getByText('3 fiches')).toBeTruthy();
    const stored = JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]');
    expect(stored.length).toBe(3);
  });

  it('mode aperçu : lecture seule, aucun bouton d’édition', () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/atelier-producteurs?apercu=1']}>
          <AtelierProducteurs />
        </MemoryRouter>
      </HelmetProvider>,
    );
    expect(screen.getByText(/Aperçu — lecture seule/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Nouvelle fiche/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Atelier d’édition/i })).toBeNull();
  });

  it('respecte une collection entièrement supprimée (pas de réapparition)', async () => {
    const user = userEvent.setup();
    const rendered = renderAtelier();

    for (let i = 0; i < 3; i += 1) {
      const remaining = JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]');
      if (remaining.length === 0) break;
      await user.click(screen.getByTestId(`fiche-${remaining[0].id}`));
      await user.click(screen.getByRole('button', { name: /^Supprimer$/i }));
      await user.click(screen.getByRole('button', { name: /Confirmer la suppression/i }));
    }

    reloadAtelier(rendered);
    expect(screen.getByText(/Aucune fiche pour le moment/i)).toBeTruthy();
    expect(screen.queryByText('Jamel Chattouti')).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(NOTEBOOK_STORAGE_KEY) || '[]')).toEqual([]);
  });

  it('signale un échec d’enregistrement sans faux succès', async () => {
    const user = userEvent.setup();
    renderAtelier();

    // Simule un stockage saturé / indisponible (quota, mode privé)
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    await user.click(screen.getByRole('button', { name: /Nouvelle fiche/i }));
    await user.type(screen.getByLabelText(/^Nom/), 'Fiche Non Sauvée');
    await user.type(screen.getByLabelText(/^Localité/), 'Test');
    await user.type(screen.getByLabelText(/^Savoir-faire/), 'Test');
    await user.type(screen.getByLabelText(/^Histoire/), 'Test.');
    await user.click(screen.getByRole('button', { name: /Ajouter la fiche/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/Échec d’enregistrement/i);
    expect(screen.queryByText(/enregistrée dans ce navigateur/i)).toBeNull();

    spy.mockRestore();
  });
});

// Garde-fou : le helper de rendu doit rester une fonction pure de test.
void within;
