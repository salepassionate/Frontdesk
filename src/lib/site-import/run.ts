import { query } from '../db';
import { INDUSTRIES } from '@/constants';
import { analyzeSite, analyzeCatalogBatch } from './analyze';
import { crawlSite, type CrawledPage } from './crawl';

// Server-only. One "Import from website" run, started after the API has
// answered (next/server `after`): crawl → analyze → draft ready for review.
// Progress lives in site_imports so the dashboard can poll it.

async function update(id: string, fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  await query(
    `update site_imports set ${keys.map((key, index) => `${key} = $${index + 2}`).join(', ')}, updated_at = now() where id = $1`,
    // toWellFormed: a lone half-emoji anywhere would make Postgres reject the JSON.
    [id, ...keys.map(key => (typeof fields[key] === 'object' && fields[key] !== null ? JSON.stringify(fields[key]).toWellFormed() : fields[key]))],
  );
}

// A storefront's own product/listing page carries one item each, and on a big catalog these
// outnumber every other page combined — batching them keeps each Gemini call's input and output
// small enough to stay reliable (see analyzeCatalogBatch). Everything else (home, about, contact,
// FAQ, a shop/category index) is read in one pass by analyzeSite for the business profile.
const CATALOG_PAGE = /\/(product|products|item|listing|listings|property|properties|unit|units)\//i;
const BATCH_SIZE = 12;

function dedupe<T extends { title: string; source_url: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    const key = `${item.source_url}::${item.title.trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function runSiteImport(id: string, url: string, industryId: string) {
  try {
    const crawl = await crawlSite(url, {
      maxPages: 250,
      onProgress: pagesRead => update(id, { pages_read: pagesRead, message: `Reading your website… ${pagesRead} page${pagesRead === 1 ? '' : 's'}` }),
    });
    const words = crawl.pages.reduce((sum, page) => sum + page.text.split(/\s+/).length, 0);
    if (words < 40) {
      throw new Error('We could read almost no text on this website. It may only show its content with JavaScript; '
        + 'add your details manually instead, or try another page of the site.');
    }
    await update(id, {
      status: 'analyzing', pages_read: crawl.pages.length,
      message: `Read ${crawl.pages.length} pages and ${crawl.images.length} photos. Organising what we found…`,
      crawl: { origin: crawl.origin, images: crawl.images, socials: crawl.socials, phones: crawl.phones, emails: crawl.emails },
    });
    const industry = (INDUSTRIES.find(entry => entry.id === industryId)?.label ?? 'business').toLowerCase();

    const catalogPages = crawl.pages.filter(page => CATALOG_PAGE.test(new URL(page.url).pathname));
    const overviewPages = catalogPages.length ? crawl.pages.filter(page => !catalogPages.includes(page)) : crawl.pages;
    const overviewUrls = new Set(overviewPages.map(page => page.url));
    const overviewImages = catalogPages.length ? crawl.images.filter(image => overviewUrls.has(image.page)) : crawl.images;

    const draft = await analyzeSite({ ...crawl, pages: overviewPages, images: overviewImages }, industry);

    if (catalogPages.length) {
      const batches: CrawledPage[][] = [];
      for (let index = 0; index < catalogPages.length; index += BATCH_SIZE) batches.push(catalogPages.slice(index, index + BATCH_SIZE));
      for (const [index, batch] of batches.entries()) {
        await update(id, { message: `Reading your catalogue… ${Math.min((index + 1) * BATCH_SIZE, catalogPages.length)} of ${catalogPages.length} items` });
        const pageUrls = new Set(batch.map(page => page.url));
        const batchImages = crawl.images.filter(image => pageUrls.has(image.page));
        const result = await analyzeCatalogBatch(batch, batchImages, industry);
        draft.listings.push(...result.listings);
        draft.products.push(...result.products);
      }
      draft.listings = dedupe(draft.listings);
      draft.products = dedupe(draft.products);
    }

    await update(id, { status: 'ready', message: 'Ready to review', draft });
  } catch (error) {
    console.error('site import failed', error);
    await update(id, { status: 'failed', message: error instanceof Error ? error.message : 'The import failed.' }).catch(() => undefined);
  }
}
