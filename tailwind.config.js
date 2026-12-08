/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}', './lib/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FFF4E6',
          100: '#FFE5C2',
          200: '#FFCB85',
          300: '#FFAD4D',
          400: '#FF9124',
          500: '#F57C00',
          600: '#E06A00',
          700: '#B95400',
          800: '#8F4100',
          900: '#6B3100',
        },
        cream: {
          50: '#FFFDF9',
          100: '#FFF8EE',
          200: '#FDEFD9',
          300: '#F6E0BD',
        },
        ink: '#2B1B0E',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 12px 32px -14px rgba(120, 60, 0, 0.22)',
        glow: '0 10px 28px -8px rgba(245, 124, 0, 0.55)',
      },
    },
  },
  plugins: [],
};
