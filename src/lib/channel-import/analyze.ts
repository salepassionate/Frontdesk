import { query } from '../db';
import { generateJson } from '../gemini';
import type { ChannelPost } from './read';

// Server-only. Turns a channel's posts into product drafts the owner reviews:
// one product per perfume (a perfume posted twice is merged, latest price wins),
// sizes and prices as written, field values from the industry's standard options
// (attribute_definitions). Photos come from the posts the AI points to — the AI
// never writes image URLs. Notes for famous designer perfumes may be filled from
// general knowledge, flagged ai_notes so the owner checks them.

export type DraftProduct = {
  title: string; brand: string; type: string; inspired_by: string; family: string[];
  top_notes: string; heart_notes: string; base_notes: string; concentration: string; gender: string;
  occasions: string[]; description: string; sizes: { label: string; price: number }[];
  photos: string[]; post_ids: number[]; ai_notes: boolean;
};

const MAX_PROMPT_CHARS = 60_000;
const str = { type: 'STRING' };
const strings = { type: 'ARRAY', items: str };

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    products: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: str, brand: str, type: str, inspired_by: str, family: strings,
          top_notes: str, heart_notes: str, base_notes: str, concentration: str, gender: str, occasions: strings,
          description: str,
          sizes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { label: str, price: { type: 'NUMBER' } }, required: ['label', 'price'] } },
          post_ids: { type: 'ARRAY', items: { type: 'INTEGER' } },
          ai_notes: { type: 'BOOLEAN' },
        },
        // Every field required (empty is allowed): optional fields tend to be left out, e.g. inspired_by.
        required: ['title', 'brand', 'type', 'inspired_by', 'family', 'top_notes', 'heart_notes', 'base_notes', 'concentration',
          'gender', 'occasions', 'description', 'sizes', 'post_ids', 'ai_notes'],
      },
    },
  },
  required: ['products'],
};

async function options(industryId: string) {
  const rows = await query<{ key: string; options: string[] }>(
    `select key, options from attribute_definitions where industry_id = $1 and business_id is null and kind in ('choice', 'multi')`,
    [industryId],
  );
  return Object.fromEntries(rows.map(row => [row.key, row.options]));
}

/** "ORIGINAL HUGO BOSS 100ml" → "Hugo Boss"; "Gucci Gucci Guilty" → "Gucci Guilty" (sizes live in sizes). */
export function tidyName(value: unknown) {
  let name = String(value ?? '').replace(/\b\d+(?:[.,]\d+)?\s?ml\b/gi, '').replace(/\boriginal\b/gi, '')
    .replace(/\b(\S+)(\s+\1\b)+/gi, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '');
  if (name.length > 3 && name === name.toUpperCase() && /[A-Z]/.test(name)) {
    name = name.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase());
  }
  return name.slice(0, 120);
}

export async function analyzePosts(posts: ChannelPost[], industryId: string, currency: string): Promise<DraftProduct[]> {
  const allowed = await options(industryId);
  let budget = MAX_PROMPT_CHARS;
  const lines: string[] = [];
  for (const post of posts) {
    const entry = `[post ${post.id}${post.photos.length ? `, ${post.photos.length} photo(s)` : ''}]\n${post.text || '(photo only)'}`;
    if (entry.length > budget) break;
    budget -= entry.length;
    lines.push(entry);
  }
  const list = (key: string) => (allowed[key] ?? []).join(' | ');
  const prompt = `These are posts from a perfume shop's Telegram channel (Ethiopia; posts may be in Amharic, English or both;
prices are in ${currency}, written like "2500 ብር", "2,500 birr", "ዋጋ 2500").

Extract every PERFUME PRODUCT the shop sells. Rules:
- One entry per product. If the same perfume appears in several posts, merge them and keep the newest post's price
  (higher post numbers are newer). Skip posts that are not products (greetings, holidays, delivery notices, ads for other shops).
- title: the name THIS SHOP sells it under, in Latin letters if the post has them, without size or price.
  For an inspired-by / copy / "flavor of" product the title and brand are the shop's own (e.g. a post "Name: <line> number 12,
  Flavor: <original>" → title "<Line> No. 12", brand "<Line>", type Inspired-by, inspired_by = the original). NEVER use the original
  perfume's name as the title or the original house (Dior, Chanel…) as the brand of an inspired-by product: customers must not
  think it is the original. Only an original designer/Arabic product has the original name and brand.
- sizes: each size with its price as written, e.g. [{"label":"50 ml","price":2500},{"label":"100 ml","price":4200}].
  Oils sold by tola or ml: label like "1 tola" or "3 ml". If only one price and no size, use label "Standard". Never invent a price;
  skip a product only if it has no price at all.
- post_ids: the post numbers the product came from (its photos come from these posts).
- type: one of ${list('type')}. "Inspired by X", "copy of X", "version of X", "X type", "Flavor: X", "Smell: X" means
  Inspired-by with inspired_by = X written as the original's full name when you know it (e.g. "sauvage" → "Dior Sauvage",
  "good girl" → "Carolina Herrera Good Girl"). inspired_by is required for every inspired-by product whose post names the original.
- family (one or two): ${list('family')}
- concentration: one of ${list('concentration')} or empty. gender: one of ${list('gender')} or empty.
- occasions: from ${list('occasions')}, only if the post suggests them.
- brand only if the post writes it (or it is the obvious house of an original, e.g. "Bleu de Chanel" → Chanel); otherwise empty.
  Never take a name or brand from these instructions.
- Never invent a product: each product must be named in the text of one of its posts; a photo with no text is not a product
  on its own (attach it via post_ids to the product it belongs to).
- notes and description only as written in the post, in English (translate Amharic).
- If the post gives no notes but the product is a famous designer or Arabic perfume you know well, you may fill top/heart/base notes
  and family from general knowledge: then set ai_notes = true. Otherwise ai_notes = false. Never guess for unknown or local products.
- description: one or two sentences in English from what the post says; empty if nothing.

POSTS (newest first):
${lines.join('\n\n')}`;
  const result = await generateJson<{ products: Omit<DraftProduct, 'photos'>[] }>(prompt, SCHEMA, { maxOutputTokens: 24_000 });
  const photosOf = new Map(posts.map(post => [post.id, post.photos]));
  return (result.products ?? [])
    .map(product => ({
      ...product,
      // The model may leave optional fields out; the review screen expects every field.
      brand: String(product.brand ?? '').trim(), inspired_by: tidyName(product.inspired_by),
      top_notes: String(product.top_notes ?? '').trim(), heart_notes: String(product.heart_notes ?? '').trim(),
      base_notes: String(product.base_notes ?? '').trim(), description: String(product.description ?? '').trim(),
      post_ids: (product.post_ids ?? []).map(Number).filter(Number.isInteger),
      title: tidyName(product.title) || String(product.title ?? '').trim().slice(0, 120),
      family: (product.family ?? []).filter(value => (allowed.family ?? []).includes(value)).slice(0, 2),
      occasions: (product.occasions ?? []).filter(value => (allowed.occasions ?? []).includes(value)),
      // Anything "inspired by" another perfume is an inspired-by product, whatever the model said.
      type: String(product.inspired_by ?? '').trim() && (allowed.type ?? []).includes('Inspired-by') ? 'Inspired-by'
        : (allowed.type ?? []).includes(product.type) ? product.type : '',
      concentration: (allowed.concentration ?? []).includes(product.concentration) ? product.concentration : '',
      gender: (allowed.gender ?? []).includes(product.gender) ? product.gender : '',
      sizes: (product.sizes ?? [])
        .filter(size => Number(size.price) > 0)
        .map(size => ({ label: String(size.label || 'Standard').trim().slice(0, 40), price: Math.round(Number(size.price) * 100) / 100 })),
      // Photos only from the posts the product came from, newest post first, at most 4.
      photos: [...new Set((product.post_ids ?? []).sort((a, b) => b - a).flatMap(id => photosOf.get(id) ?? []))].slice(0, 4),
      ai_notes: Boolean(product.ai_notes),
    }))
    // Grounding: a product must come from at least one real post that has text.
    .filter(product => product.title && product.sizes.length
      && product.post_ids.some(id => posts.some(post => post.id === id && post.text)));
}
