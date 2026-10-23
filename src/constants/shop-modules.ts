// Optional shop modules (db/modules.sql). A shop switches each one on in
// Settings › Modules (businesses.modules); the AI only uses a module when it is on.

export const SHOP_MODULES = ['measured_oils', 'samples', 'gift_wrap', 'branches', 'wholesale', 'custom_blends'] as const;
export type ShopModule = (typeof SHOP_MODULES)[number];

export const MODULE_INFO: Record<ShopModule, { name: string; emoji: string; description: string }> = {
  measured_oils: { name: 'Oils by measure', emoji: '🧪', description: 'Sell perfume oils per ml, tola or gram; buyers say how much they want.' },
  samples: { name: 'Samples & decants', emoji: '💧', description: 'Mark small sizes as samples; your AI offers them to buyers who are unsure.' },
  gift_wrap: { name: 'Gift wrapping', emoji: '🎁', description: 'Buyers can ask for gift wrapping and a card note.' },
  branches: { name: 'Branches', emoji: '🏬', description: 'Several shops: buyers pick where to collect.' },
  wholesale: { name: 'Wholesale prices', emoji: '📦', description: 'Lower prices from a quantity, e.g. 10+ bottles.' },
  custom_blends: { name: 'Custom blends', emoji: '⚗️', description: 'Your AI takes custom blend requests; you quote them in Orders.' },
};

/** How a size is sold (catalog_variants.unit). */
export const VARIANT_UNITS = ['bottle', 'ml', 'tola', 'gram'] as const;
export type VariantUnit = (typeof VARIANT_UNITS)[number];

export const MAX_BRANCHES = 20;
export const MAX_PRICE_TIERS = 5;
