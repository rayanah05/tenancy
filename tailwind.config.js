/** @type {import('tailwindcss').Config} */
// Key wallet palette: ocean blue accent on a calm cool-grey base
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#E8EEF8', 100: '#D9E3F4', 200: '#BFCEEA', 300: '#8EA6D6', 500: '#4A6BB5', 600: '#2C4F9E', 700: '#233F80', 800: '#1B3265' },
        ink: { DEFAULT: '#1B2230', muted: '#536071', line: '#DFE4EC', field: '#98A3B3', soft: '#EEF1F6' },
        canvas: '#F3F6FB',
        ok: { bg: '#E1EDE4', fg: '#2F5D3E', bar: '#9DBFA9' },
        warn: { bg: '#F3EAD2', fg: '#6B5317' },
        bad: { bg: '#F3DEDA', fg: '#8A3B30' },
      },
      fontFamily: {
        sans: ['"Noto Sans"', '"Noto Sans Arabic"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
