import { query } from '../db';
import { INDUSTRIES } from '@/constants';
import { analyzeSite } from './analyze';
import { crawlSite } from './crawl';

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

export async function runSiteImport(id: string, url: string, industryId: string) {
  try {
    const crawl = await crawlSite(url, {
      maxPages: 30,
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
    const industry = INDUSTRIES.find(entry => entry.id === industryId)?.label ?? 'business';
    const draft = await analyzeSite(crawl, industry.toLowerCase());
    await update(id, { status: 'ready', message: 'Ready to review', draft });
  } catch (error) {
    console.error('site import failed', error);
    await update(id, { status: 'failed', message: error instanceof Error ? error.message : 'The import failed.' }).catch(() => undefined);
  }
}
