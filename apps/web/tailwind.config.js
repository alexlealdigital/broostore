/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // identidade broo (logo nov/2026): tinta, crista e creme
        broo: {
          ink: '#14182B',
          'ink-2': '#1E2442',
          crista: '#E0452B',
          'crista-2': '#F0624A',
          creme: '#F6F1E7',
        },
        // cor de acao = crista da broo (antes era azul); 600 e 700 passam AA com texto branco
        brand: {
          50: '#FDF1EE',
          100: '#FBE0DA',
          200: '#F6BFB3',
          300: '#F09A88',
          400: '#F0624A',
          500: '#E0452B',
          600: '#C8371F',
          700: '#A82E1A',
          800: '#872513',
          900: '#5E1A0B',
        },
        accent: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
        },
        ink: {
          DEFAULT: '#111827',
          soft: '#374151',
          muted: '#6B7280',
        },
        surface: {
          DEFAULT: '#F9FAFB',
          alt: '#F3F4F6',
          line: '#E5E7EB',
        },
      },
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(17,24,39,.05), 0 1px 3px rgba(17,24,39,.06)',
        'card-hover': '0 10px 25px -5px rgba(20,24,43,.15), 0 4px 10px -4px rgba(17,24,39,.08)',
        pop: '0 20px 40px -12px rgba(17,24,39,.25)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        acordar: {
          '0%': { transform: 'rotate(-10deg) scale(.9)', opacity: '0' },
          '60%': { transform: 'rotate(6deg) scale(1.04)', opacity: '1' },
          '100%': { transform: 'rotate(0) scale(1)', opacity: '1' },
        },
        'fade-in': { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        acordar: 'acordar .9s cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in .25s ease-out both',
      },
    },
  },
  plugins: [],
};
