import { describe, expect, it } from '@jest/globals';
import { visibleProductImages } from '../utils/productImages';

describe('photos de produit', () => {
  it('masque l’URL Cloudinary cassée sans modifier la donnée d’origine', () => {
    const broken = 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772568461/images/eicl84j3ai6mce0racfz.jpg';
    const product = { id: 'pain', images: [broken, '/images/photo-valide.jpg'] };
    expect(visibleProductImages(product).images).toEqual(['/images/photo-valide.jpg']);
    expect(product.images).toEqual([broken, '/images/photo-valide.jpg']);
  });
});
