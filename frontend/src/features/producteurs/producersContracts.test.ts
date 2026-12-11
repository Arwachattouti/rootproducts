import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Contrats producteurs ↔ ateliers entre le frontend et l'API.
 *
 * Ces garde-fous empêchent les régressions structurantes :
 *  - le registre TypeScript ne doit plus redevenir la source des portraits ;
 *  - les routes publiques et d'administration doivent exister côté serveur ;
 *  - la carte produit → producteur doit passer par la base ;
 *  - l'atelier éditorial et les ateliers datés doivent rester séparés ;
 *  - aucune adresse de contact ne doit être affichée sans contrôle.
 */

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const readBackend = (path: string) => readFileSync(resolve(process.cwd(), '..', path), 'utf8');

describe('producteurs : la base est la seule source', () => {
  it('le registre statique n’exporte plus aucun producteur', () => {
    const registry = read('src/config/producers.ts');
    expect(registry).toMatch(/publishedProducers: never\[\] = \[\]/);
    expect(registry).toMatch(/@deprecated/);
  });

  it('aucune page publique n’importe le registre statique', () => {
    const pages = [
      'src/pages/utilisateur/Producteurs.tsx',
      'src/pages/utilisateur/PortraitProducteur.tsx',
      'src/pages/utilisateur/ProductDetail.tsx',
      'src/components/ProducersTeaser.tsx',
    ];
    for (const page of pages) {
      expect(read(page), `${page} ne doit plus lire config/producers`).not.toMatch(/from '.*config\/producers'/);
    }
  });

  it('l’annuaire et le portrait lisent l’API producteurs', () => {
    expect(read('src/pages/utilisateur/Producteurs.tsx')).toMatch(/useGetProducersQuery/);
    expect(read('src/pages/utilisateur/PortraitProducteur.tsx')).toMatch(/useGetProducerBySlugQuery/);
    expect(read('src/pages/utilisateur/ProductDetail.tsx')).toMatch(/useGetProducerOfProductQuery/);
    expect(read('src/components/ProducersTeaser.tsx')).toMatch(/useGetProducersQuery/);
  });

  it('les routes backend producteurs sont montées et protégées', () => {
    const server = readBackend('backend/src/server.ts');
    expect(server).toMatch(/app\.use\('\/api\/producers', producerRoutes\)/);
    expect(server).toMatch(/app\.use\('\/api\/workshops', workshopRoutes\)/);

    const routes = readBackend('backend/src/routes/ProducerRoutes.ts');
    expect(routes).toMatch(/router\.get\('\/admin\/all', protect, admin/);
    expect(routes).toMatch(/router\.post\('\/', protect, admin/);
    expect(routes).toMatch(/router\.get\('\/:slug'/);
  });
});

describe('producteurs : contact et publication', () => {
  it('le service masque l’e-mail quand contactPublic est faux', () => {
    const service = readBackend('backend/src/services/ProducerService.ts');
    expect(service).toMatch(/contactEmail: producer\.contactPublic \? producer\.contactEmail : null/);
  });

  it('la lecture publique ne renvoie que les producteurs publiés', () => {
    const service = readBackend('backend/src/services/ProducerService.ts');
    expect(service).toMatch(/filters: \{ status: 'published' \}/);
    expect(service).toMatch(/\{ slug, status: 'published' \}/);
  });

  it('le portrait passe par le formulaire de contact (pas d’adresse en clair)', () => {
    const page = read('src/pages/utilisateur/PortraitProducteur.tsx');
    expect(page).toMatch(/useSendMessageMutation/);
    expect(page).toMatch(/contactPublic && producer\.contactEmail/);
  });
});

describe('ateliers : rubriques séparées et réservation sans paiement', () => {
  it('l’atelier éditorial reste sur son URL et les ateliers datés sur la leur', () => {
    const router = read('src/routes/AppRouter.tsx');
    // P1-8 : la route reste accessible par URL directe (aperçu équipe) mais
    // n'est plus exposée comme page publique indexable.
    expect(router).toMatch(/path="\/atelier-producteurs" element=\{<AtelierProducteurs \/>\}/);
    expect(router).toMatch(/path="\/ateliers" element=\{<Ateliers \/>\}/);
    expect(router).toMatch(/path="\/ateliers\/:slug" element=\{<AtelierDetail \/>\}/);
    expect(router).toMatch(/path="producers" element=\{<AdminProducers \/>\}/);
    expect(router).toMatch(/path="workshops" element=\{<AdminWorkshops \/>\}/);
  });

  it('la page de démonstration n’est ni liée, ni indexable, ni au plan du site', () => {
    // P1-8 : elle restait liée depuis /producteurs et /ateliers, présente au
    // plan du site et indexable — un contenu de démonstration pouvait donc
    // passer pour l'annuaire réel des producteurs.
    for (const page of ['src/pages/utilisateur/Producteurs.tsx', 'src/pages/utilisateur/Ateliers.tsx']) {
      expect(read(page)).not.toMatch(/to="\/atelier-producteurs"/);
    }
    expect(read('src/pages/utilisateur/SiteMapPage.tsx')).not.toMatch(/atelier-producteurs/);
    expect(read('src/pages/utilisateur/AtelierProducteurs.tsx')).toMatch(
      /<meta name="robots" content="noindex, nofollow" \/>/,
    );
  });

  it('la réservation n’affiche aucun paiement en ligne', () => {
    const page = read('src/pages/utilisateur/AtelierDetail.tsx');
    expect(page).toMatch(/Aucun paiement/);
    expect(page).not.toMatch(/numéro de carte|stripe|StripeCheckout/i);
  });

  it('les places restantes viennent de l’API, jamais d’un calcul local sur la capacité seule', () => {
    const detail = read('src/pages/utilisateur/AtelierDetail.tsx');
    expect(detail).toMatch(/seatsLeft\(workshop\)/);
    const format = read('src/features/ateliers/workshopFormat.ts');
    expect(format).toMatch(/if \(typeof workshop\.seatsLeft === 'number'/);
  });

  it('le formulaire de réservation envoie nom, e-mail et places', () => {
    const page = read('src/pages/utilisateur/AtelierDetail.tsx');
    expect(page).toMatch(/useBookWorkshopMutation/);
    expect(page).toMatch(/seats: Number\(form\.seats\)/);
  });

  it('la page publique n’expose pas de données privées de réservation', () => {
    const page = read('src/pages/utilisateur/Ateliers.tsx');
    expect(page).not.toMatch(/workshop_bookings|bookings/);
  });
});

describe('pages de détail : 404 distinct d’une panne', () => {
  it('le portrait producteur distingue introuvable et indisponible', () => {
    const page = read('src/pages/utilisateur/PortraitProducteur.tsx');
    expect(page).toMatch(/status === 404/);
    expect(page).toMatch(/Producteur introuvable/);
    expect(page).toMatch(/Portrait indisponible/);
    expect(page).toMatch(/name="robots" content="noindex"/);
  });

  it('la fiche atelier distingue introuvable et indisponible', () => {
    const page = read('src/pages/utilisateur/AtelierDetail.tsx');
    expect(page).toMatch(/status === 404/);
    expect(page).toMatch(/Atelier introuvable/);
    expect(page).toMatch(/Atelier indisponible/);
    expect(page).toMatch(/name="robots" content="noindex"/);
  });
});
