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
      },
    },
  },
  plugins: [],
};
