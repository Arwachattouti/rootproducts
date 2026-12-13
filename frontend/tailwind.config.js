/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html', 
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      fontFamily: {
        // Police éditoriale des titres : Lora (SIL Open Font License), auto-hébergée
        // via @fontsource dans src/index.css. L'ancienne police de titrage était une
        // police commerciale dont les fichiers n'ont jamais été livrés.
        seasons: ['Lora', 'ui-serif', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        // Alias explicite pour les titres de section (même famille que `seasons`).
        display: ['Lora', 'ui-serif', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        // Police d'interface du back-office : Inter Variable (SIL Open Font License),
        // auto-hébergée. Chiffres tabulaires, excellente lisibilité en petite taille.
        admin: [
          'Inter Variable',
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
      },
      colors: {
        /*
         * Échelle « encre » du back-office : un gris légèrement bleuté, plus
         * doux qu'un gray-900 pur et plus lisible sur écran. La couleur
         * chromatique reste réservée aux statuts.
         */
        ink: {
          950: '#0B0F13',
          900: '#151A20',
          700: '#39424B',
          500: '#6B747D',
          400: '#667079', // contraste 4,7:1 sur blanc — l'ancien #8A939B tombait à 3,1:1
          300: '#AEB6BD',
          200: '#D7DBDF',
          100: '#E8EAEC',
          50: '#F2F3F4',
        },
        // Fond de page « papier » : blanc chaud, moins clinique que gray-50.
        paper: '#FAFAF9',
        /*
         * Palette publique, nommée (P1-16). Les mêmes valeurs étaient écrites
         * 1 000 fois sous forme de classes arbitraires (`text-[#4B2E05]`) :
         * une correction de teinte demandait un chercher/remplacer sur tout le
         * site. Les contrastes mesurés sont rappelés pour éviter de régresser.
         */
        cacao: '#4B2E05', // 12,41:1 sur blanc — titres et texte courant
        olive: '#357A32', // 5,27:1 sur blanc — liens, accents, boutons
        creme: '#FDFCF9', // fond de carte
        'olive-fonce': '#556B2F', // 4,95:1 sur blanc — sur-titres de l'espace atelier
        terre: '#4A5303', // badges de démonstration de l'espace atelier
        sable: '#C8AD7F', // filets décoratifs uniquement (jamais du texte)
        paille: '#F5F2EA', // fond des blocs de contenu
      },
      /*
       * P1-16 (audit Phase 1) : le site public comptait 182 tailles de texte et
       * 62 rayons arbitraires (`text-[10px]`, `rounded-[2.5rem]`…). L'échelle
       * ci-dessous ne remplace rien : elle permet d'écrire les mêmes valeurs
       * par un nom, pour qu'un correctif se propage au lieu d'être recopié.
       *
       * `micro` = 10px : utilisé aujourd'hui pour les badges et sur-titres.
       * Aucune taille inférieure n'est prévue : `text-[8px]` et `text-[9px]`
       * sont illisibles (et sous le seuil de contraste perçu).
       */
      fontSize: {
        micro: ['0.625rem', { lineHeight: '1rem' }], // 10px
        badge: ['0.6875rem', { lineHeight: '1.125rem' }], // 11px
        caption: ['0.75rem', { lineHeight: '1.15rem' }], // 12px
        body: ['0.875rem', { lineHeight: '1.4rem' }], // 14px
        lead: ['1rem', { lineHeight: '1.6rem' }], // 16px
        // Ordered public UI scale from the design audit: text-site-12 … text-site-48.
        'site-12': ['0.75rem', { lineHeight: '1.15rem' }],
        'site-14': ['0.875rem', { lineHeight: '1.4rem' }],
        'site-16': ['1rem', { lineHeight: '1.6rem' }],
        'site-18': ['1.125rem', { lineHeight: '1.75rem' }],
        'site-24': ['1.5rem', { lineHeight: '2rem' }],
        'site-32': ['2rem', { lineHeight: '2.5rem' }],
        'site-48': ['3rem', { lineHeight: '1.1' }],
      },
      borderRadius: {
        // Small-to-large radius scale for public UI primitives.
        'site-8': '0.5rem',
        'site-12': '0.75rem',
        'site-16': '1rem',
        'site-24': '1.5rem',
        // Existing expressive values remain available; no existing screen is restyled.
        card: '1.5rem', // 24px — ex. rounded-[1.5rem]
        panel: '2rem', // 32px — ex. rounded-[2rem]
        hero: '2.5rem', // 40px — ex. rounded-[2.5rem]
      },
    },
  },
  plugins: [],
};
