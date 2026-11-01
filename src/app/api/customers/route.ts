import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { listCustomers } from '@/lib/customers';

// {Customers} (APP_SPEC C12): one profile per email (phone, then name, when a
// booking has no email), built from the business's appointments, plus the
// customers the sales pipeline knows (Telegram buyers, orders) that have no
// appointment. "Portal Account" = a client account registered with that email.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    return ok(await listCustomers(business.id));
  } catch (error) { return fail(error); }
}
