import type { Config } from 'tailwindcss';

// CallFlow design tokens (docs/APP_SPEC.md §1.3): near-black surfaces, crimson primary.
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        ink: {
          950: '#0a0a0d', // landing background
          900: '#0b0b0f', // app page background
          850: '#101014',
          800: '#131318', // cards
          750: '#17171d',
          700: '#1f1f26', // borders
          600: '#2a2a33',
          500: '#3a3a45',
        },
        field: '#1b1f2b', // inputs (slate-blue-grey)
        crimson: {
          DEFAULT: '#dc2626',
          bright: '#ef4444',
          rose: '#e11d48',
          dark: '#991b1b',
          deeper: '#7f1d1d',
          night: '#3b0a0a',
        },
        muted: '#6b7280',
      },
      borderRadius: { card: '16px', field: '10px' },
      boxShadow: {
        glow: '0 0 24px -4px rgba(220, 38, 38, 0.55)',
        'glow-sm': '0 0 12px -2px rgba(220, 38, 38, 0.45)',
      },
      backgroundImage: {
        'primary-gradient': 'linear-gradient(90deg, #dc2626 0%, #7f1d1d 70%, #3b0a0a 100%)',
        'sidebar-gradient': 'linear-gradient(180deg, #0b0b0f 0%, #0d0b0e 55%, #1c0a0d 85%, #2a0b10 100%)',
        'modal-edge': 'linear-gradient(90deg, #dc2626, #22c55e, #dc2626)',
      },
      keyframes: {
        'toast-in': { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'none' } },
        progress: { from: { transform: 'scaleX(1)' }, to: { transform: 'scaleX(0)' } },
      },
      animation: {
        'toast-in': 'toast-in 180ms ease-out',
        progress: 'progress linear forwards',
      },
    },
  },
  plugins: [],
};

export default config;
