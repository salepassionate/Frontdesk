import { fail, ok, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// My Inquiries (APP_SPEC F4): questions sent with this email and the replies.
export async function GET() {
  try {
    const user = await requireUser();
    const inquiries = await query(
      `select q.id, q.message, q.reply, q.replied_at, q.status, q.created_at, i.id as item_id, i.title,
              i.price::float as price, i.price_max::float as price_max, i.price_type, i.images[1] as image, i.city, i.state,
              b.name as business_name, b.phone as business_phone, b.email as business_email, b.currency
       from catalog_inquiries q join catalog_items i on i.id = q.item_id join businesses b on b.id = q.business_id
       where q.client_email = $1 order by q.created_at desc`,
      [user.email],
    );
    return ok({ inquiries });
  } catch (error) { return fail(error); }
}
