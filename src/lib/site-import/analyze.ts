import { generateJson } from '../llm';
import type { CrawlResult, CrawledPage } from './crawl';

// Server-only. Turns the crawled pages into a draft the owner reviews before
// anything is saved: business profile, listings/products (with their photos
// and draft captions), services, FAQs and AI Skill details. Only facts
// written on the website; unknown fields stay empty.
//
// Two shapes of "thing the business sells" come out of this:
// - listings: one-of-a-kind, single-price units (a property, a car, a plot) — real estate,
//   auto dealers, home services.
// - products: retail goods bought in a chosen size/variant (a 50ml bottle of perfume, a jar of
//   cream) — shops, fragrance, retail. Maps onto catalog_items (item_type 'product') plus one
//   catalog_variants row per size (see apply.ts), the same table the dashboard's own "Sizes &
//   stock" editor writes to.

export type DraftListing = {
  title: string; description: string; category: string; price: number; price_text: string;
  sub_city: string; address: string; bedrooms: string; bathrooms: string; size_m2: string; floor: string;
  finishing: string; handover_date: string; features: string[];
  photos: { image_id: string; caption: string }[]; source_url: string;
};
export type DraftProduct = {
  title: string; brand: string; description: string; category: string; concentration: string;
  // Scent notes: filled as top_notes/heart_notes/base_notes only when the page itself breaks them
  // into that pyramid; otherwise the plain list goes in `notes` (most retailers don't break it down
  // db/catalog_schema.sql's attribute_definitions has dedicated top/heart/base fields, but forcing
  // a split the source never stated would be inventing a fact).
  notes: string; top_notes: string; heart_notes: string; base_notes: string;
  product_type: string; inspired_by: string; family: string;
  in_stock: boolean; sizes: { label: string; price: number }[];
  photos: { image_id: string; caption: string }[]; source_url: string;
};
export type Draft = {
  business: { name: string; description: string; phone: string; email: string; address: string; city: string; hours: string };
  listings: DraftListing[];
  products: DraftProduct[];
  services: { name: string; description: string; price: number }[];
  faqs: { question: string; answer: string }[];
  skills: Record<string, string>;
  about: string;
};

// Skill keys from db/skills.sql whose owner details a website often states.
export const IMPORTABLE_SKILLS: Record<string, string> = {
  re_payment_plans: 'payment plans, down payment and installment terms',
  re_location: 'project locations, neighbourhoods, landmarks and directions',
  re_availability: 'which units or properties are available, reserved or sold out',
  re_bank_loans: 'partner banks and bank financing / mortgages',
  re_diaspora: 'how buyers living abroad can buy (foreign currency, remote viewing)',
  re_legal: 'buying process, contracts, title deeds and documents needed',
  re_construction: 'construction progress and handover dates',
  re_site_visit: 'how and when to visit sites or the sales office',
};

const str = { type: 'STRING' };
const LISTING_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: str, description: str, category: str, price: { type: 'NUMBER' }, price_text: str,
    sub_city: str, address: str, bedrooms: str, bathrooms: str, size_m2: str, floor: str, finishing: str,
    handover_date: str, features: { type: 'ARRAY', items: str },
    photos: { type: 'ARRAY', items: { type: 'OBJECT', properties: { image_id: str, caption: str }, required: ['image_id', 'caption'] } },
    source_url: str,
  },
  required: ['title', 'description', 'category', 'price', 'price_text', 'sub_city', 'address', 'bedrooms', 'bathrooms',
    'size_m2', 'floor', 'finishing', 'handover_date', 'features', 'photos', 'source_url'],
};
const PRODUCT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: str, brand: str, description: str, category: str, concentration: str,
    notes: str, top_notes: str, heart_notes: str, base_notes: str,
    product_type: str, inspired_by: str, family: str,
    in_stock: { type: 'BOOLEAN' },
    sizes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { label: str, price: { type: 'NUMBER' } }, required: ['label', 'price'] } },
    photos: { type: 'ARRAY', items: { type: 'OBJECT', properties: { image_id: str, caption: str }, required: ['image_id', 'caption'] } },
    source_url: str,
  },
  required: ['title', 'brand', 'description', 'category', 'concentration', 'notes', 'top_notes', 'heart_notes', 'base_notes',
    'product_type', 'inspired_by', 'family', 'in_stock', 'sizes', 'photos', 'source_url'],
};
const OVERVIEW_SCHEMA = {
  type: 'OBJECT',
  properties: {
    business: {
      type: 'OBJECT',
      properties: { name: str, description: str, phone: str, email: str, address: str, city: str, hours: str },
      required: ['name', 'description', 'phone', 'email', 'address', 'city', 'hours'],
    },
    services: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { name: str, description: str, price: { type: 'NUMBER' } }, required: ['name', 'description', 'price'] },
    },
    faqs: { type: 'ARRAY', items: { type: 'OBJECT', properties: { question: str, answer: str }, required: ['question', 'answer'] } },
    skills: {
      type: 'OBJECT',
      properties: Object.fromEntries(Object.keys(IMPORTABLE_SKILLS).map(key => [key, str])),
      required: Object.keys(IMPORTABLE_SKILLS),
    },
    about: str,
  },
  required: ['business', 'services', 'faqs', 'skills', 'about'],
};
const CATALOG_SCHEMA = {
  type: 'OBJECT',
  properties: { listings: { type: 'ARRAY', items: LISTING_SCHEMA }, products: { type: 'ARRAY', items: PRODUCT_SCHEMA } },
  required: ['listings', 'products'],
};

const CATALOG_RULES = (industryLabel: string) => `You are setting up an AI salesperson/receptionist for a ${industryLabel} from its own website.
Extract a structured draft from the pages below. Rules:
- Use ONLY facts written on these pages. Never guess or invent. Leave a field "" (or 0 for numbers, [] for lists,
  false for booleans) when the site does not state it.
- Keep the website's own language and wording (Amharic stays Amharic).
- description: the item's own marketing copy/story as written on the page (what it is, what it's like, why it
  matters — for a perfume this includes the scent story and the perfumer when named) — copy this closely rather
  than condensing it into one line, since this is what the AI will read out loud or quote to a customer who asks
  about it. Leave out lines already captured in their own fields above (price, size, brand, bedrooms, etc.) and
  any "Related products" boilerplate. Up to about 1500 characters.
- Decide per item whether it is a "listing" or a "product":
  * listings: one-of-a-kind, single-price units — a property, unit, car or plot. category is "For Sale" or
    "For Rent" when the site says so, otherwise a short type like "Apartment". price is the listing's full or
    standard price as a plain number (0 if not stated); never a down payment, installment or per-m² figure
    (those belong in the description). bedrooms, bathrooms, floor and size_m2 only when the page states that
    exact number for this listing in words (e.g. "3 bedrooms", "4th floor", "120 m²"); otherwise "". "G+15" is
    a building's height, not a floor.
  * products: retail goods sold by a chosen size or variant — perfumes, cosmetics, packaged goods, anything with
    a size/volume a buyer picks. brand is the maker (e.g. "Dior", "Nishane"), separate from the product's own
    name. category is what the site itself calls it (e.g. "Men", "Women", "Unisex", a product type). concentration
    is EDP/EDT/Parfum/Cologne/Extrait/Attar/Oil when stated, else "".
    Scent notes: if the page itself breaks notes into a pyramid (words like "top/opening", "heart/middle",
    "base/dry down"), put each tier in top_notes/heart_notes/base_notes and leave notes "". Otherwise — the
    common case, one plain list like "Bergamot, Mandarin, Oud" with no tiers — put that whole list in notes and
    leave top_notes/heart_notes/base_notes "". Never split an undifferentiated list into tiers yourself; that
    would be guessing which note fades first, not reading it.
    product_type: one of "Original designer", "Arabic", "Perfume oil", "Inspired-by", "Locally made", "Niche",
    "Body mist", "Bakhoor / incense", "Gift set", "Other" — only when the page's own wording makes it clear, else
    "". Check for "inspired by"/"our version of"/"alternative to"/"compare to" wording FIRST: that means
    "Inspired-by", and inspired_by is the original fragrance it names — regardless of what the brand field says.
    Never label a product "Original designer" when the page itself frames it as an alternative to another
    fragrance; a real designer brand name alone isn't enough without checking for that wording.
    family: 1-2 of "Fresh & citrus", "Aquatic & clean", "Woody & aromatic", "Oud & resinous", "Sweet & gourmand",
    "Amber & spicy", "Floral & powdery", "Leather & smoky", "Musk", "Green" — only when the stated notes or
    description clearly fit one, else "". This groups the scent for browsing; it is your read of the stated
    notes, not a fact to find written on the page.
    sizes: every distinct size/variant this exact product comes in, each with its own price as a plain number
    (e.g. {label:"50ml", price:45000}); if the site shows only one size and one price, that is still one entry.
    in_stock: false only when the page explicitly says out of stock / sold out; true otherwise (most pages don't
    mention stock status, which means in stock).
  Ignore "Related products" / "You may also like" sections — those are teasers for OTHER pages, already covered
  when that other page is read on its own; repeating them here would create duplicates.
  photos: choose image ids from the IMAGES list that clearly show this item (use alt text, nearby text and
  page); at most 8. For each photo write a short caption saying what it shows, based only on its alt text and
  nearby text; "" if unclear. source_url: the page the item came from.`;

function renderPages(pages: CrawledPage[]) {
  return pages.map(page => `=== PAGE ${page.url} — ${page.title}\n${page.text}`).join('\n\n');
}
function renderImages(images: CrawlResult['images']) {
  return images.map(image => `${image.id}: alt="${image.alt}" near="${image.context}" on ${image.page}`).join('\n') || 'none';
}

/** One pass over every crawled page: business profile, services, FAQs and AI Skill details, plus
 * any listings/products those same pages happen to show (small sites with no separate catalog
 * pages). Large catalogs get their items from analyzeCatalogBatch instead — see run.ts. */
export async function analyzeSite(crawl: CrawlResult, industryLabel: string): Promise<Draft> {
  const skillLines = Object.entries(IMPORTABLE_SKILLS).map(([key, what]) => `- ${key}: ${what}`).join('\n');
  const prompt = `${CATALOG_RULES(industryLabel)}
- services: bookable services such as site visits or consultations (not the listings/products themselves).
- faqs: question/answer pairs the site states or clearly answers (at most 15).
- skills: for each key, the business's concrete details on that topic from the site (terms, numbers, names,
  steps, dates), else "". Generic marketing claims ("reliable, transparent service") are not details: use "".
${skillLines}
- about: 2-4 sentences about the company (history, experience, achievements) from the site, else "".
- business.hours: opening hours as written, else "".

CONTACT LINKS FOUND: phones ${crawl.phones.join(', ') || 'none'}; emails ${crawl.emails.join(', ') || 'none'}

IMAGES:
${renderImages(crawl.images)}

PAGES:
${renderPages(crawl.pages)}`;
  const schema = {
    type: 'OBJECT',
    properties: { ...OVERVIEW_SCHEMA.properties, listings: CATALOG_SCHEMA.properties.listings, products: CATALOG_SCHEMA.properties.products },
    required: [...OVERVIEW_SCHEMA.required, 'listings', 'products'],
  };
  const draft = await generateJson<Draft>(prompt, schema);
  return groundDraft(draft, crawl);
}

/** listings+products only, for one batch of (usually catalog/product) pages — keeps each Gemini
 * call's input and output small enough to stay reliable on a 100+ page catalog. Merge the
 * returned arrays across batches into the Draft from analyzeSite. */
export async function analyzeCatalogBatch(pages: CrawledPage[], images: CrawlResult['images'], industryLabel: string): Promise<{ listings: DraftListing[]; products: DraftProduct[] }> {
  const prompt = `${CATALOG_RULES(industryLabel)}

IMAGES:
${renderImages(images)}

PAGES:
${renderPages(pages)}`;
  const result = await generateJson<{ listings: DraftListing[]; products: DraftProduct[] }>(prompt, CATALOG_SCHEMA);
  const pageText = new Map(pages.map(page => [page.url, page.text]));
  const known = new Set(images.map(image => image.id));
  return {
    listings: groundListings(result.listings, pageText, known),
    products: groundProducts(result.products, pageText, known),
  };
}

function groundDraft(draft: Draft, crawl: CrawlResult): Draft {
  const pageText = new Map(crawl.pages.map(page => [page.url, page.text]));
  const known = new Set(crawl.images.map(image => image.id));
  draft.listings = groundListings(draft.listings, pageText, known);
  draft.products = groundProducts(draft.products, pageText, known);
  return draft;
}

function groundListings(listings: DraftListing[], pageText: Map<string, string>, known: Set<string>): DraftListing[] {
  const allText = [...pageText.values()].join('\n');
  return (listings ?? []).filter(listing => listing.title?.trim()).map(listing => grounded({
    ...listing, photos: (listing.photos ?? []).filter(photo => known.has(photo.image_id)).slice(0, 8),
  }, pageText.get(listing.source_url) ?? allText));
}

function groundProducts(products: DraftProduct[], pageText: Map<string, string>, known: Set<string>): DraftProduct[] {
  const allText = [...pageText.values()].join('\n');
  return (products ?? []).filter(product => product.title?.trim()).map(product => {
    const text = pageText.get(product.source_url) ?? allText;
    // Drop a size whose price never actually appears on the item's own page — the same
    // "could the model really have read this" guard `grounded()` applies to listing specs.
    const sizes = (product.sizes ?? []).filter(size => {
      const amount = Number(size.price);
      if (!Number.isFinite(amount) || amount <= 0) return false;
      const digits = String(Math.round(amount));
      return text.includes(digits) || text.replace(/,/g, '').includes(digits);
    });
    return { ...product, sizes, photos: (product.photos ?? []).filter(photo => known.has(photo.image_id)).slice(0, 8) };
  }).filter(product => product.sizes.length > 0);
}

// Words that must appear on the listing's page for each number to be kept.
const SPEC_WORDS: Record<'bedrooms' | 'bathrooms' | 'floor' | 'size_m2', RegExp> = {
  bedrooms: /bed|መኝታ|br\b|studio/i,
  bathrooms: /bath|shower|toilet|መታጠቢያ|ሽንት/i,
  floor: /floor|ፎቅ|level/i,
  size_m2: /m²|m2|sqm|square|ካሬ/i,
};

/**
 * Drops listing numbers the model could not have read on the page: the
 * number must appear in the page text, and so must a word for that kind of
 * number (e.g. "15" plus "floor" for a floor). Catches inventions like
 * "floor 15" from "G+15 building" or bedrooms on a page that never says them.
 */
export function grounded(listing: DraftListing, text: string): DraftListing {
  const result = { ...listing };
  for (const [field, words] of Object.entries(SPEC_WORDS) as [keyof typeof SPEC_WORDS, RegExp][]) {
    const value = String(result[field] ?? '').trim();
    const number = value.match(/\d+(?:[.,]\d+)?/)?.[0];
    if (!value) continue;
    if (!words.test(text) || (number && !new RegExp(`(^|\\D)${number.replace('.', '\\.')}(\\D|$)`).test(text))) result[field] = '';
    else if (number) result[field] = number; // "139 m²" / "3 bedrooms" → the number; units come from the field
  }
  return result;
}
