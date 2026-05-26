/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#EEF1F8',
          100: '#D5DDF0',
          200: '#AABAE0',
          300: '#7F96D1',
          400: '#5473C1',
          500: '#2950B2',
          600: '#1E3D8E',
          700: '#1B2E5E',
          800: '#142244',
          900: '#0D162B',
        },
        gold: {
          50: '#FDF8EC',
          100: '#F9EDD0',
          200: '#F2D99F',
          300: '#EBC56E',
          400: '#E4B13D',
          500: '#C9A84C',
          600: '#A8892B',
          700: '#866B1C',
          800: '#644E12',
          900: '#423109',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.06)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.12), 0 8px 24px rgba(0,0,0,0.08)',
      },
    },
  },
  plugins: [],
}
