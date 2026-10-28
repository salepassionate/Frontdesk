import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { ITEM_FIELDS, itemValues, parseItem } from '@/lib/catalog';
import { query, transaction } from '@/lib/db';

// Import Excel (APP_SPEC C3, Flow 21): the browser parses the sheet and sends
// rows; every row is validated again here and all are saved, or none. Each row
// may also carry the business's own product fields (attribute columns, or an
// explicit `details` JSON column) and a `sizes` column ("100 ml:4200; 50 ml:2500")
// with optional per-size stock ("100 ml:4200:3"), plus a `stock` default applied
// to every size that doesn't name its own.

type Row = Record<string, unknown>;
type Attr = { key: string; label: string; kind: string; options: string };

/** The business's fields: turn attribute columns (keys = the normalized labels) into details rows keyed by label. */
function detailsFor(row: Row, attrs: Attr[]): { key: string; value: string }[] {
  const rows: { key: string; value: string }[] = [];
  const optionsOf = (options: string) => { try { return JSON.parse(options) as string[]; } catch { return []; } };
  const match = (options: string[], value: string) => options.find(item => item.trim().toLowerCase() === value.toLowerCase());
  for (const attr of attrs) {
    const raw = row[attr.key];
    if (raw === undefined || raw === null) continue;
    const text = String(raw).trim();
    if (!text) continue;
    const options = optionsOf(attr.options);
    if (attr.kind === 'multi') {
      const kept = text.split(/[;,\n]/).map(part => part.trim()).filter(Boolean)
        .map(part => match(options, part)).filter((part): part is string => Boolean(part));
      if (kept.length) rows.push({ key: attr.label, value: [...new Set(kept)].slice(0, 10).join(', ') });
    } else if (attr.kind === 'choice') {
      const found = match(options, text);
      if (found) rows.push({ key: attr.label, value: found });
    } else {
      rows.push({ key: attr.label, value: text.slice(0, 200) });
    }
  }
  // An optional, explicit `details` column (JSON array of {key, value}) is merged in.
  if (typeof row.details === 'string' && String(row.details).trim()) {
    try {
      const parsed = JSON.parse(String(row.details));
      if (Array.isArray(parsed)) for (const entry of parsed) {
        if (entry && typeof entry === 'object' && 'key' in entry && 'value' in entry) {
          rows.push({ key: String(entry.key).slice(0, 60), value: String(entry.value).slice(0, 200) });
        }
      }
    } catch { /* a malformed details column is ignored */ }
  }
  return rows;
}

/** "100 ml:4200; 50 ml:2500:3" → sizes, applying the row's default stock unless a size names its own. */
function parseSizeColumn(value: unknown, defaultStock: unknown): { label: string; price: number; stock: number }[] {
  const fallback = Number(defaultStock ?? 0);
  const base = Number.isInteger(fallback) && fallback >= 0 ? fallback : 0;
  return String(value ?? '').split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const [label, price, stock] = part.split(':').map(segment => segment.trim());
    const parsedPrice = Number(price);
    if (!label || !Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice >= 100_000_000) return null;
    let stockPerSize = base;
    if (stock !== undefined && stock !== '') {
      const parsedStock = Number(stock);
      if (!Number.isInteger(parsedStock) || parsedStock < 0 || parsedStock > 1_000_000) return null;
      stockPerSize = parsedStock;
    }
    return { label: label.slice(0, 40), price: Math.round(parsedPrice * 100) / 100, stock: stockPerSize };
  }).filter((size): size is { label: string; price: number; stock: number } => Boolean(size)).slice(0, 8);
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    if (!Array.isArray(body.rows) || !body.rows.length) throw new HttpError(400, 'No rows to import.');
    if (body.rows.length > 500) throw new HttpError(400, 'Import at most 500 items at a time.');
    const attrs = await query<Attr>('select key, label, kind, coalesce(options::text, \'[]\') as options from business_attributes($1)', [business.id]);
    const rawRows = body.rows as Row[];
    const items = rawRows.map((row, index) => {
      try { return parseItem({ ...row, images: [], details: detailsFor(row, attrs), agent_id: null }); }
      catch (error) { throw new HttpError(400, `Row ${index + 2}: ${error instanceof Error ? error.message : 'invalid'}`); }
    });
    const sizesList = rawRows.map(row => parseSizeColumn(row.sizes, row.stock));
    const placeholders = itemValues(items[0]).map((_, index) => `$${index + 2}`).join(', ');
    await transaction(async client => {
      for (const [at, item] of items.entries()) {
        const sizes = sizesList[at];
        const price = sizes.length ? Math.min(...sizes.map(size => size.price)) : item.price;
        const priceType = sizes.length ? (sizes.length > 1 ? 'starting_at' : 'fixed') : item.price_type;
        // Sizes replace the item-level price range: clear a stale price_max from the
        // row's own price_type ('range') now that price_type is being overwritten.
        const priceMax = sizes.length ? null : item.price_max;
        const { rows: [row] } = await client.query<{ id: string }>(
          `insert into catalog_items (business_id, ${ITEM_FIELDS}) values ($1, ${placeholders}) returning id`,
          [business.id, ...itemValues({ ...item, price, price_max: priceMax, price_type: priceType })],
        );
        for (const [order, size] of sizes.entries()) {
          const { rows: [variant] } = await client.query<{ id: string }>(
            `insert into catalog_variants (business_id, item_id, label, price, stock, sort_order) values ($1, $2, $3, $4, $5, $6) returning id`,
            [business.id, row.id, size.label, size.price, size.stock, order],
          );
          if (size.stock > 0) {
            await client.query(
              `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, 'restock', 'Excel import')`,
              [business.id, variant.id, size.stock],
            );
          }
        }
      }
    });
    return ok({ imported: items.length }, 201);
  } catch (error) { return fail(error); }
}
