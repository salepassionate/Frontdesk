import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { query, sourcedTransaction } from '@/lib/db';
import { presentationLead } from '@/lib/events';
import { cleanSource } from '@/lib/traffic';

// The AI presentation's closing slide: a caller leaves name + phone for a
// call back. Saved as a lead; the business gets a notification and an email.
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const businessId = String(body.businessId ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(businessId)) throw new HttpError(400, 'Unknown business.');
    const name = String(body.name ?? '').trim().slice(0, 120);
    const phone = String(body.phone ?? '').trim().slice(0, 40);
    const interest = String(body.interest ?? '').trim().slice(0, 300);
    if (name.length < 2) throw new HttpError(400, 'Enter your name.');
    if ((phone.match(/\d/g) ?? []).length < 7) throw new HttpError(400, 'Enter a phone number we can call.');
    const [business] = await query('select 1 from businesses where id = $1 and is_active', [businessId]);
    if (!business) throw new HttpError(404, 'Unknown business.');
    const lead = await sourcedTransaction(cleanSource(body.trafficSource), async client => (await client.query<{ id: string }>(
      `insert into leads (business_id, name, phone, interest, notes) values ($1, $2, $3, $4, 'Left on the AI presentation') returning id`,
      [businessId, name, phone, interest],
    )).rows[0]);
    await presentationLead(lead.id).catch(error => console.error('lead notification failed', error));
    return ok({ ok: true }, 201);
  } catch (error) { return fail(error); }
}
