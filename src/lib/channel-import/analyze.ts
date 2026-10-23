import { query } from '../db';
import { generateJson } from '../gemini';
import type { AttributeRow } from '../attributes';
import type { ChannelPost } from './read';

// Server-only. Turns a channel's posts into product drafts the owner reviews:
// one product per item (an item posted twice is merged, latest price wins),
// sizes and prices as written, and values for the business's own product fields
// (business_attributes: the schema and prompt are built from them; choices are
// limited to the field's options). Photos come from the posts the AI points to —
// the AI never writes image URLs. Values for famous products may be filled from
// general knowledge: those fields are listed in ai_fields and flagged ai_notes
// so the owner checks them.

export type DraftProduct = {
  title: string;
  /** Field key → value; 'multi' values are ", "-joined. */
  fields: Record<string, string>;
  description: string; sizes: { label: string; price: number }[];
  photos: string[]; post_ids: number[];
  /** Some field values came from general knowledge rather than the post. */
  ai_notes: boolean;
  /** Which fields those are (the owner can leave them out when importing). */
  ai_fields: string[];
};

type Field = Pick<AttributeRow, 'key' | 'label' | 'kind' | 'options' | 'help'>;
type RawProduct = {
  title?: string; description?: string; sizes?: { label?: string; price?: number }[]; post_ids?: number[]; ai_notes?: boolean;
  fields?: Record<string, unknown>; ai_fields?: unknown[];
};

const MAX_PROMPT_CHARS = 60_000;
const str = { type: 'STRING' };

/** The fields the AI fills for this business, in the owner's order. */
export async function importFields(businessId: string): Promise<Field[]> {
  return query<Field>('select key, label, kind, options, help from business_attributes($1)', [businessId]);
}

function schemaFor(fields: Field[]) {
  const properties: Record<string, object> = {
    title: str, description: str,
    sizes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { label: str, price: { type: 'NUMBER' } }, required: ['label', 'price'] } },
    post_ids: { type: 'ARRAY', items: { type: 'INTEGER' } },
    ai_notes: { type: 'BOOLEAN' },
    ai_fields: { type: 'ARRAY', items: str },
  };
  const required = ['title', 'description', 'sizes', 'post_ids', 'ai_notes', 'ai_fields'];
  if (fields.length) {
    // Every field required (empty is allowed): optional fields tend to be left out.
    properties.fields = {
      type: 'OBJECT',
      properties: Object.fromEntries(fields.map(field => [field.key, field.kind === 'multi' ? { type: 'ARRAY', items: str } : str])),
      required: fields.map(field => field.key),
    };
    required.push('fields');
  }
  return { type: 'OBJECT', properties: { products: { type: 'ARRAY', items: { type: 'OBJECT', properties, required } } }, required: ['products'] };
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

const match = (options: string[], value: string) => options.find(option => option.toLowerCase() === value.trim().toLowerCase()) ?? '';

/** The inspired-by rules apply only to a business with a "type" choice and an "inspired_by" field (keys, not industry). */
function inspiredRules(fields: Field[]) {
  const type = fields.find(field => field.key === 'type' && field.kind === 'choice');
  if (!type || !fields.some(field => field.key === 'inspired_by')) return null;
  const inspired = type.options.find(option => /inspired/i.test(option)) ?? '';
  const original = type.options.find(option => /original/i.test(option)) ?? '';
  return { inspired, original, hasBrand: fields.some(field => field.key === 'brand') };
}

function describeField(field: Field) {
  const help = field.help ? ` (${field.help})` : '';
  if (field.kind === 'choice') return `  - ${field.key} (${field.label}): one of ${field.options.join(' | ')}, or empty${help}`;
  if (field.kind === 'multi') return `  - ${field.key} (${field.label}): an array of any of ${field.options.join(' | ')}, only what the post suggests${help}`;
  if (field.kind === 'number') return `  - ${field.key} (${field.label}): a number written as digits, or empty${help}`;
  if (field.kind === 'notes') return `  - ${field.key} (${field.label}): a short list of notes as written in the post, in English, or empty${help}`;
  return `  - ${field.key} (${field.label}): text as written in the post, or empty${help}`;
}

export async function analyzePosts(posts: ChannelPost[], businessId: string, currency: string): Promise<DraftProduct[]> {
  const fields = await importFields(businessId);
  const inspired = inspiredRules(fields);
  let budget = MAX_PROMPT_CHARS;
  const lines: string[] = [];
  for (const post of posts) {
    const entry = `[post ${post.id}${post.photos.length ? `, ${post.photos.length} photo(s)` : ''}]\n${post.text || '(photo only)'}`;
    if (entry.length > budget) break;
    budget -= entry.length;
    lines.push(entry);
  }
  const inspiredBlock = inspired ? `
  For an inspired-by / copy / "flavor of" product the title${inspired.hasBrand ? ' and brand are' : ' is'} the shop's own (e.g. a post "Name: <line> number 12,
  Flavor: <original>" → title "<Line> No. 12"${inspired.hasBrand ? ', brand "<Line>"' : ''}, type ${inspired.inspired || 'inspired'}, inspired_by = the original). NEVER use the original
  product's name as the title${inspired.hasBrand ? ' or the original house (Dior, Chanel…) as the brand' : ''} of an inspired-by product: customers must not
  think it is the original. Only an ${inspired.original || 'original'} product has the original name${inspired.hasBrand ? ' and brand' : ''}.
  "Inspired by X", "copy of X", "version of X", "X type", "Flavor: X", "Smell: X" means type ${inspired.inspired || 'inspired'} with inspired_by = X written as the
  original's full name when you know it (e.g. "sauvage" → "Dior Sauvage", "good girl" → "Carolina Herrera Good Girl").
  inspired_by is required for every inspired-by product whose post names the original.` : '';
  const prompt = `These are posts from a shop's Telegram channel (Ethiopia; posts may be in Amharic, English or both;
prices are in ${currency}, written like "2500 ብር", "2,500 birr", "ዋጋ 2500").

Extract every PRODUCT the shop sells. Rules:
- One entry per product. If the same product appears in several posts, merge them and keep the newest post's price
  (higher post numbers are newer). Skip posts that are not products (greetings, holidays, delivery notices, ads for other shops).
- title: the name THIS SHOP sells it under, in Latin letters if the post has them, without size or price.${inspiredBlock}
- sizes: each size with its price as written, e.g. [{"label":"50 ml","price":2500},{"label":"100 ml","price":4200}].
  Oils sold by tola or ml: label like "1 tola" or "3 ml". If only one price and no size, use label "Standard". Never invent a price;
  skip a product only if it has no price at all.
- post_ids: the post numbers the product came from (its photos come from these posts).
- fields: the product's details, every key present, empty when the post does not say. Values only as written in the post
  (translate Amharic to English), except where the general-knowledge rule below applies. Never take a name or value from these instructions.
${fields.map(describeField).join('\n')}
- Never invent a product: each product must be named in the text of one of its posts; a photo with no text is not a product
  on its own (attach it via post_ids to the product it belongs to).
- description: one or two sentences in English from what the post says; empty if nothing.
- If the post gives no value for some fields but the product is a famous, well-known one you know well, you may fill those fields
  from general knowledge: then list their keys in ai_fields and set ai_notes = true. Otherwise ai_fields = [] and ai_notes = false.
  Never guess for unknown or local products.

POSTS (newest first):
${lines.join('\n\n')}`;
  const result = await generateJson<{ products: RawProduct[] }>(prompt, schemaFor(fields), { maxOutputTokens: 24_000 });
  const photosOf = new Map(posts.map(post => [post.id, post.photos]));
  return (result.products ?? [])
    .map((product): DraftProduct => {
      const raw = product.fields ?? {};
      const values: Record<string, string> = {};
      for (const field of fields) {
        const given = raw[field.key];
        const text = (Array.isArray(given) ? given.map(String).join(', ') : String(given ?? '')).trim();
        if (field.kind === 'choice') values[field.key] = match(field.options, text);
        else if (field.kind === 'multi') {
          const parts = Array.isArray(given) ? given.map(String) : text.split(',');
          values[field.key] = [...new Set(parts.map(part => match(field.options, part)).filter(Boolean))].join(', ');
        } else if (field.kind === 'number') values[field.key] = text && Number.isFinite(Number(text)) ? text : '';
        else values[field.key] = text.slice(0, 200);
      }
      if (inspired) {
        // Anything "inspired by" another product is an inspired-by product, whatever the model said.
        values.inspired_by = tidyName(values.inspired_by);
        if (values.inspired_by && inspired.inspired) values.type = inspired.inspired;
      }
      const aiFields = (product.ai_fields ?? []).map(String).filter(key => Object.hasOwn(values, key) && values[key]);
      const postIds = (product.post_ids ?? []).map(Number).filter(Number.isInteger);
      return {
        title: tidyName(product.title) || String(product.title ?? '').trim().slice(0, 120),
        fields: values,
        description: String(product.description ?? '').trim(),
        sizes: (product.sizes ?? [])
          .filter(size => Number(size.price) > 0)
          .map(size => ({ label: String(size.label || 'Standard').trim().slice(0, 40), price: Math.round(Number(size.price) * 100) / 100 })),
        post_ids: postIds,
        // Photos only from the posts the product came from, newest post first, at most 4.
        photos: [...new Set([...postIds].sort((a, b) => b - a).flatMap(id => photosOf.get(id) ?? []))].slice(0, 4),
        ai_notes: Boolean(product.ai_notes) || aiFields.length > 0,
        ai_fields: aiFields,
      };
    })
    // Grounding: a product must come from at least one real post that has text.
    .filter(product => product.title && product.sizes.length
      && product.post_ids.some(id => posts.some(post => post.id === id && post.text)));
}
