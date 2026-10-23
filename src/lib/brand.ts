// Per-shop branding (db/branding.sql). No server-only imports: shared by the layout, the API and the UI.

export type BrandTheme = 'dark' | 'light' | 'system';
export type Brand = { display_name: string; logo_url: string; accent: string; theme: BrandTheme };

export const DEFAULT_ACCENT = '#dc2626';
export const DEFAULT_BRAND: Brand = { display_name: '', logo_url: '', accent: DEFAULT_ACCENT, theme: 'dark' };
export const ACCENT_PRESETS = ['#dc2626', '#ea580c', '#d97706', '#16a34a', '#0d9488', '#2563eb', '#7c3aed', '#db2777'];

const HEX = /^#[0-9a-f]{6}$/i;
const LOGO = /^\/uploads\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/;

/** Validates stored or submitted brand data; anything invalid falls back to the default value. */
export function cleanBrand(input: unknown): Brand {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const name = typeof raw.display_name === 'string' ? raw.display_name.trim().slice(0, 40) : '';
  const logo = typeof raw.logo_url === 'string' && LOGO.test(raw.logo_url) ? raw.logo_url : '';
  const accent = typeof raw.accent === 'string' && HEX.test(raw.accent) ? raw.accent.toLowerCase() : DEFAULT_ACCENT;
  const theme: BrandTheme = raw.theme === 'light' || raw.theme === 'system' ? raw.theme : 'dark';
  return { display_name: name, logo_url: logo, accent, theme };
}

/** Strict validation for the API: throws a message instead of silently defaulting. */
export function checkBrandPatch(body: Record<string, unknown>): Partial<Brand> {
  const patch: Partial<Brand> = {};
  if ('display_name' in body) {
    const value = String(body.display_name ?? '').trim();
    if (value.length > 40) throw new Error('Display name can be at most 40 characters.');
    patch.display_name = value;
  }
  if ('logo_url' in body) {
    const value = String(body.logo_url ?? '');
    if (value && !LOGO.test(value)) throw new Error('Upload the logo through the form (PNG, JPG, WebP or GIF).');
    patch.logo_url = value;
  }
  if ('accent' in body) {
    const value = String(body.accent ?? '');
    if (!HEX.test(value)) throw new Error('Accent colour must be a hex colour like #dc2626.');
    patch.accent = value.toLowerCase();
  }
  if ('theme' in body) {
    if (body.theme !== 'dark' && body.theme !== 'light' && body.theme !== 'system') throw new Error('Theme must be dark, light or system.');
    patch.theme = body.theme;
  }
  return patch;
}

const channels = (hex: string) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
const mix = (from: number[], to: number[], amount: number) => from.map((value, index) => Math.round(value + (to[index] - value) * amount)).join(' ');

/**
 * CSS custom properties for the wrapper's inline style. Only numeric "r g b" triplets derived
 * from a validated #rrggbb are produced, so nothing user-typed reaches CSS. Empty for the default
 * accent, which leaves the stylesheet's :root values (today's look) untouched.
 */
export function brandStyle(brand: Brand): Record<string, string> {
  if (!HEX.test(brand.accent) || brand.accent.toLowerCase() === DEFAULT_ACCENT) return {};
  const accent = channels(brand.accent);
  const black = [0, 0, 0];
  return {
    '--accent': accent.join(' '),
    '--accent-bright': mix(accent, [255, 255, 255], 0.18),
    '--accent-rose': accent.join(' '),
    '--accent-dark': mix(accent, black, 0.3),
    '--accent-deeper': mix(accent, black, 0.42),
    '--accent-night': mix(accent, black, 0.73),
    '--sb-3': mix([13, 11, 14], accent, 0.075),
    '--sb-4': mix([13, 11, 14], accent, 0.14),
  };
}
