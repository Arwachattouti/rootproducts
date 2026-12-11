import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  PRODUCT_IMAGE_PLACEHOLDER,
  PRODUCT_IMAGE_WIDTHS,
  cloudinaryUrl,
  imageWidths,
  productImage,
  productImageSize,
  productImageSrcSet,
} from './productImage';

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../public');

describe('cloudinaryUrl', () => {
  it('insère la transformation après /upload/', () => {
    expect(
      cloudinaryUrl('https://res.cloudinary.com/demo/image/upload/v123/photo.jpg', 480),
    ).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_480/v123/photo.jpg');
  });

  it('remplace une transformation existante au lieu de l’empiler', () => {
    expect(
      cloudinaryUrl(
        'https://res.cloudinary.com/demo/image/upload/w_1200,c_fill/v123/photo.jpg',
        640,
      ),
    ).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_640/v123/photo.jpg');
  });

  it('laisse intacte une URL non Cloudinary', () => {
    const url = '/images/produits/banadhej.jpg';
    expect(cloudinaryUrl(url, 480)).toBe(url);
  });
});

describe('productImage', () => {
  it('bascule un JPEG local vers sa variante WebP la plus proche', () => {
    expect(productImage('/images/produits/banadhej.jpg', 480)).toBe(
      '/images/produits/banadhej-480.webp',
    );
    expect(productImage('/images/produits/banadhej.jpg', 900)).toBe(
      '/images/produits/banadhej-960.webp',
    );
  });

  it('renvoie le visuel de repli quand aucune photo', () => {
    expect(productImage(undefined)).toBe(PRODUCT_IMAGE_PLACEHOLDER);
    expect(productImage('   ')).toBe(PRODUCT_IMAGE_PLACEHOLDER);
  });

  it('ne touche pas une URL distante inconnue', () => {
    expect(productImage('https://exemple.tn/photo.jpg', 480)).toBe(
      'https://exemple.tn/photo.jpg',
    );
  });

  it('le visuel de repli existe réellement dans public/', () => {
    expect(existsSync(resolve(publicDir, PRODUCT_IMAGE_PLACEHOLDER.replace(/^\//, '')))).toBe(
      true,
    );
  });

  it('chaque variante annoncée existe sur le disque', () => {
    for (const path of [
      '/images/produits/banadhej.jpg',
      '/images/produits/huile-lentisque.jpg',
      '/images/produits/laurier.jpg',
    ]) {
      for (const width of imageWidths(path)) {
        const file = path.replace(/\.jpg$/, `-${width}.webp`).replace(/^\//, '');
        expect(existsSync(resolve(publicDir, file)), file).toBe(true);
      }
    }
  });
});

describe('productImageSrcSet', () => {
  it('génère un srcset Cloudinary complet', () => {
    const srcset = productImageSrcSet(
      'https://res.cloudinary.com/demo/image/upload/v123/photo.jpg',
    );
    expect(srcset.split(', ')).toHaveLength(PRODUCT_IMAGE_WIDTHS.length);
    expect(srcset).toContain(' 320w');
    expect(srcset).toContain(' 960w');
    expect(srcset).toContain('f_auto,q_auto,w_960');
  });

  it('génère un srcset local limité aux variantes existantes', () => {
    expect(productImageSrcSet('/images/produits/laurier.jpg')).toBe(
      '/images/produits/laurier-480.webp 480w, /images/produits/laurier-960.webp 960w',
    );
  });

  it('renvoie une chaîne vide sans image (l’attribut n’est pas écrit)', () => {
    expect(productImageSrcSet(undefined)).toBe('');
    expect(productImageSrcSet('https://exemple.tn/photo.jpg')).toBe('');
  });
});

describe('visuels locaux déclarés à la main', () => {
  it('le logo servi en en-tête possède ses deux variantes WebP', () => {
    expect(existsSync(resolve(publicDir, 'images/logo-160.webp'))).toBe(true);
    expect(existsSync(resolve(publicDir, 'images/logo-320.webp'))).toBe(true);
  });
});

describe('productImageSize', () => {
  it('déclare 16/9 pour une vraie photo et un carré pour le repli', () => {
    expect(productImageSize('https://exemple.tn/photo.jpg')).toEqual({ width: 960, height: 540 });
    expect(productImageSize(null)).toEqual({ width: 600, height: 600 });
  });
});
