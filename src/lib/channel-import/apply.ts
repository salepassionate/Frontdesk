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
  edits?: Record<string, { title?: string; sizes?: { label: string; price: number }[] }>;
};

const MAX_PRODUCTS = 200;

type LegacyDraft = DraftProduct & Record<string, unknown>;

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
const text = (value: unknown, max: number) => Array.from(String(value ?? '').trim()).slice(0, max).join('');

async function downloadPhoto(src: string) {
  if (!/^https:\/\/[a-z0-9.-]*(telesco\.pe|telegram\.org|t\.me)\//i.test(src)) return null;
  const image = await safeGet(src, { accept: type => type.startsWith('image/'), maxBytes: 5 * 1024 * 1024 }).catch(() => null);
  if (!image) return null;
  try { return await saveImage(image.body); } catch { return null; }
}

function cleanSizes(sizes: unknown) {
  if (!Array.isArray(sizes)) return [];
  return sizes
    .map(size => ({ label: text((size as { label?: unknown }).label, 40), price: Number((size as { price?: unknown }).price) }))
    .filter(size => size.label && Number.isFinite(size.price) && size.price > 0 && size.price < 100_000_000)
    .slice(0, 8);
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

  // The business's fields: details are stored under each field's label (what the catalog editor and the AI read).
  const labels = Object.fromEntries((await query<{ key: string; label: string }>(
    'select key, label from business_attributes($1, true)', [businessId],
  )).map(row => [row.key, row.label]));

  const items: { title: string; sizes: { label: string; price: number }[]; details: { key: string; value: string }[];
    images: string[]; description: string; category: string }[] = [];
  for (const index of chosen) {
    const draft = run.draft.products[index];
    const edit = request.edits?.[String(index)] ?? {};
    const title = text(edit.title ?? draft.title, 120);
    const sizes = cleanSizes(edit.sizes ?? draft.sizes);
    if (!title || !sizes.length) throw new HttpError(400, `Give "${title || 'a product'}" a name and at least one size with a price.`);
    const values = draftFields(draft);
    // Values the AI filled from general knowledge are left out unless the owner chose to use them.
    const unchecked = new Set(draft.ai_notes && !request.use_ai_notes ? aiFieldKeys(draft) : []);
    const details = Object.entries(values)
      .filter(([key, value]) => labels[key] && !unchecked.has(key) && text(value, 200))
      .map(([key, value]) => ({ key: labels[key], value: text(value, 200) }));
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
          [businessId, row.id, size.label, size.price, stock, order],
        );
        if (stock > 0) {
          await client.query(
            `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, 'restock', 'Telegram channel import')`,
            [businessId, variant.id, stock],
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
