import type { Config } from 'tailwindcss';

// Agar design tokens (docs/APP_SPEC.md §1.3): near-black surfaces, per-tenant brand accent.
const HUES = ['red', 'orange', 'amber', 'green', 'emerald', 'teal', 'sky', 'blue', 'indigo', 'violet', 'purple'];
/** A colour backed by an "r g b" CSS variable, so Tailwind's /opacity modifiers keep working. */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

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
        // Every surface/text/accent colour is a CSS variable (src/styles/globals.css) so a shop
        // can pick its own accent and theme (db/branding.sql). :root holds the original look.
        white: v('white'),
        gray: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(shade => [shade, v(`gray-${shade}`)])),
        ink: {
          950: v('ink-950'), // landing background
          900: v('ink-900'), // app page background
          850: v('ink-850'),
          800: v('ink-800'), // cards
          750: v('ink-750'),
          700: v('ink-700'), // borders
          600: v('ink-600'),
          500: v('ink-500'),
        },
        field: v('field'), // inputs (slate-blue-grey)
        brand: {
          DEFAULT: v('accent'),
          bright: v('c-bright'),
          rose: v('accent-rose'),
          dark: v('accent-dark'),
          deeper: v('accent-deeper'),
          night: v('accent-night'),
        },
        muted: v('muted'),
        ...Object.fromEntries(HUES.map(hue => [hue, Object.fromEntries([200, 300, 400].map(shade => [shade, v(`h-${hue}-${shade}`)]))])),
      },
      borderRadius: { card: '16px', field: '10px' },
      boxShadow: {
        glow: '0 0 24px -4px rgb(var(--accent) / 0.55)',
        'glow-sm': '0 0 12px -2px rgb(var(--accent) / 0.45)',
      },
      backgroundImage: {
        'primary-gradient': 'linear-gradient(90deg, rgb(var(--accent)) 0%, rgb(var(--accent-deeper)) 70%, rgb(var(--accent-night)) 100%)',
        'sidebar-gradient': 'linear-gradient(180deg, rgb(var(--c-sb-1)) 0%, rgb(var(--c-sb-2)) 55%, rgb(var(--c-sb-3)) 85%, rgb(var(--c-sb-4)) 100%)',
        'modal-edge': 'linear-gradient(90deg, rgb(var(--accent)), #22c55e, rgb(var(--accent)))',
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
