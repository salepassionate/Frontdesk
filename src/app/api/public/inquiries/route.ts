import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { sourcedTransaction } from '@/lib/db';
import { inquiryCreated } from '@/lib/events';
import { publicItem } from '@/lib/public-catalog';
import { cleanSource } from '@/lib/traffic';

// "Ask a Question" on an item page (APP_SPEC A5, Flow 8).
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const item = await publicItem(String(body.itemId ?? ''));
    if (!item) throw new HttpError(404, 'This item is no longer available.');
    const name = String(body.name ?? '').trim().slice(0, 120);
    const email = String(body.email ?? '').trim().slice(0, 254);
    const phone = String(body.phone ?? '').trim().slice(0, 40);
    const message = String(body.message ?? '').trim().slice(0, 2000);
    if (name.length < 2) throw new HttpError(400, 'Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
    if (message.length < 5) throw new HttpError(400, 'Write your question.');
    const inquiry = await sourcedTransaction(cleanSource(body.trafficSource), async client => (await client.query<{ id: string }>(
      `insert into catalog_inquiries (item_id, business_id, client_name, client_email, client_phone, message)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [item.id, item.business_id, name, email, phone, message],
    )).rows[0]);
    await inquiryCreated(inquiry.id);
    return ok({ id: inquiry.id }, 201);
  } catch (error) { return fail(error); }
}
