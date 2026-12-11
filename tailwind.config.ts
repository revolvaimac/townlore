import type { Config } from 'tailwindcss';
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F7F3EA', paper: '#FBF8F2', sand: '#E9E1D1', line: '#DDD3C1',
        ink: '#1F2A33', muted: '#5D6872', harbor: '#2F5D7C', harborDark: '#22465E', tide: '#B9CBD6', brick: '#8C4A3C',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
