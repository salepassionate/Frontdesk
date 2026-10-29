import { query } from './db';

// Server-only. Suggests candidates for catalog_item_links (db/catalog_schema.sql) from the
// business's own catalog data — brand, notes and price already on each product — so the owner
// has something to approve instead of hunting through every item by hand. These are suggestions,
// never written on their own; POST /api/catalog/[id]/links is what actually creates a link.

export type LinkSuggestion = { id: string; title: string; price: number; reason: string };
export type Suggestions = { cheaper: LinkSuggestion[]; similar: LinkSuggestion[]; pairs_with: LinkSuggestion[] };

type Row = { id: string; title: string; category: string; details: { key: string; value: string }[]; price: number; from_price: number | null };

const MAX_PER_KIND = 5;
// Items a perfume is naturally sold alongside, rather than a competing bottle.
const PAIR_WORDS = /gift set|giftset|miniature|travel size|rollerball|roll-on|body mist|\bmist\b|sample|decant|discovery set/i;

function detail(details: Row['details'], key: string): string {
  return details.find(row => row.key.toLowerCase() === key.toLowerCase())?.value?.trim() ?? '';
}

function noteWords(notes: string): string[] {
  return [...new Set(notes.toLowerCase().split(/[,/;]+/).map(word => word.trim()).filter(Boolean))];
}

function price(row: Row): number {
  return row.from_price ?? row.price;
}

export async function suggestLinks(businessId: string, itemId: string, excludeIds: Set<string>): Promise<Suggestions> {
  const empty: Suggestions = { cheaper: [], similar: [], pairs_with: [] };
  const rows = await query<Row>(
    `select ci.id, ci.title, ci.category, ci.details, ci.price::float as price,
            (select min(v.price)::float from catalog_variants v where v.item_id = ci.id and v.is_active) as from_price
     from catalog_items ci
     where ci.business_id = $1 and ci.item_type = 'product' and ci.status = 'active'`,
    [businessId],
  );
  const target = rows.find(row => row.id === itemId);
  if (!target) return empty;

  const targetPrice = price(target);
  const targetBrand = detail(target.details, 'Brand').toLowerCase();
  const targetNotes = noteWords(detail(target.details, 'Notes'));
  const others = rows.filter(row => row.id !== itemId && !excludeIds.has(row.id));

  const cheaper = others
    .filter(row => targetPrice > 0 && price(row) > 0 && price(row) < targetPrice)
    .map(row => {
      const brand = detail(row.details, 'Brand').toLowerCase();
      const sameBrand = Boolean(brand) && brand === targetBrand;
      const overlap = noteWords(detail(row.details, 'Notes')).filter(note => targetNotes.includes(note));
      const percentCheaper = Math.round((1 - price(row) / targetPrice) * 100);
      const score = (sameBrand ? 100 : 0) + overlap.length * 10 + percentCheaper;
      const reason = sameBrand ? `Same brand, ${percentCheaper}% cheaper`
        : overlap.length ? `Shares ${overlap.length} note${overlap.length > 1 ? 's' : ''}, ${percentCheaper}% cheaper`
        : `${percentCheaper}% cheaper`;
      return { score, suggestion: { id: row.id, title: row.title, price: price(row), reason } };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_PER_KIND)
    .map(entry => entry.suggestion);

  const similar = others
    .map(row => {
      const brand = detail(row.details, 'Brand').toLowerCase();
      const sameBrand = Boolean(brand) && brand === targetBrand;
      const overlap = noteWords(detail(row.details, 'Notes')).filter(note => targetNotes.includes(note));
      return { row, sameBrand, overlap };
    })
    .filter(entry => entry.overlap.length > 0 || (entry.sameBrand && targetNotes.length === 0))
    .sort((a, b) => b.overlap.length - a.overlap.length || Number(b.sameBrand) - Number(a.sameBrand))
    .slice(0, MAX_PER_KIND)
    .map(({ row, overlap, sameBrand }) => ({
      id: row.id, title: row.title, price: price(row),
      reason: overlap.length ? `Shares ${overlap.slice(0, 3).join(', ')}` : sameBrand ? 'Same brand' : '',
    }));

  const pairsWith = others
    .filter(row => PAIR_WORDS.test(row.title) || PAIR_WORDS.test(row.category))
    .slice(0, MAX_PER_KIND)
    .map(row => ({ id: row.id, title: row.title, price: price(row), reason: 'Complementary item' }));

  return { cheaper, similar, pairs_with: pairsWith };
}
