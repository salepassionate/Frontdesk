import { after } from 'next/server';
import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { geminiConfigured } from '@/lib/gemini';
import { FetchBlocked, assertPublicUrl } from '@/lib/site-import/fetch';
import { runSiteImport } from '@/lib/site-import/run';

// "Import from website" (Dashboard › Import): start a run, or read the latest
// run's progress and draft. The crawl and AI analysis continue after this
// response (next/server `after`); the page polls GET.

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [run] = await query(
      `select id, url, status, pages_read, message, draft, crawl->'images' as images, crawl->'socials' as socials, created_at
       from site_imports where business_id = $1 order by created_at desc limit 1`,
      [business.id],
    );
    return ok({ run: run ?? null, configured: geminiConfigured() });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    if (body.ownerConfirmed !== true) throw new HttpError(400, 'Confirm that you own or manage this website.');
    if (!geminiConfigured()) throw new HttpError(400, 'Website import needs GOOGLE_API_KEY (a free Google AI Studio key) on the server.');
    let raw = String(body.url ?? '').trim();
    if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
    let url: URL;
    try { url = new URL(raw); } catch { throw new HttpError(400, 'Enter your website address, e.g. www.yourcompany.com'); }
    try { await assertPublicUrl(url); } catch (error) {
      if (error instanceof FetchBlocked) throw new HttpError(400, error.message);
      throw error;
    }
    const [running] = await query(
      `select 1 from site_imports where business_id = $1 and status in ('crawling', 'analyzing') and updated_at > now() - interval '10 minutes'`,
      [business.id],
    );
    if (running) throw new HttpError(409, 'An import is already running — wait for it to finish.');
    const [run] = await query<{ id: string }>(
      `insert into site_imports (business_id, url, message) values ($1, $2, 'Opening your website…') returning id`, [business.id, url.href],
    );
    after(() => runSiteImport(run.id, url.href, business.industry_id));
    return ok({ id: run.id }, 202);
  } catch (error) { return fail(error); }
}
