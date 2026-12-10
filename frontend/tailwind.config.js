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
      },
    },
  },
  plugins: [],
};