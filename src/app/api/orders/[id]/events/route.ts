import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

const TRACKING_TYPES = ['processing', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'update'];

// "+ Add Tracking Event" (APP_SPEC C7). The buyer sees these in the portal.
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const type = String(body.type ?? 'update');
    const title = String(body.title ?? '').trim().slice(0, 120);
    if (!TRACKING_TYPES.includes(type)) throw new HttpError(400, 'Unknown event type.');
    if (!title) throw new HttpError(400, 'Enter a title.');
    const [order] = await query('select id from item_orders where id = $1 and business_id = $2', [id, business.id]);
    if (!order) throw new HttpError(404, 'Order not found.');
    const [event] = await query(
      `insert into order_events (order_id, type, title, description, location) values ($1, $2, $3, $4, $5)
       returning id, order_id, type, title, description, location, created_at`,
      [id, type, title, String(body.description ?? '').trim().slice(0, 500), String(body.location ?? '').trim().slice(0, 120)],
    );
    return ok({ event }, 201);
  } catch (error) { return fail(error); }
}
