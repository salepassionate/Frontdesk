import { HttpError } from '../api-server';
import { ITEM_FIELDS, itemValues, parseItem } from '../catalog';
import { query, transaction } from '../db';
import { saveImage } from '../uploads';
import type { CrawledImage } from './crawl';
import { IMPORTABLE_SKILLS, type Draft, type DraftListing } from './analyze';
import { safeGet } from './fetch';

// Server-only. Saves the parts of a reviewed website draft the owner kept.
// The browser sends its edited copy of the draft; photo addresses always come
// from the stored crawl (by image id), never from the browser.

export type Selection = {
  business?: Partial<Draft['business']>;
  listings?: DraftListing[];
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

export async function applySiteImport(businessId: string, importId: string, selection: Selection) {
  const [run] = await query<{ status: string; crawl: { origin: string; images: CrawledImage[]; socials: Record<string, string> } }>(
    'select status, crawl from site_imports where id = $1 and business_id = $2', [importId, businessId],
  );
  if (!run) throw new HttpError(404, 'Import not found.');
  if (run.status !== 'ready') throw new HttpError(400, run.status === 'imported' ? 'This import was already saved.' : 'This import is not ready yet.');
  const imageSrc = new Map(run.crawl.images.map(image => [image.id, image.src]));

  // Photos download before the transaction: slow network work outside it.
  const listings: { item: ReturnType<typeof parseItem> }[] = [];
  for (const listing of (selection.listings ?? []).slice(0, 50)) {
    const images: string[] = [];
    const captions: Record<string, string> = {};
    for (const photo of (listing.photos ?? []).slice(0, 8)) {
      const src = imageSrc.get(photo.image_id);
      const saved = src ? await downloadPhoto(src) : null;
      if (!saved) continue;
      images.push(saved);
      if (text(photo.caption, 300)) captions[saved] = text(photo.caption, 300);
    }
    listings.push({ item: listingItem(listing, images, captions) });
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

    const placeholders = itemValues(listings[0]?.item ?? parseItem({ title: 'x' })).map((_, index) => `$${index + 2}`).join(', ');
    for (const { item } of listings) {
      await client.query(`insert into catalog_items (business_id, ${ITEM_FIELDS}) values ($1, ${placeholders})`, [businessId, ...itemValues(item)]);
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
      await client.query(`insert into business_skills (business_id, title, content, enabled) values ($1, 'About us', $2, true)`,
        [businessId, text(selection.about, 4000)]);
      skills++;
    }
    await client.query(`update site_imports set status = 'imported', updated_at = now() where id = $1`, [importId]);
    return { listings: listings.length, photos: listings.reduce((sum, { item }) => sum + item.images.length, 0), services, faqs, skills };
  });
  return counts;
}
