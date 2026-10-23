// Platform defaults for new businesses, kept in one place.

export const DEFAULT_TIMEZONE = process.env.DEFAULT_TIMEZONE?.trim() || 'Africa/Addis_Ababa';
export const DEFAULT_CURRENCY = 'ETB';
/** The languages a new shop's bot offers; the first is the buyers' default (matches the businesses.languages default). */
export const DEFAULT_LANGUAGES = ['am', 'en'];
/** How a currency reads in each language, when it differs from the code. */
export const DEFAULT_CURRENCY_NAMES: Record<string, Record<string, string>> = { ETB: { am: 'ብር' } };
