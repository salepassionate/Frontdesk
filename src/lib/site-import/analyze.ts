import { generateJson } from '../gemini';
import type { CrawlResult } from './crawl';

// Server-only. Turns the crawled pages into a draft the owner reviews before
// anything is saved: business profile, listings (with their photos and
// draft captions), services, FAQs and AI Skill details. Only facts written
// on the website; unknown fields stay empty.

export type DraftListing = {
  title: string; description: string; category: string; price: number; price_text: string;
  sub_city: string; address: string; bedrooms: string; bathrooms: string; size_m2: string; floor: string;
  finishing: string; handover_date: string; features: string[];
  photos: { image_id: string; caption: string }[]; source_url: string;
};
export type Draft = {
  business: { name: string; description: string; phone: string; email: string; address: string; city: string; hours: string };
  listings: DraftListing[];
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
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    business: {
      type: 'OBJECT',
      properties: { name: str, description: str, phone: str, email: str, address: str, city: str, hours: str },
      required: ['name', 'description', 'phone', 'email', 'address', 'city', 'hours'],
    },
    listings: {
      type: 'ARRAY',
      items: {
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
      },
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
  required: ['business', 'listings', 'services', 'faqs', 'skills', 'about'],
};

export async function analyzeSite(crawl: CrawlResult, industryLabel: string): Promise<Draft> {
  const pages = crawl.pages.map(page => `=== PAGE ${page.url} — ${page.title}\n${page.text}`).join('\n\n');
  const images = crawl.images.map(image => `${image.id}: alt="${image.alt}" near="${image.context}" on ${image.page}`).join('\n');
  const skillLines = Object.entries(IMPORTABLE_SKILLS).map(([key, what]) => `- ${key}: ${what}`).join('\n');
  const prompt = `You are setting up an AI receptionist for a ${industryLabel} from its own website.
Extract a structured draft from the pages below. Rules:
- Use ONLY facts written on these pages. Never guess or invent. Leave a field "" (or 0 for numbers, [] for lists) when the site does not state it.
- Keep the website's own language and wording (Amharic stays Amharic).
- listings: every distinct property, project, unit type or product the business sells or rents, with its own details.
  category is "For Sale" or "For Rent" when the site says so, otherwise a short type like "Apartment".
  price is the listing's full or standard price as a plain number in the currency shown (0 if not stated);
  never a down payment, installment or per-m² price (those belong in the description). price_text is that price as written.
  bedrooms, bathrooms, floor and size_m2 only when the page states that number for this listing in words
  (e.g. "3 bedrooms", "4th floor", "120 m²"); otherwise "". "G+15" is a building's height, not a floor.
  photos: choose image ids from the IMAGES list that clearly show this listing (use alt text, nearby text and page); at most 8.
  For each photo write a short caption saying what it shows, based only on its alt text and nearby text; "" if unclear.
  source_url: the page the listing came from.
- services: bookable services such as site visits or consultations (not the listings themselves).
- faqs: question/answer pairs the site states or clearly answers (at most 15).
- skills: for each key, the business's concrete details on that topic from the site (terms, numbers, names,
  steps, dates), else "". Generic marketing claims ("reliable, transparent service") are not details: use "".
${skillLines}
- about: 2-4 sentences about the company (history, experience, achievements) from the site, else "".
- business.hours: opening hours as written, else "".

CONTACT LINKS FOUND: phones ${crawl.phones.join(', ') || 'none'}; emails ${crawl.emails.join(', ') || 'none'}

IMAGES:
${images || 'none'}

PAGES:
${pages}`;
  const draft = await generateJson<Draft>(prompt, SCHEMA);
  const known = new Set(crawl.images.map(image => image.id));
  const pageText = new Map(crawl.pages.map(page => [page.url, page.text]));
  const allText = crawl.pages.map(page => page.text).join('\n');
  draft.listings = (draft.listings ?? []).filter(listing => listing.title?.trim()).map(listing => grounded({
    ...listing, photos: (listing.photos ?? []).filter(photo => known.has(photo.image_id)).slice(0, 8),
  }, pageText.get(listing.source_url) ?? allText));
  return draft;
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
