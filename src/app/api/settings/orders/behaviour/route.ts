import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Settings > Telegram > "How the AI chats": chat_mode and payment_flow (db/configurable.sql). Separate from
// /api/settings/orders so saving it never touches the delivery fee or payment instructions.
const CHAT_MODES = ['auto', 'shop', 'listings'];
const PAYMENT_FLOWS = ['screenshot', 'on_delivery'];

export async function PATCH(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const mode = body.chat_mode === undefined ? null : String(body.chat_mode);
    const flow = body.payment_flow === undefined ? null : String(body.payment_flow);
    if (mode !== null && !CHAT_MODES.includes(mode)) throw new HttpError(400, 'Choose what kind of chat.');
    if (flow !== null && !PAYMENT_FLOWS.includes(flow)) throw new HttpError(400, 'Choose how buyers pay.');
    const [saved] = await query(
      `update businesses set chat_mode = coalesce($2, chat_mode), payment_flow = coalesce($3, payment_flow), updated_at = now()
       where id = $1 returning chat_mode, payment_flow`,
      [business.id, mode, flow],
    );
    return ok(saved);
  } catch (error) { return fail(error); }
}
