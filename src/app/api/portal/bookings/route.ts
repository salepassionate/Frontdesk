import { fail, ok, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// My Bookings (APP_SPEC F3): deposit bookings made with this email.
export async function GET() {
  try {
    const user = await requireUser();
    const bookings = await query(
      `select d.id, d.status, d.deposit_amount::float as deposit_amount, d.stripe_payment_intent_id, d.created_at,
              i.id as item_id, i.title, i.category, i.images[1] as image, i.city, i.state,
              b.name as business_name, b.currency
       from item_bookings d join catalog_items i on i.id = d.item_id join businesses b on b.id = d.business_id
       where d.client_email = $1 order by d.created_at desc`,
      [user.email],
    );
    return ok({ bookings, email: user.email });
  } catch (error) { return fail(error); }
}
