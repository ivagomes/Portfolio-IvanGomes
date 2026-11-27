/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: '#FAFAFC',
          surface: '#FFFFFF',
          subtle: '#F3F4F8',
          border: '#E4E4EC',
          text: '#111115',
          muted: '#52525B',
          accent: '#31A8FF',
        },
        adobe: {
          ps: '#31A8FF',
          pr: '#EA77FF',
          ae: '#9999FF',
          au: '#00E4B5',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Outfit', 'Inter', 'sans-serif'],
        mono: ['Outfit', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        'studio': '0 20px 50px -12px rgba(17, 17, 21, 0.07)',
        'studio-hover': '0 30px 65px -15px rgba(49, 168, 255, 0.16)',
      },
    },
  },
  plugins: [],
};
