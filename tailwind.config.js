/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#F1F8F3',
          100: '#DDF3E2', // Mint Green (secondary)
          200: '#BCE4C7',
          300: '#8FCEA2',
          400: '#55AE72',
          500: '#2B8A52',
          600: '#176B3A', // Forest Green (primary)
          700: '#135A31',
          800: '#10482A',
          900: '#0C3820',
        },
        mint: '#DDF3E2',
        canvas: '#F8FAF8',
        ink: {
          DEFAULT: '#202820', // Dark charcoal
          soft: '#4A554B',
          muted: '#7A857B',
        },
        line: '#E3EAE4',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(32,40,32,0.04), 0 4px 16px rgba(32,40,32,0.04)',
        lift: '0 2px 4px rgba(32,40,32,0.05), 0 12px 32px rgba(32,40,32,0.08)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.45s ease-out both',
      },
    },
  },
  plugins: [],
};
