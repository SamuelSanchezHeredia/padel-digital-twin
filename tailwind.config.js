/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#111713',
        panel: '#1b231e',
        accent: '#c4f06a',
      },
    },
  },
  plugins: [],
};
