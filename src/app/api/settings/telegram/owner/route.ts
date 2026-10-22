import { randomBytes } from 'node:crypto';
import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Settings › Telegram › Owner alerts. The owner sends "/owner <code>" to the
// shop's bot; the Telegram worker then links that chat and sends new orders
// there with Approve / Reject buttons.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function linkCode(length = 10) {
  let code = '';
  while (code.length < length) {
    // 248 = 4 × 62: skipping higher bytes keeps every character equally likely.
    for (const byte of randomBytes(length * 2)) if (byte < 248 && code.length < length) code += ALPHABET[byte % 62];
  }
  return code;
}

/** "Get link code": a new code replaces the old one. */
export async function POST() {
  try {
    const business = await requireBusiness(await requireUser());
    const code = linkCode();
    const [row] = await query<{ bot: string }>(
      `update businesses set telegram_owner_code = $2, updated_at = now() where id = $1 and telegram_bot_token <> ''
       returning telegram_bot_username as bot`,
      [business.id, code],
    );
    if (!row) throw new HttpError(400, 'Connect your Telegram bot first.');
    return ok({ code, bot: row.bot });
  } catch (error) { return fail(error); }
}

/** "Unlink": order alerts stop until the owner links again. */
export async function DELETE() {
  try {
    const business = await requireBusiness(await requireUser());
    await query(`update businesses set telegram_owner_chat_id = null, telegram_owner_code = '', updated_at = now() where id = $1`, [business.id]);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}
