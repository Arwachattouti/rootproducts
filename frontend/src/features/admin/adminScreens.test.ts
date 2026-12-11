import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Garde-fous des écrans du back-office.
 *
 * Ces tests figent trois régressions qui rendaient le back-office trompeur :
 *  1. des boutons « Approve » / « Reject » / « Acknowledge » sans handler ;
 *  2. des erreurs réseau avalées par un `console.error` (écran vide, sans
 *     explication, l'admin croyant à une absence de données) ;
 *  3. des écrans imbriquant leur propre layout alors que la route `/admin`
 *     en fournit déjà un (barre latérale affichée deux fois).
 */

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const page = (name: string) => read(`src/pages/admin/${name}.tsx`);

const SCREENS_WITH_ACTIONS = ['AdminReturns', 'AdminInventory', 'AdminOrders'];

describe('back-office : aucun bouton de décision inerte', () => {
  /**
   * Depuis l'harmonisation, les actions passent par `AdminButton` (qui rend
   * toujours un `<button>` avec `type`). Le contrôle porte donc sur les deux
   * formes : un `<button>` littéral et un `<AdminButton>` sans handler.
   */
  it.each(SCREENS_WITH_ACTIONS)('%s donne un handler à chaque bouton', (screen) => {
    const source = page(screen);
    const buttons = source.match(/<button[\s\S]*?>/g) || [];
    const adminButtons = source.match(/<AdminButton[\s\S]*?>/g) || [];
    expect(buttons.length + adminButtons.length).toBeGreaterThan(0);

    for (const button of buttons) {
      const hasHandler = /onClick=/.test(button) || /type="submit"/.test(button);
      expect(hasHandler, `bouton sans action : ${button.slice(0, 80).replace(/\s+/g, ' ')}`).toBe(true);
    }
    for (const button of adminButtons) {
      const hasHandler =
        /onClick=/.test(button) || /type="submit"/.test(button) || /form="/.test(button);
      expect(hasHandler, `bouton sans action : ${button.slice(0, 80).replace(/\s+/g, ' ')}`).toBe(true);
    }
  });

  it('les décisions de retour appellent les routes d’approbation et de refus', () => {
    const source = page('AdminReturns');
    // La décision est choisie dans la modale (`kind`), plus via window.prompt.
    expect(source).toMatch(/\/api\/returns\/\$\{id\}\/\$\{kind\}/);
    expect(source).toMatch(/kind: 'approve' \| 'reject'/);
    expect(source).toMatch(/'approve'/);
    expect(source).toMatch(/'reject'/);
    expect(source).not.toMatch(/window\.prompt/);
  });

  it('l’acquittement d’une alerte de stock utilise bien un POST', () => {
    const source = page('AdminInventory');
    const call = source.match(/fetch\(`\/api\/orders\/admin\/inventory\/alerts[^`]*`,\s*\{[\s\S]*?\}/);
    expect(call, 'appel d’acquittement introuvable').toBeTruthy();
    expect(call![0]).toMatch(/method:\s*'POST'/);
  });
});

describe('back-office : états de chargement, d’erreur et vide explicites', () => {
  const SCREENS = [
    'AdminOrders',
    'AdminReturns',
    'AdminInventory',
    'AdminAnalytics',
    'AdminCustomers',
    'AdminCRM',
    'AdminBlog',
    'AdminCoupons',
  ];

  it.each(SCREENS)('%s affiche un état de chargement et un état d’erreur', (screen) => {
    const source = page(screen);
    expect(source).toMatch(/AdminLoading/);
    expect(source).toMatch(/AdminError/);
  });

  it.each(SCREENS)('%s n’avale plus ses erreurs dans la console', (screen) => {
    const source = page(screen);
    expect(source).not.toMatch(/console\.(error|log)\(['"`][^'"`]*[Ff]ailed/);
  });

  it('les listes annoncent leur état vide en français', () => {
    for (const screen of ['AdminOrders', 'AdminReturns', 'AdminInventory']) {
      expect(page(screen)).toMatch(/AdminEmpty/);
    }
  });
});

describe('back-office : un seul layout par écran', () => {
  const ROUTED_SCREENS = [
    'AdminOrders',
    'AdminReturns',
    'AdminInventory',
    'AdminAnalytics',
    'AdminCustomers',
    'AdminCRM',
    'AdminBlog',
    'AdminCoupons',
    'AdminProducts',
    'AdminProducers',
    'AdminWorkshops',
    'AdminSettings',
    'AdminReviews',
  ];

  it.each(ROUTED_SCREENS)('%s ne rend pas son propre layout (pas de barre latérale en double)', (screen) => {
    const source = page(screen);
    // La route /admin monte AdminLayout ; une page enfant ne doit rendre qu'AdminShell.
    expect(source).toMatch(/import \{ AdminShell \} from '\.\.\/\.\.\/components\/AdminLayout'/);
    expect(source).not.toMatch(/<AdminLayout/);
    // Le layout styled-components historique ne doit jamais revenir.
    expect(source).not.toMatch(/components\/admin\/AdminLayout/);
  });

  it('le routeur monte AdminLayout une seule fois, comme layout parent', () => {
    const router = read('src/routes/AppRouter.tsx');
    const mounts = [...router.matchAll(/<AdminLayout \/>/g)];
    expect(mounts).toHaveLength(1);
    expect(router).toMatch(/<Route path="\/admin" element=\{/);
    // Les pages enfants sont bien des routes imbriquées (elles rendent dans l'Outlet).
    expect(router).toMatch(/<Route path="products" element=\{<AdminProducts/);
  });

  it('les écrans qui affichent un menu utilisent le layout de route', () => {
    const layout = read('src/components/AdminLayout.tsx');
    expect(layout).toMatch(/export const AdminShell/);
    expect(layout).toMatch(/<Outlet \/>/);
  });
});

describe('navigation : chaque écran admin est atteignable depuis le menu', () => {
  const router = read('src/routes/AppRouter.tsx');
  const layout = read('src/components/AdminLayout.tsx');

  /** Routes enfants de /admin telles que déclarées dans le routeur. */
  const declaredPaths: string[] = [
    ...(router.includes('<Route index element=') ? ['/admin'] : []),
    ...[...router.matchAll(/<Route path="([a-z-]+)" element=\{<Admin\w+/g)].map(
      (match) => `/admin/${match[1]}`,
    ),
  ];

  it('le routeur déclare bien tous les écrans d’administration', () => {
    expect(declaredPaths.sort()).toEqual(
      [
        '/admin',
        '/admin/analytics',
        '/admin/blog',
        '/admin/coupons',
        '/admin/crm',
        '/admin/customers',
        '/admin/inventory',
        '/admin/orders',
        '/admin/producers',
        '/admin/products',
        '/admin/returns',
        '/admin/reviews',
        '/admin/settings',
        '/admin/workshops',
      ].sort(),
    );
  });

  it.each(declaredPaths)('%s est joignable depuis la barre latérale', (path) => {
    // La page d'accueil est atteignable par le logo ; les autres par le menu.
    if (path === '/admin') {
      expect(layout).toMatch(/<Link to="\/admin"/);
      return;
    }
    expect(layout, `écran injoignable depuis le menu : ${path}`).toContain(`href: '${path}'`);
  });

  it('aucun lien du menu ne pointe vers une page supprimée', () => {
    const declared = new Set(declaredPaths);
    for (const href of [...layout.matchAll(/href: '([^']+)'/g)].map((match) => match[1])) {
      expect(declared.has(href), `lien mort dans le menu : ${href}`).toBe(true);
    }
  });
});

describe('catalogue : un produit créé peut être rattaché à un producteur', () => {
  it('la fiche produit propose un sélecteur de producteur', () => {
    const source = page('AdminProducts');
    expect(source).toMatch(/Producteur/);
    expect(source).toMatch(/useGetAdminProducersQuery/);
    expect(source).toMatch(/setProducerForProduct/);
  });

  it('le rattachement passe par la route dédiée et non par un PUT producteur', () => {
    const source = read('src/state/apiService.ts');
    expect(source).toMatch(/producers\/by-product\/\$\{productId\}/);
    expect(source).toMatch(/useSetProducerForProductMutation/);
  });

  it('l’admin est averti si le rattachement échoue après enregistrement', () => {
    const source = page('AdminProducts');
    expect(source).toMatch(/rattachement au producteur a échoué/);
  });
});

describe('tableau de bord : saisie Meta Ads sans valeur inventée', () => {
  const dashboard = () => page('UnifiedDashboard');

  it('ne convertit plus la saisie avec parseFloat/parseInt (NaN sur champ vidé)', () => {
    expect(dashboard()).not.toMatch(/parseFloat\(v\)|parseInt\(v\)/);
  });

  it('normalise les valeurs au moment de l’envoi', () => {
    expect(dashboard()).toMatch(/Number\.isFinite\(parsed\)/);
  });

  it('ne déréférence jamais stats.marketing quand la table est vide', () => {
    // Le repli peut s'écrire `stats.marketing || {}` ou `stats.marketing ?? {}` :
    // l'important est qu'aucune lecture directe (stats.marketing.roas) n'existe.
    const source = dashboard();
    expect(source).toMatch(/stats\.marketing\s*(?:\|\||\?\?)\s*\{\}/);
    expect(source).not.toMatch(/stats\.marketing\.[a-z]/);
  });

  it('annonce que les chiffres publicitaires sont saisis à la main', () => {
    expect(dashboard()).toMatch(/saisis à la main/);
  });
});

describe('police de titrage : aucune dépendance à une police commerciale ou distante', () => {
  it('tailwind mappe la police de titrage sur une police libre', () => {
    const config = read('tailwind.config.js');
    const seasons = config.match(/seasons:\s*\[([^\]]+)\]/);
    expect(seasons, 'clé fontFamily.seasons introuvable').toBeTruthy();
    expect(seasons![1]).toMatch(/'Lora'/);
    // Aucune police commerciale : les seules familles à plusieurs mots
    // autorisées sont celles auto-hébergées via @fontsource (SIL OFL) ou les
    // polices système présentes dans toutes les piles de repli.
    const allowedMultiWord = ['Inter Variable', 'Times New Roman'];
    const declared = [...config.matchAll(/'([A-Z][a-z]+ [A-Z][a-z]+)'/g)].map((match) => match[1]);
    for (const family of declared) {
      expect(allowedMultiWord, `police non libre déclarée : ${family}`).toContain(family);
    }
  });

  it('les polices sont auto-hébergées (aucune requête vers un CDN de polices)', () => {
    const css = read('src/index.css');
    expect(css).toMatch(/@fontsource\/lora/);
    expect(css).not.toMatch(/fonts\.googleapis\.com/);
  });

  it('le fichier public/fonts.css fantôme a été retiré', () => {
    expect(() => read('public/fonts.css')).toThrow();
  });
});
