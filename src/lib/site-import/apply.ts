import { HttpError } from '../api-server';
import { ITEM_FIELDS, itemValues, parseItem, parseVariant } from '../catalog';
import { query, transaction } from '../db';
import { saveImage } from '../uploads';
import type { VariantUnit } from '@/constants/shop-modules';
import type { CrawledImage } from './crawl';
import { IMPORTABLE_SKILLS, type Draft, type DraftListing, type DraftProduct } from './analyze';
import { safeGet } from './fetch';

// Server-only. Saves the parts of a reviewed website draft the owner kept.
// The browser sends its edited copy of the draft; photo addresses always come
// from the stored crawl (by image id), never from the browser.

export type Selection = {
  business?: Partial<Draft['business']>;
  listings?: DraftListing[];
  products?: DraftProduct[];
  services?: Draft['services'];
  faqs?: Draft['faqs'];
  skills?: Record<string, string>;
  about?: string;
  socials?: boolean;
};

const text = (value: unknown, max: number) => Array.from(String(value ?? '').trim()).slice(0, max).join('');

async function downloadPhoto(src: string) {
  const image = await safeGet(src, { accept: type => type.startsWith('image/'), maxBytes: 5 * 1024 * 1024 }).catch(() => null);
  if (!image) return null;
  try { return await saveImage(image.body); } catch { return null; }
}

function listingItem(listing: DraftListing, images: string[], captions: Record<string, string>) {
  const details = [
    ['Sub-city', listing.sub_city], ['Address', listing.address], ['Bedrooms', listing.bedrooms], ['Bathrooms', listing.bathrooms],
    ['Size (m²)', listing.size_m2], ['Floor', listing.floor], ['Finishing', listing.finishing], ['Handover Date', listing.handover_date],
    ['Price', listing.price ? '' : listing.price_text],
  ].filter(([, value]) => text(value, 200)).map(([key, value]) => ({ key, value: text(value, 200) }));
  return parseItem({
    item_type: 'listing', title: listing.title, description: listing.description, category: listing.category,
    price: listing.price > 0 ? listing.price : 0, price_type: listing.price > 0 ? 'fixed' : 'call_for_price',
    status: 'active', features: listing.features, details, images, photo_captions: captions,
    address: listing.address,
  });
}

/** A size/variant's unit, guessed from how the website wrote its label (db/modules.sql units).
 * No \b before the unit letters: a digit and a letter are both word characters, so "100ml"/"50g"
 * (the normal way these are written, with no space) would never match a leading \b. */
function variantUnit(label: string): VariantUnit {
  const lower = label.toLowerCase();
  if (/\d\s*ml\b|millilit/.test(lower)) return 'ml';
  if (/\btola\b/.test(lower)) return 'tola';
  if (/\d\s*g(?:ram)?s?\b/.test(lower)) return 'gram';
  return 'bottle';
}

function productItem(product: DraftProduct, images: string[], captions: Record<string, string>) {
  // Keys match db/catalog_schema.sql's attribute_definitions labels exactly (case-insensitive
  // match, src/components/dashboard/catalog/attributes.ts) so the Fragrance Profile editor, the
  // storefront and the AI all read these as real fields, not just free-text "Additional details".
  const details = [
    ['Brand', product.brand], ['Type', product.product_type], ['Inspired by', product.inspired_by],
    ['Family', product.family], ['Concentration', product.concentration],
  ].filter(([, value]) => text(value, 200)).map(([key, value]) => ({ key, value: text(value, 200) }));
  // The pyramid (top/heart/base) only when the source gave one; otherwise the plain list under a
  // generic "Notes" row — there's no single "Notes" attribute definition, by design, since forcing
  // one would misrepresent the data as a pyramid the source never stated.
  if (product.top_notes || product.heart_notes || product.base_notes) {
    for (const [key, value] of [['Top notes', product.top_notes], ['Heart notes', product.heart_notes], ['Base notes', product.base_notes]]) {
      if (text(value, 200)) details.push({ key, value: text(value, 200) });
    }
  } else if (text(product.notes, 200)) {
    details.push({ key: 'Notes', value: text(product.notes, 200) });
  }
  const prices = product.sizes.map(size => Number(size.price)).filter(amount => Number.isFinite(amount) && amount > 0);
  const lowest = prices.length ? Math.min(...prices) : 0;
  return parseItem({
    item_type: 'product', title: product.brand ? `${product.brand} ${product.title}`.trim() : product.title,
    description: product.description, category: product.category,
    price: lowest, price_type: prices.length > 1 && new Set(prices).size > 1 ? 'starting_at' : lowest > 0 ? 'fixed' : 'call_for_price',
    status: product.in_stock === false ? 'inactive' : 'active', details, images, photo_captions: captions,
  });
}

export async function applySiteImport(businessId: string, importId: string, selection: Selection) {
  const [run] = await query<{ status: string; crawl: { origin: string; images: CrawledImage[]; socials: Record<string, string> } }>(
    'select status, crawl from site_imports where id = $1 and business_id = $2', [importId, businessId],
  );
  if (!run) throw new HttpError(404, 'Import not found.');
  if (run.status !== 'ready') throw new HttpError(400, run.status === 'imported' ? 'This import was already saved.' : 'This import is not ready yet.');
  const imageSrc = new Map(run.crawl.images.map(image => [image.id, image.src]));

  async function downloadAll(photos: { image_id: string; caption: string }[]) {
    const images: string[] = [];
    const captions: Record<string, string> = {};
    for (const photo of photos.slice(0, 8)) {
      const src = imageSrc.get(photo.image_id);
      const saved = src ? await downloadPhoto(src) : null;
      if (!saved) continue;
      images.push(saved);
      if (text(photo.caption, 300)) captions[saved] = text(photo.caption, 300);
    }
    return { images, captions };
  }

  // Photos download before the transaction: slow network work outside it.
  const listings: { item: ReturnType<typeof parseItem> }[] = [];
  for (const listing of (selection.listings ?? []).slice(0, 50)) {
    const { images, captions } = await downloadAll(listing.photos ?? []);
    listings.push({ item: listingItem(listing, images, captions) });
  }
  const products: { item: ReturnType<typeof parseItem>; sizes: DraftProduct['sizes'] }[] = [];
  for (const product of (selection.products ?? []).slice(0, 300)) {
    if (!product.sizes?.length) continue;
    const { images, captions } = await downloadAll(product.photos ?? []);
    products.push({ item: productItem(product, images, captions), sizes: product.sizes });
  }

  const counts = await transaction(async client => {
    const business = selection.business ?? {};
    const sets: string[] = [];
    const values: unknown[] = [businessId];
    for (const [field, max] of [['phone', 40], ['email', 254], ['address', 200], ['city', 80]] as const) {
      const value = text(business[field], max);
      if (value) { values.push(value); sets.push(`${field} = $${values.length}`); }
    }
    values.push(run.crawl.origin); sets.push(`website = case when website = '' then $${values.length} else website end`);
    if (selection.socials && Object.keys(run.crawl.socials ?? {}).length) {
      values.push(JSON.stringify(run.crawl.socials)); sets.push(`social_links = social_links || $${values.length}::jsonb`);
    }
    await client.query(`update businesses set ${sets.join(', ')}, updated_at = now() where id = $1`, values);

    const placeholders = itemValues(listings[0]?.item ?? products[0]?.item ?? parseItem({ title: 'x' })).map((_, index) => `$${index + 2}`).join(', ');
    for (const { item } of listings) {
      await client.query(`insert into catalog_items (business_id, ${ITEM_FIELDS}) values ($1, ${placeholders})`, [businessId, ...itemValues(item)]);
    }
    let variants = 0;
    for (const { item, sizes } of products) {
      const { rows } = await client.query<{ id: string }>(
        `insert into catalog_items (business_id, ${ITEM_FIELDS}) values ($1, ${placeholders}) returning id`,
        [businessId, ...itemValues(item)],
      );
      const itemId = rows[0].id;
      let sortOrder = 0;
      for (const size of sizes) {
        const label = text(size.label, 60) || 'Standard';
        const price = Number(size.price);
        if (!Number.isFinite(price) || price <= 0) continue;
        // in_stock is one flag per product on the website (pages rarely break it down per size);
        // a modest default quantity when it says in stock, so the item is sellable right away —
        // the owner adjusts the real count once, same as any item added by hand.
        const variant = parseVariant({
          label, price, stock: item.status === 'inactive' ? 0 : 20, unit: variantUnit(label), is_active: item.status !== 'inactive',
        });
        await client.query(
          `insert into catalog_variants (business_id, item_id, label, sku, price, stock, is_active, unit, min_quantity, max_quantity, is_sample, sort_order)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [businessId, itemId, variant.label, variant.sku, variant.price, variant.stock, variant.is_active,
            variant.unit, variant.min_quantity, variant.max_quantity, variant.is_sample, sortOrder],
        );
        if (variant.stock > 0) {
          await client.query(
            `insert into inventory_movements (business_id, variant_id, change, reason, note)
             values ($1, (select id from catalog_variants where item_id = $2 and sort_order = $3), $4, 'restock', 'Imported from website')`,
            [businessId, itemId, sortOrder, variant.stock],
          );
        }
        sortOrder++;
        variants++;
      }
    }
    let services = 0;
    for (const service of (selection.services ?? []).slice(0, 30)) {
      const name = text(service.name, 120);
      if (!name) continue;
      const price = Number(service.price) > 0 ? Math.min(Number(service.price), 100_000_000) : 0;
      await client.query(
        `insert into services (business_id, name, description, price_type, price, category) values ($1, $2, $3, $4, $5, 'From website')`,
        [businessId, name, text(service.description, 2000), price ? 'fixed' : 'call_for_price', price],
      );
      services++;
    }
    let faqs = 0;
    for (const faq of (selection.faqs ?? []).slice(0, 30)) {
      const question = text(faq.question, 300);
      const answer = text(faq.answer, 2000);
      if (!question || !answer) continue;
      await client.query(`insert into faqs (business_id, question, answer, category) values ($1, $2, $3, 'From website')`, [businessId, question, answer]);
      faqs++;
    }
    let skills = 0;
    for (const [key, content] of Object.entries(selection.skills ?? {})) {
      if (!(key in IMPORTABLE_SKILLS) || !text(content, 4000)) continue;
      const known = (await client.query('select 1 from skills where key = $1', [key])).rows.length;
      if (!known) continue;
      await client.query(
        `insert into business_skills (business_id, skill_key, enabled, content) values ($1, $2, true, $3)
         on conflict (business_id, skill_key) where skill_key is not null
         do update set enabled = true, content = excluded.content, updated_at = now()`,
        [businessId, key, text(content, 4000)],
      );
      skills++;
    }
    if (text(selection.about, 4000)) {
      // No unique index covers a custom (skill_key null) title, so re-running an import would
      // otherwise insert another "About us" row every time instead of replacing the old one.
      const updated = await client.query(
        `update business_skills set content = $2, enabled = true, updated_at = now()
         where business_id = $1 and skill_key is null and title = 'About us'`,
        [businessId, text(selection.about, 4000)],
      );
      if (updated.rowCount === 0) {
        await client.query(`insert into business_skills (business_id, title, content, enabled) values ($1, 'About us', $2, true)`,
          [businessId, text(selection.about, 4000)]);
      }
      skills++;
    }
    await client.query(`update site_imports set status = 'imported', updated_at = now() where id = $1`, [importId]);
    return {
      listings: listings.length, products: products.length, variants,
      photos: listings.reduce((sum, { item }) => sum + item.images.length, 0) + products.reduce((sum, { item }) => sum + item.images.length, 0),
      services, faqs, skills,
    };
  });
  return counts;
}
