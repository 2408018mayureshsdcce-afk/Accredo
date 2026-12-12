/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          cyan: '#0891B2',
          cyanLight: '#ECFEFF',
          cyanHover: '#0e7490',
          accent: '#38BDF8',
          bg: '#F5F8FC',
          card: '#FFFFFF',
          text: '#1E293B',
          muted: '#94A3B8',
          border: '#EEF2F7',
          dark: '#1E293B',
          light: '#F8FAFC',
          navy: '#0f172a',
          slate: '#1e293b'
        }
      }
    },
  },
  plugins: [],
}
