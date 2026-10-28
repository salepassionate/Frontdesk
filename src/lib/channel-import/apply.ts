import { HttpError } from '../api-server';
import { query, transaction } from '../db';
import { safeGet } from '../site-import/fetch';
import { saveImage } from '../uploads';
import type { DraftProduct } from './analyze';

// Server-only. Turns the reviewed drafts the owner kept into catalog items with
// sizes (catalog_variants) and photos. Photo addresses always come from the
// stored draft (read from the channel), never from the browser; the browser may
// only change titles and sizes.

export type ApplyRequest = {
  selected: number[];
  use_ai_notes: boolean;
  default_stock: number;
  edits?: Record<string, {
    title?: string;
    sizes?: { label: string; price: number; stock?: number | null }[];
    /** Field key → value; a key not present keeps the drafted value. */
    fields?: Record<string, string>;
  }>;
};

const MAX_PRODUCTS = 200;

type FieldDef = { label: string; kind: 'text' | 'choice' | 'multi' | 'notes' | 'number'; options: string[] };
type FieldMap = Record<string, FieldDef>;
type LegacyDraft = DraftProduct & Record<string, unknown>;

/** The business's fields (including disabled ones) for validating owner edits. */
async function fieldMap(businessId: string): Promise<FieldMap> {
  const rows = await query<{ key: string; label: string; kind: string; options: string }>(
    'select key, label, kind, coalesce(options::text, \'[]\') as options from business_attributes($1, true)',
    [businessId],
  );
  const map: FieldMap = {};
  for (const row of rows) {
    let options: string[] = [];
    try { options = JSON.parse(row.options); } catch { options = []; }
    map[row.key] = { label: row.label, kind: row.kind as FieldDef['kind'], options };
  }
  return map;
}

/** Applies the owner's field edits over a draft's values, validating choices against the field's options. */
function applyFieldEdits(values: Record<string, string>, fields: Record<string, string> | undefined, defs: FieldMap) {
  if (!fields) return values;
  const next = { ...values };
  for (const [key, raw] of Object.entries(fields)) {
    if (!(key in next)) next[key] = '';
    const value = String(raw ?? '').trim();
    const def = defs[key];
    if (!value) { next[key] = ''; continue; }
    if (def) {
      if (def.kind === 'choice' && !def.options.some(option => option.trim().toLowerCase() === value.toLowerCase())) {
        throw new HttpError(400, `"${value}" is not one of the ${def.label} options: ${def.options.slice(0, 8).join(', ')}.`);
      }
      if (def.kind === 'multi') {
        const parts = value.split(',').map(part => part.trim()).filter(Boolean);
        const bad = parts.find(part => !def.options.some(option => option.trim().toLowerCase() === part.toLowerCase()));
        if (bad) throw new HttpError(400, `"${bad}" is not one of the ${def.label} options.`);
        next[key] = parts.join(', ');
        continue;
      }
    }
    next[key] = value;
  }
  return next;
}

/** A zero/invalid price check reused per size (number guard lives in the caller). */
function cleanStock(value: unknown, label: string) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 1_000_000) throw new HttpError(400, `${label} must be a whole number from 0 to 1,000,000.`);
  return number;
}

const text = (value: unknown, max: number) => Array.from(String(value ?? '').trim()).slice(0, max).join('');

/** The draft's field values; drafts made before fields existed carry fixed keys instead. */
function draftFields(draft: DraftProduct): Record<string, string> {
  if (draft.fields) return draft.fields;
  const old = draft as LegacyDraft;
  const join = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value ?? ''));
  return Object.fromEntries(['brand', 'type', 'inspired_by', 'family', 'top_notes', 'heart_notes', 'base_notes', 'concentration', 'gender', 'occasions']
    .map(key => [key, join(old[key])]));
}

/** Which field keys came from general knowledge (old drafts: the notes and family). */
function aiFieldKeys(draft: DraftProduct): string[] {
  return draft.ai_fields ?? ['family', 'top_notes', 'heart_notes', 'base_notes'];
}

/** The item's category: the first value of its first filled "family" (else "type") field. */
function categoryOf(values: Record<string, string>) {
  return (values.family ?? '').split(',')[0].trim() || values.type || '';
}

async function downloadPhoto(src: string) {
  if (!/^https:\/\/[a-z0-9.-]*(telesco\.pe|telegram\.org|t\.me)\//i.test(src)) return null;
  const image = await safeGet(src, { accept: type => type.startsWith('image/'), maxBytes: 5 * 1024 * 1024 }).catch(() => null);
  if (!image) return null;
  try { return await saveImage(image.body); } catch { return null; }
}

export async function applyChannelImport(businessId: string, importId: string, request: ApplyRequest) {
  const [run] = await query<{ status: string; draft: { products: DraftProduct[] } | null; industry_id: string }>(
    `select c.status, c.draft, b.industry_id from channel_imports c join businesses b on b.id = c.business_id
     where c.id = $1 and c.business_id = $2`,
    [importId, businessId],
  );
  if (!run) throw new HttpError(404, 'Import not found.');
  if (run.status === 'applied') throw new HttpError(409, 'These products were already added to your catalog.');
  if (run.status !== 'ready' || !run.draft) throw new HttpError(409, 'This import is not ready yet.');
  const stock = Number(request.default_stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 999) throw new HttpError(400, 'Stock per size must be 0 to 999.');
  const chosen = [...new Set((request.selected ?? []).map(Number))]
    .filter(index => Number.isInteger(index) && run.draft!.products[index])
    .slice(0, MAX_PRODUCTS);
  if (!chosen.length) throw new HttpError(400, 'Choose at least one product to add.');

  // The business's fields: details are stored under each field's label (what the catalog editor and the AI read),
  // and owner field edits are validated against their options.
  const defs = await fieldMap(businessId);
  const labelOf = (key: string) => defs[key]?.label ?? key;

  const items: { title: string; sizes: { label: string; price: number; stock: number }[]; details: { key: string; value: string }[];
    images: string[]; description: string; category: string }[] = [];
  for (const index of chosen) {
    const draft = run.draft.products[index];
    const edit = request.edits?.[String(index)] ?? {};
    const title = text(edit.title ?? draft.title, 120);
    const sizeSource = edit.sizes
      ? edit.sizes
      : draft.sizes.map(size => ({ label: size.label, price: size.price, stock: undefined as number | undefined }));
    const sizes = sizeSource
      .map(size => ({
        label: text(size.label, 40), price: Math.round(Number(size.price) * 100) / 100,
        stock: cleanStock(edit.sizes ? size.stock : undefined, `Stock of "${text(size.label, 40)}"`) ?? stock,
      }))
      .filter(size => size.label && Number.isFinite(size.price) && size.price > 0 && size.price < 100_000_000)
      .slice(0, 8);
    if (!title || !sizes.length) throw new HttpError(400, `Give "${title || 'a product'}" a name and at least one size with a price.`);
    const values = applyFieldEdits(draftFields(draft), edit.fields, defs);
    // Values the AI filled from general knowledge are left out unless the owner chose to use them.
    const unchecked = new Set(draft.ai_notes && !request.use_ai_notes ? aiFieldKeys(draft) : []);
    const details = Object.entries(values)
      .filter(([key, value]) => defs[key] && !unchecked.has(key) && text(value, 200))
      .map(([key, value]) => ({ key: labelOf(key), value: text(value, 200) }));
    const images = (await Promise.all(draft.photos.slice(0, 4).map(downloadPhoto))).filter((url): url is string => Boolean(url));
    items.push({ title, sizes, details, images, description: text(draft.description, 2000), category: categoryOf(values) });
  }

  const created = await transaction(async client => {
    for (const item of items) {
      const from = Math.min(...item.sizes.map(size => size.price));
      const { rows: [row] } = await client.query<{ id: string }>(
        `insert into catalog_items (business_id, item_type, title, description, category, price, price_type, images, details, status)
         values ($1, 'product', $2, $3, $4, $5, $6, $7, $8, 'active') returning id`,
        [businessId, item.title, item.description, text(item.category, 60), from, item.sizes.length > 1 ? 'starting_at' : 'fixed',
          item.images, JSON.stringify(item.details)],
      );
      for (const [order, size] of item.sizes.entries()) {
        const { rows: [variant] } = await client.query<{ id: string }>(
          `insert into catalog_variants (business_id, item_id, label, price, stock, sort_order) values ($1, $2, $3, $4, $5, $6) returning id`,
          [businessId, row.id, size.label, size.price, size.stock, order],
        );
        if (size.stock > 0) {
          await client.query(
            `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, 'restock', 'Telegram channel import')`,
            [businessId, variant.id, size.stock],
          );
        }
      }
    }
    await client.query(`update channel_imports set status = 'applied', created_items = $2, updated_at = now() where id = $1`,
      [importId, items.length]);
    return items.length;
  });
  return { created };
}
