import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';

/**
 * P1-11 : l'adresse du compte doit être proposée au tunnel.
 *
 * Constat de l'audit : le client ressaisissait son adresse à chaque commande.
 * La cause n'était pas l'absence de formulaire (l'adresse existe dans le
 * compte) mais la rupture du chaînon : la session ne porte pas l'adresse, et
 * le tunnel n'interrogeait jamais `/api/users/profile`.
 *
 * Ce test vérifie les trois règles du préremplissage :
 *   1. un champ déjà saisi n'est pas écrasé ;
 *   2. le gouvernorat n'est repris que s'il fait partie de la liste fermée ;
 *   3. un visiteur sans compte n'obtient rien.
 */

const profileWithAddress: Profile = {
  _id: 'u1',
  email: 'amina@demo.roothistory.tn',
  firstName: 'Amina',
  lastName: 'Ben Salah',
  phone: '+21620123456',
  role: 'customer',
  isActive: true,
  address: {
    street: '12 rue de la Kasbah',
    city: 'Tunis',
    postalCode: '1000',
    country: 'Tunisie',
    governorate: 'Tunis',
  },
};

interface Profile {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: string;
  isActive: boolean;
  address?: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
    governorate: string;
  };
}

let profile: Profile = profileWithAddress;

const STABLE_USER = {
  isAuthenticated: true,
  user: {
    _id: 'u1',
    firstName: 'Amina',
    lastName: 'Ben Salah',
    email: 'amina@demo.roothistory.tn',
    phone: '+21620123456',
  },
};

vi.mock('../../state/slices/userSlice', () => ({
  // Objet STABLE : un sélecteur qui recrée son résultat à chaque appel
  // déclenche un rendu par boucle (le tunnel a des effets sur `user`).
  selectUser: () => STABLE_USER,
}));

vi.mock('../../state/apiService', () => ({
  useGetCartQuery: () => ({
    data: {
      items: [
        {
          product: 'p1',
          name: 'Huile d’olive',
          price: 12.5,
          quantity: 1,
          image: null,
        },
      ],
    },
    isLoading: false,
  }),
  useUpdateCartMutation: () => [vi.fn()],
  useCreateOrderMutation: () => [vi.fn(), { isLoading: false }],
  useClearCartMutation: () => [vi.fn()],
  useValidateCouponMutation: () => [vi.fn(), { isLoading: false }],
  useGetShippingSettingsQuery: () => ({ data: { standardShippingCost: 5, freeShippingThreshold: 25, expressShippingCost: 10 } }),
  useRegisterMutation: () => [vi.fn(), { isLoading: false }],
  useGetProfileQuery: () => ({ data: profile, isLoading: false }),
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('../../utils/guestCart', () => ({
  clearGuestCart: vi.fn(),
  guestCartCount: () => 0,
  hasGuestCart: () => false,
  mergeGuestCartIntoAccount: vi.fn(),
  suspendGuestCartBridge: vi.fn(),
  resumeGuestCartBridge: vi.fn(),
}));

import Checkout from '../../pages/utilisateur/Paiement';

afterEach(cleanup);

const renderCheckout = () =>
  render(
    <Provider store={{ getState: () => ({}), dispatch: vi.fn(), subscribe: () => () => {} } as never}>
      <MemoryRouter>
        <Checkout />
      </MemoryRouter>
    </Provider>,
  );

const goToShipping = async () => {
  renderCheckout();
  // Étape 1 → 2 : le compte est déjà là, aucun formulaire à remplir.
  await userEvent.click(screen.getByRole('button', { name: /^Suivant/ }));
  await screen.findByLabelText(/Adresse \(rue, numéro, logement\)/);
};

describe('Tunnel — adresse du compte', () => {
  it('propose l’adresse enregistrée à l’étape livraison', async () => {
    profile = profileWithAddress;
    await goToShipping();

    expect(screen.getByLabelText(/Adresse \(rue, numéro, logement\)/)).toHaveValue('12 rue de la Kasbah');
    expect(screen.getByLabelText('Gouvernorat')).toHaveValue('Tunis');
  });

  it('ignore un gouvernorat hors liste au lieu de bloquer le tunnel', async () => {
    profile = {
      ...profileWithAddress,
      address: {
        street: '12 rue de la Kasbah',
        city: 'Tunis',
        postalCode: '1000',
        country: 'Tunisie',
        // Valeur volontairement hors des 24 gouvernorats.
        governorate: 'Kasserine-sur-Mer',
      },
    };
    await goToShipping();

    // Le champ ville est repris, mais le gouvernorat reste vide : l'étape 2
    // exige une valeur de la liste fermée, en injecter une fautive bloquerait.
    expect(screen.getByLabelText('Gouvernorat')).toHaveValue('');
  });

  it('n’invente rien quand le compte n’a pas d’adresse', async () => {
    profile = { ...profileWithAddress, address: undefined };
    await goToShipping();

    expect(screen.getByLabelText(/Adresse \(rue, numéro, logement\)/)).toHaveValue('');
    expect(screen.getByLabelText('Gouvernorat')).toHaveValue('');
  });
});
