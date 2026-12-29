/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          orange: '#FF6B00',
          bright: '#FF8C32',
          dark: '#E85D04',
          soft: '#FFF3E8',
        },
        obsidian: '#101010',
        charcoal: '#1C1C1C',
        surface: '#F7F7F7',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 24px -6px rgba(16, 16, 16, 0.08)',
        'card-hover': '0 14px 36px -10px rgba(16, 16, 16, 0.14)',
        orange: '0 10px 26px -8px rgba(255, 107, 0, 0.45)',
        glass: '0 8px 32px rgba(16, 16, 16, 0.16)',
      },
    },
  },
  plugins: [],
};
