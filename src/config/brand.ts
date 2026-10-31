/**
 * ============================================================================
 * AGAR PLATFORM — CENTRAL BRAND & THEME CONFIGURATION (SINGLE SOURCE OF TRUTH)
 * ============================================================================
 * 
 * To change the brand name, Amharic label, logo symbol, taglines, contact info,
 * or the ENTIRE visual color palette, edit THIS SINGLE FILE.
 * 
 * Every component (Navbar, Sidebar, Auth, Dashboard, Admin, Mini-App, Landing)
 * imports its brand identity and styling directly from here.
 */

export type ThemePreset = 'emerald' | 'indigo' | 'cyan' | 'amber' | 'crimson';

export interface BrandThemeConfig {
  id: ThemePreset;
  label: string;
  primaryRgb: string;       // e.g. "16 185 129"
  brightRgb: string;        // e.g. "52 211 153"
  darkRgb: string;          // e.g. "5 150 105"
  deeperRgb: string;        // e.g. "4 120 87"
  nightRgb: string;         // e.g. "6 78 59"
  sidebarTint1: string;     // e.g. "10 32 25"
  sidebarTint2: string;     // e.g. "12 44 34"
  primaryHex: string;       // e.g. "#10B981"
  brightHex: string;        // e.g. "#34D399"
  gradientFrom: string;     // Tailwind gradient classes
  gradientTo: string;
}

/** Pre-designed, enterprise-grade color palettes */
export const THEME_PRESETS: Record<ThemePreset, BrandThemeConfig> = {
  emerald: {
    id: 'emerald',
    label: 'Obsidian & Emerald (Trust, Growth & Ethiopian Banking)',
    primaryRgb: '16 185 129',
    brightRgb: '52 211 153',
    darkRgb: '5 150 105',
    deeperRgb: '4 120 87',
    nightRgb: '6 78 59',
    sidebarTint1: '10 32 25',
    sidebarTint2: '12 44 34',
    primaryHex: '#10B981',
    brightHex: '#34D399',
    gradientFrom: 'from-emerald-500',
    gradientTo: 'to-emerald-700',
  },
  indigo: {
    id: 'indigo',
    label: 'Obsidian & Indigo (Silicon Valley Enterprise)',
    primaryRgb: '99 102 241',
    brightRgb: '129 140 248',
    darkRgb: '79 70 229',
    deeperRgb: '67 56 202',
    nightRgb: '49 46 129',
    sidebarTint1: '20 22 45',
    sidebarTint2: '28 31 65',
    primaryHex: '#6366F1',
    brightHex: '#818CF8',
    gradientFrom: 'from-indigo-500',
    gradientTo: 'to-indigo-700',
  },
  cyan: {
    id: 'cyan',
    label: 'Obsidian & Electric Cyan (High-Tech Voice Intelligence)',
    primaryRgb: '6 182 212',
    brightRgb: '34 211 238',
    darkRgb: '8 145 178',
    deeperRgb: '14 116 144',
    nightRgb: '22 78 99',
    sidebarTint1: '8 32 38',
    sidebarTint2: '10 44 52',
    primaryHex: '#06B6D4',
    brightHex: '#22D3EE',
    gradientFrom: 'from-cyan-500',
    gradientTo: 'to-cyan-700',
  },
  amber: {
    id: 'amber',
    label: 'Obsidian & Royal Amber (Telebirr & Hospitality Luxury)',
    primaryRgb: '245 158 11',
    brightRgb: '251 191 36',
    darkRgb: '217 119 6',
    deeperRgb: '180 83 9',
    nightRgb: '120 53 15',
    sidebarTint1: '40 28 10',
    sidebarTint2: '55 38 12',
    primaryHex: '#F59E0B',
    brightHex: '#FBBF24',
    gradientFrom: 'from-amber-500',
    gradientTo: 'to-amber-700',
  },
  crimson: {
    id: 'crimson',
    label: 'Obsidian & Crimson Rose (Bold & High-Energy)',
    primaryRgb: '225 29 72',
    brightRgb: '244 63 94',
    darkRgb: '190 18 60',
    deeperRgb: '159 18 57',
    nightRgb: '76 5 25',
    sidebarTint1: '32 10 18',
    sidebarTint2: '45 12 25',
    primaryHex: '#E11D48',
    brightHex: '#F43F5E',
    gradientFrom: 'from-rose-500',
    gradientTo: 'to-rose-700',
  },
};

const NAME = process.env.NEXT_PUBLIC_APP_NAME?.trim() || 'Weyea';
// No Amharic name yet for Weyea (was 'አጋር' for Agar) - set this once one's chosen, and
// BRAND.fullName below picks it up everywhere automatically.
const AMHARIC_NAME = '';

export const BRAND = {
  // --------------------------------------------------------------------------
  // 1. BRAND IDENTITY
  // --------------------------------------------------------------------------
  name: NAME,
  amharicName: AMHARIC_NAME,
  /** "Name (አማርኛ)" when there's an Amharic name, else just "Name" - use this instead of
   * hand-building "{name} ({amharicName})" so a missing Amharic name never leaves bare "()". */
  fullName: AMHARIC_NAME ? `${NAME} (${AMHARIC_NAME})` : NAME,
  symbol: 'W', // Displayed in the square icon emblem tile
  legalName: 'Weyea Technologies PLC', // placeholder - replace with the real registered entity name

  // --------------------------------------------------------------------------
  // 2. TAGLINES & POSITIONING
  // --------------------------------------------------------------------------
  tagline: 'Your 24/7 Frontdesk Partner',
  heroHeadline: "Your business's 24/7 partner never sleeps.",
  heroSubheadline: 'Handle client calls in Amharic & English, take Telegram orders, and capture leads automatically.',
  description: 'AI voice agents and Telegram Mini Apps that answer every call, book appointments, and capture orders 24/7 for Ethiopian businesses.',

  // --------------------------------------------------------------------------
  // 3. PRODUCT & ASSISTANT FEATURES
  // --------------------------------------------------------------------------
  copilotName: 'Weyea Co-Pilot',
  receptionistName: 'Weyea Receptionist',
  adminTitle: 'Weyea Admin',

  // --------------------------------------------------------------------------
  // 4. CONTACT & DOMAIN
  // --------------------------------------------------------------------------
  domain: 'weyea.xyz',
  contactEmail: 'hello@weyea.xyz', // placeholder - make sure this mailbox actually exists
  supportPhone: '+251 911 000000',

  // --------------------------------------------------------------------------
  // 5. ACTIVE THEME SELECTION
  // Change this single value to switch colors across the entire SaaS:
  // Options: 'emerald' | 'indigo' | 'cyan' | 'amber' | 'crimson'
  // --------------------------------------------------------------------------
  activeTheme: 'amber' as ThemePreset,
};

/**
 * Returns the currently active theme preset object.
 */
export function getActiveTheme(): BrandThemeConfig {
  return THEME_PRESETS[BRAND.activeTheme] || THEME_PRESETS.amber;
}

/**
 * Generates the CSS variable definitions that drive Tailwind and global styles.
 * Injected automatically into the root HTML <head>.
 */
export function getBrandThemeCss(): string {
  const t = getActiveTheme();
  return `
    :root {
      --accent: ${t.primaryRgb};
      --accent-bright: ${t.brightRgb};
      --accent-rose: ${t.darkRgb};
      --accent-dark: ${t.darkRgb};
      --accent-deeper: ${t.deeperRgb};
      --accent-night: ${t.nightRgb};
      --c-bright: ${t.brightRgb};
      --c-sb-3: ${t.sidebarTint1};
      --c-sb-4: ${t.sidebarTint2};
      --sb-3: ${t.sidebarTint1};
      --sb-4: ${t.sidebarTint2};
    }
  `.trim();
}
