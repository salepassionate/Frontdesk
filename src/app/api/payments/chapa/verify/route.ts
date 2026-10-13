import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { completeCheckout } from '@/lib/payments';

// The /payments/chapa return page posts the tx_ref after Chapa sends the
// customer back. The ref is unguessable and Chapa is asked for the real
// status, so no sign-in is needed; repeat calls change nothing.
export async function POST(request: Request) {
  try {
    const txRef = String((await readJson(request)).txRef ?? '');
    if (!/^fd-[0-9a-f-]{36}$/.test(txRef)) throw new HttpError(400, 'Invalid payment reference.');
    return ok(await completeCheckout(txRef));
  } catch (error) { return fail(error); }
}
