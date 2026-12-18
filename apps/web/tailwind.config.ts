import type { Config } from 'tailwindcss';
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: { colors: { navy: '#0E1A2B', orange: '#FF7A1A', sand: '#A89B86', cream: '#F5F1EA' } },
  },
  plugins: [],
} satisfies Config;
