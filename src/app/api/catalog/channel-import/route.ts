import { after } from 'next/server';
import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { channelName } from '@/lib/channel-import/read';
import { runChannelImport } from '@/lib/channel-import/run';
import { query } from '@/lib/db';
import { geminiConfigured } from '@/lib/gemini';

// "Import from Telegram channel" (Catalog, setup wizard): start a run, or list the
// latest runs. Reading the channel and the AI analysis continue after this
// response (next/server `after`); the page polls GET /api/catalog/channel-import/[id].

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const imports = await query(
      `select id, channel, status, message, posts_read, created_items, created_at from channel_imports
       where business_id = $1 order by created_at desc limit 5`,
      [business.id],
    );
    return ok({ imports, configured: geminiConfigured() });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const channel = channelName((await readJson(request)).channel);
    if (!geminiConfigured()) throw new HttpError(400, 'Importing needs GOOGLE_API_KEY (a free Google AI Studio key) on the server.');
    const [running] = await query(
      `select 1 from channel_imports where business_id = $1 and status in ('reading', 'analyzing') and updated_at > now() - interval '10 minutes'`,
      [business.id],
    );
    if (running) throw new HttpError(409, 'An import is already running — wait for it to finish.');
    const [run] = await query<{ id: string }>(
      `insert into channel_imports (business_id, channel, message) values ($1, $2, $3) returning id`,
      [business.id, channel, `Opening @${channel}…`],
    );
    after(() => runChannelImport(run.id, channel, business.industry_id, business.currency));
    return ok({ id: run.id }, 202);
  } catch (error) { return fail(error); }
}
