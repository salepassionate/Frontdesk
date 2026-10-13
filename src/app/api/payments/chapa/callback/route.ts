import { fail, ok } from '@/lib/api-server';
import { completeCheckout } from '@/lib/payments';

// Chapa calls this (GET ?trx_ref=…&status=…) after a successful payment, so
// the record is created even if the customer closes the tab before coming
// back. Only reachable when APP_URL is public. Its status is not trusted:
// completeCheckout re-verifies with Chapa.
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const txRef = params.get('trx_ref') ?? params.get('tx_ref') ?? '';
    if (!/^fd-[0-9a-f-]{36}$/.test(txRef)) return ok({ ignored: true });
    const { status } = await completeCheckout(txRef);
    return ok({ status });
  } catch (error) { return fail(error); }
}
