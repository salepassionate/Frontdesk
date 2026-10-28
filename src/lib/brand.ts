// Per-shop branding (db/branding.sql). Shared by the layout, the API, the Telegram Mini-App and the UI.

export type BrandTheme = 'dark' | 'light' | 'system';
export type BrandFont = 'sans' | 'serif' | 'display' | 'mono';

export type Brand = {
  display_name: string;
  logo_url: string;
  accent: string;
  theme: BrandTheme;
  font?: BrandFont;
  tagline?: string;
  welcome_greeting?: string;
};

export const DEFAULT_ACCENT = '#f59e0b'; // Agar Royal Amber
export const DEFAULT_BRAND: Brand = {
  display_name: '',
  logo_url: '',
  accent: DEFAULT_ACCENT,
  theme: 'dark',
  font: 'sans',
  tagline: '',
  welcome_greeting: '',
};

export const ACCENT_PRESETS = [
  '#f59e0b', // Royal Amber (Default)
  '#e11d48', // Crimson Rose
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#6366f1', // Indigo
  '#8b5cf6', // Violet
  '#2563eb', // Royal Blue
  '#ec4899', // Hot Pink
];

export const FONT_OPTIONS: { id: BrandFont; label: string; preview: string; description: string }[] = [
  { id: 'sans', label: 'Modern Sans (Inter)', preview: 'Inter', description: 'Universal, clean, high readability' },
  { id: 'serif', label: 'Editorial Serif', preview: 'Instrument Serif', description: 'Boutique, luxury, clinic, law firm' },
  { id: 'display', label: 'Bold Display', preview: 'Display', description: 'Eye-catching, trendy, hospitality' },
  { id: 'mono', label: 'Tech Mono', preview: 'Monospace', description: 'Technical, auto, equipment' },
];

const HEX = /^#[0-9a-f]{6}$/i;
const LOGO = /^\/uploads\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/;

/** An uploaded logo, or a real http(s) URL to an external image — never an arbitrary same-origin path. */
function isValidLogoUrl(value: string): boolean {
  if (LOGO.test(value)) return true;
  try {
    return new URL(value).protocol === 'https:' || new URL(value).protocol === 'http:';
  } catch {
    return false;
  }
}

/** Validates stored or submitted brand data; anything invalid falls back to the default value. */
export function cleanBrand(input: unknown): Brand {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const name = typeof raw.display_name === 'string' ? raw.display_name.trim().slice(0, 60) : '';
  const logo = typeof raw.logo_url === 'string' && isValidLogoUrl(raw.logo_url) ? raw.logo_url : '';
  const accent = typeof raw.accent === 'string' && HEX.test(raw.accent) ? raw.accent.toLowerCase() : DEFAULT_ACCENT;
  const theme: BrandTheme = raw.theme === 'light' || raw.theme === 'system' ? raw.theme : 'dark';
  const font: BrandFont = raw.font === 'serif' || raw.font === 'display' || raw.font === 'mono' ? raw.font : 'sans';
  const tagline = typeof raw.tagline === 'string' ? raw.tagline.trim().slice(0, 120) : '';
  const welcome_greeting = typeof raw.welcome_greeting === 'string' ? raw.welcome_greeting.trim().slice(0, 250) : '';

  return { display_name: name, logo_url: logo, accent, theme, font, tagline, welcome_greeting };
}

/** Strict validation for the API: throws a message instead of silently defaulting. */
export function checkBrandPatch(body: Record<string, unknown>): Partial<Brand> {
  const patch: Partial<Brand> = {};
  if ('display_name' in body) {
    const value = String(body.display_name ?? '').trim();
    if (value.length > 60) throw new Error('Display name can be at most 60 characters.');
    patch.display_name = value;
  }
  if ('logo_url' in body) {
    const value = String(body.logo_url ?? '');
    if (value && !isValidLogoUrl(value)) {
      throw new Error('Upload the logo through the form (PNG, JPG, WebP or GIF) or give a direct image URL.');
    }
    patch.logo_url = value;
  }
  if ('accent' in body) {
    const value = String(body.accent ?? '');
    if (!HEX.test(value)) throw new Error('Accent colour must be a hex colour like #10b981.');
    patch.accent = value.toLowerCase();
  }
  if ('theme' in body) {
    if (body.theme !== 'dark' && body.theme !== 'light' && body.theme !== 'system') {
      throw new Error('Theme must be dark, light or system.');
    }
    patch.theme = body.theme;
  }
  if ('font' in body) {
    const font = String(body.font ?? '');
    if (font !== 'sans' && font !== 'serif' && font !== 'display' && font !== 'mono') {
      throw new Error('Font must be sans, serif, display or mono.');
    }
    patch.font = font as BrandFont;
  }
  if ('tagline' in body) {
    patch.tagline = String(body.tagline ?? '').trim().slice(0, 120);
  }
  if ('welcome_greeting' in body) {
    patch.welcome_greeting = String(body.welcome_greeting ?? '').trim().slice(0, 250);
  }
  return patch;
}

const channels = (hex: string) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
const mix = (from: number[], to: number[], amount: number) =>
  from.map((value, index) => Math.round(value + (to[index] - value) * amount)).join(' ');

/**
 * CSS custom properties for the shop wrapper's inline style.
 * Produces numeric "r g b" triplets derived from the validated hex color.
 */
export function brandStyle(brand?: Partial<Brand> | null): Record<string, string> {
  if (!brand) return {};
  const styles: Record<string, string> = {};

  // The default accent's values are already hand-tuned into globals.css's :root — skip
  // generating (slightly different, mix()-derived) inline overrides for the common case
  // of a business that never customized its accent, so a future globals.css tweak still
  // reaches them. A custom font is still applied independently, below.
  if (brand.accent && HEX.test(brand.accent) && brand.accent.toLowerCase() !== DEFAULT_ACCENT) {
    const accent = channels(brand.accent);
    const black = [0, 0, 0];
    Object.assign(styles, {
      '--accent': accent.join(' '),
      '--accent-bright': mix(accent, [255, 255, 255], 0.22),
      '--accent-rose': accent.join(' '),
      '--accent-dark': mix(accent, black, 0.3),
      '--accent-deeper': mix(accent, black, 0.45),
      '--accent-night': mix(accent, black, 0.75),
      '--sb-3': mix([13, 11, 14], accent, 0.08),
      '--sb-4': mix([13, 11, 14], accent, 0.15),
    });
  }

  if (brand.font === 'serif') {
    styles['--font-sans'] = '"Instrument Serif", Georgia, serif';
  } else if (brand.font === 'mono') {
    styles['--font-sans'] = 'ui-monospace, monospace';
  }

  return styles;
}
