/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', '"Times New Roman"', 'serif'],
      },
      colors: {
        brand: {
          // Formal Academic Navy primary tokens (preserves existing class compatibility across all pages)
          cyan: '#1B365D',
          cyanLight: '#EEF3F9',
          cyanHover: '#122744',
          accent: '#2B5B84',
          gold: '#B45309',
          goldLight: '#FEF3C7',
          bg: '#F6F7FA',
          card: '#FFFFFF',
          text: '#0F172A',
          muted: '#526075',
          border: '#DCE2EC',
          dark: '#0F172A',
          light: '#F8FAFC',
          navy: '#0F223D',
          slate: '#1E293B'
        }
      },
      boxShadow: {
        academic: '0 1px 2px 0 rgba(15, 23, 42, 0.05), 0 1px 3px 0 rgba(15, 23, 42, 0.04)',
        'academic-md': '0 4px 12px -2px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)'
      }
    },
  },
  plugins: [],
}
