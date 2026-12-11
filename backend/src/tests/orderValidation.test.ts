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
import {
  validateCreateReview,
  validateModerateReview,
} from '../validations/OrderValidation';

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

/**
 * P0-1 / P0-2 / P0-7 (audit Phase 1) : destinataire, gouvernorat et mode de
 * livraison. Ces champs étaient saisis dans le tunnel puis perdus : le serveur
 * doit désormais les accepter, les normaliser et refuser ce qui est invalide.
 */
describe('validateCreateOrder — destinataire et livraison', () => {
  const withRecipient = (overrides: Record<string, unknown> = {}) => ({
    ...validPayload(),
    customerName: 'Ahmed Ben Salem',
    customerPhone: '98 123 456',
    shippingMethod: 'standard',
    shippingAddress: {
      address: '12 rue de Marseille',
      city: 'Tunis',
      governorate: 'Tunis',
      postalCode: '1001',
      country: 'Tunisie',
    },
    ...overrides,
  });

  it('accepte un destinataire, un gouvernorat et un mode de livraison', () => {
    const result = validateCreateOrder(withRecipient());
    expect(result.success).toBe(true);
  });

  it('normalise le téléphone tunisien en chiffres (forme stockée)', () => {
    const result = validateCreateOrder(withRecipient({ customerPhone: '+216 98 123 456' }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.customerPhone).toBe('21698123456');
  });

  it('accepte la forme locale avec le 0 initial', () => {
    const result = validateCreateOrder(withRecipient({ customerPhone: '098 123 456' }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.customerPhone).toBe('21698123456');
  });

  it('refuse un numéro qui n’est pas tunisien', () => {
    for (const phone of ['01 23 45 67', '12345', '98 12']) {
      expect(validateCreateOrder(withRecipient({ customerPhone: phone })).success).toBe(false);
    }
  });

  it('conserve le gouvernorat pour la livraison', () => {
    const result = validateCreateOrder(withRecipient());
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.shippingAddress.governorate).toBe('Tunis');
  });

  it('refuse un gouvernorat hors de la liste officielle', () => {
    const payload = withRecipient();
    payload.shippingAddress.governorate = 'Tunis Centre';
    expect(validateCreateOrder(payload).success).toBe(false);
  });

  it('refuse un mode de livraison inconnu', () => {
    expect(validateCreateOrder(withRecipient({ shippingMethod: 'drone' })).success).toBe(false);
  });

  it('reste compatible avec une commande sans destinataire (anciens clients)', () => {
    expect(validateCreateOrder(validPayload()).success).toBe(true);
  });

  it('refuse un nom de destinataire vide', () => {
    expect(validateCreateOrder(withRecipient({ customerName: '' })).success).toBe(false);
  });
});

/**
 * Le gouvernorat est une liste fermée dupliquée côté front (`utils/governorates.ts`)
 * pour l'affichage du menu déroulant. Si les deux listes divergent, le client
 * choisit une valeur que le serveur refuse : ce test casse avant la mise en ligne.
 */
describe('liste des gouvernorats : front et back identiques', () => {
  it('les deux listes coïncident', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const back = fs.readFileSync(path.resolve(__dirname, '../validations/OrderValidation.ts'), 'utf8');
    const front = fs.readFileSync(
      path.resolve(__dirname, '../../../frontend/src/utils/governorates.ts'),
      'utf8',
    );
    const read = (source: string) => {
      const block = source.split('GOVERNORATES = [')[1]?.split(']')[0] ?? '';
      return [...block.matchAll(/'([^']+)'/g)].map((match: RegExpMatchArray) => match[1]);
    };
    const backList = read(back);
    const frontList = read(front);
    expect(backList).toHaveLength(24);
    expect(frontList).toHaveLength(24);
    expect([...frontList].sort()).toEqual([...backList].sort());
  });
});

/**
 * P0-4 : avis vérifiés. La longueur minimale et la motivation du refus sont
 * alignées sur les contraintes SQL de `product_reviews` : un avis accepté par
 * la validation doit pouvoir être écrit en base.
 */
describe('validateCreateReview', () => {
  it('accepte un avis de 10 caractères avec une note entière', () => {
    expect(validateCreateReview({ rating: 4, comment: 'Très bon produit' }).success).toBe(true);
  });

  it('refuse un commentaire trop court (contrainte SQL : 10 minimum)', () => {
    expect(validateCreateReview({ rating: 4, comment: 'Bon' }).success).toBe(false);
  });

  it('refuse une note hors 1–5 ou non entière', () => {
    expect(validateCreateReview({ rating: 0, comment: 'Très bon produit' }).success).toBe(false);
    expect(validateCreateReview({ rating: 6, comment: 'Très bon produit' }).success).toBe(false);
    expect(validateCreateReview({ rating: 4.5, comment: 'Très bon produit' }).success).toBe(false);
  });

  it('refuse une note imposée par le client sous forme de chaîne', () => {
    expect(validateCreateReview({ rating: '5', comment: 'Très bon produit' }).success).toBe(false);
  });
});

describe('validateModerateReview', () => {
  it('accepte une publication sans motif', () => {
    expect(validateModerateReview({ status: 'approved' }).success).toBe(true);
  });

  it('exige un motif pour un refus', () => {
    expect(validateModerateReview({ status: 'rejected' }).success).toBe(false);
    expect(validateModerateReview({ status: 'rejected', rejectionReason: '   ' }).success).toBe(false);
    expect(
      validateModerateReview({ status: 'rejected', rejectionReason: 'Propos injurieux' }).success,
    ).toBe(true);
  });

  it('refuse une décision autre que publier ou refuser', () => {
    expect(validateModerateReview({ status: 'pending' }).success).toBe(false);
  });
});


/**
 * P1-8 / P1-24 : cohérence de marque et plan du site.
 * La page de démonstration « Carnets de terroir » ne doit plus être proposée
 * aux moteurs de recherche, et le nom de marque doit être unique.
 */
describe('référencement : marque et plan du site', () => {
  it('le sitemap n’expose pas la page de démonstration', async () => {
    // Lecture de la source : le générateur interroge Supabase, indisponible
    // dans les tests unitaires. Ce qui compte ici, c'est la liste des pages.
    const fs = await import('node:fs');
    const path = await import('node:path');
    const source = fs.readFileSync(
      path.resolve(__dirname, '../services/SeoService.ts'),
      'utf8',
    );
    expect(source).not.toContain("url: '/atelier-producteurs'");
  });

  it('un seul nom de marque dans le service SEO', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const source = fs.readFileSync(
      path.resolve(__dirname, '../services/SeoService.ts'),
      'utf8',
    );
    expect(source).not.toContain('Root Products');
    expect(source).toContain("import { BRAND_NAME } from '../config/brand'");
  });
});
