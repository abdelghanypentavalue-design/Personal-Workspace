/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--bg-color)',
        surface: 'var(--surface)',
        surfaceBorder: 'var(--surface-border)',
        primary: {
          DEFAULT: '#9d4edd',
          light: '#c77dff',
          dark: '#5a189a',
        },
        secondary: {
          DEFAULT: '#00f5d4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        arabic: ['Cairo', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
