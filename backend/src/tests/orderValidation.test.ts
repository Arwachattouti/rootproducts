/**
 * Contrat du tunnel de commande : ce que le navigateur envoie réellement doit
 * passer la validation du serveur.
 *
 * Avant ces tests, `POST /api/orders` renvoyait 400 pour toute commande réelle :
 *  - la validation des identifiants produits n'acceptait que des ObjectId
 *    MongoDB (24 caractères hex), alors que Supabase renvoie des `uuid` ;
 *  - le frontend envoie `shippingAddress.address`, la validation exigeait
 *    `street` ;
 *  - les images du catalogue sont parfois des chemins locaux (`/images/...`)
 *    et non des URL absolues ;
 *  - le code postal tunisien est saisi sur 4 chiffres, mais un client peut
 *    coller un code à 5 chiffres.
 */

import { describe, it, expect } from '@jest/globals';
import { validateCreateOrder } from '../validations/OrderValidation';

const validPayload = () => ({
  items: [
    {
      product: '0f8fad5b-d9cb-469f-a165-70867728950e',
      name: 'Huile d’olive extra vierge',
      quantity: 2,
      price: 32.5,
      image: '/images/huile-olive.jpg',
      variationId: undefined,
    },
  ],
  shippingAddress: {
    address: '12 rue de Marseille',
    city: 'Tunis',
    postalCode: '1001',
    country: 'Tunisie',
  },
  couponCode: '',
  discountApplied: 0,
  idempotencyKey: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
});

describe('validateCreateOrder', () => {
  it('accepte une commande avec un identifiant produit uuid (Supabase)', () => {
    const result = validateCreateOrder(validPayload());
    expect(result.success).toBe(true);
  });

  it('accepte un identifiant produit texte issu des imports', () => {
    const payload = validPayload();
    payload.items[0].product = 'huile-olive-5l';
    expect(validateCreateOrder(payload).success).toBe(true);
  });

  it('normalise `address` en `street` pour la suite du traitement', () => {
    const result = validateCreateOrder(validPayload());
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.shippingAddress.street).toBe('12 rue de Marseille');
    }
  });

  it('accepte aussi la forme historique `street`', () => {
    const payload = validPayload();
    const { address, ...rest } = payload.shippingAddress as any;
    payload.shippingAddress = { ...rest, street: address } as any;
    const result = validateCreateOrder(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.shippingAddress.street).toBe('12 rue de Marseille');
    }
  });

  it('refuse une adresse sans rue', () => {
    const payload = validPayload();
    delete (payload.shippingAddress as any).address;
    expect(validateCreateOrder(payload).success).toBe(false);
  });

  it('refuse un code postal non numérique', () => {
    const payload = validPayload();
    payload.shippingAddress.postalCode = 'ABCD';
    expect(validateCreateOrder(payload).success).toBe(false);
  });

  it('refuse une quantité nulle', () => {
    const payload = validPayload();
    payload.items[0].quantity = 0;
    expect(validateCreateOrder(payload).success).toBe(false);
  });

  it('refuse un identifiant produit contenant des caractères dangereux', () => {
    const payload = validPayload();
    payload.items[0].product = "../../etc/passwd";
    expect(validateCreateOrder(payload).success).toBe(false);
  });
});
