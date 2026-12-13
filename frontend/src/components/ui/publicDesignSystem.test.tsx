import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Badge, Button, Card, EmptyState, Field, Notice, Section } from './index';

afterEach(cleanup);

describe('public design-system primitives', () => {
  it('uses a non-submit button default and preserves an explicit submit type', () => {
    const { rerender } = render(<Button>Continuer</Button>);
    expect(screen.getByRole('button', { name: 'Continuer' })).toHaveAttribute('type', 'button');

    rerender(<Button type="submit">Valider</Button>);
    expect(screen.getByRole('button', { name: 'Valider' })).toHaveAttribute('type', 'submit');
  });

  it('associates a field label, hint and validation error accessibly', () => {
    render(<Field name="email" label="Adresse e-mail" hint="Utilisée pour le suivi." error="Adresse invalide." />);

    const input = screen.getByRole('textbox', { name: 'Adresse e-mail' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Utilisée pour le suivi. Adresse invalide.');
    expect(screen.getByRole('alert')).toHaveTextContent('Adresse invalide.');
  });

  it('exposes feedback with a polite live region and semantic tone', () => {
    render(<Notice title="Enregistré">Vos changements sont disponibles.</Notice>);

    expect(screen.getByRole('status')).toHaveTextContent('Enregistré');
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  it('supports headings, status badges, semantic cards and empty-state actions', () => {
    render(
      <>
        <Section title="Nos produits" headingId="products-heading">
          <p>Catalogue</p>
        </Section>
        <Card as="article" aria-label="Produit"><p>Huile d’olive</p></Card>
        <Badge tone="success">Disponible</Badge>
        <EmptyState title="Aucun résultat" action={<Button>Effacer les filtres</Button>} />
      </>,
    );

    expect(screen.getByRole('region', { name: 'Nos produits' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Produit' })).toHaveTextContent('Huile d’olive');
    expect(screen.getByText('Disponible')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aucun résultat' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Effacer les filtres' })).toBeInTheDocument();
  });
});
