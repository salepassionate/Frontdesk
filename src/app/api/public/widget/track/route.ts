import { fail, ok, readJson } from '@/lib/api-server';
import { query } from '@/lib/db';

// Embedded widget counters: an impression when the launcher loads on a page,
// an interaction when a visitor opens it.
export async function POST(request: Request) {
  try {
    const { widgetId, kind } = await readJson(request);
    if (typeof widgetId === 'string' && /^[0-9a-f-]{36}$/i.test(widgetId) && (kind === 'impression' || kind === 'interaction')) {
      const column = kind === 'impression' ? 'impressions' : 'interactions';
      await query(`update widgets set ${column} = ${column} + 1 where id = $1 and is_active`, [widgetId]);
    }
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}
