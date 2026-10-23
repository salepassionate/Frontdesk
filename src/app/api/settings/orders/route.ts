import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseLanguageSettings } from '@/lib/languages';

// Settings › Telegram › Chat orders: what the AI charges for delivery and what
// buyers are told after they confirm (db/sales.sql). Also whether the owner's
// own Telegram account is linked for order alerts.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [settings] = await query(
      `select delivery_fee::float as delivery_fee, free_delivery_over::float as free_delivery_over, payment_instructions,
              chat_language, owner_language, languages, currency_names, takeover_hours,
              discount_mode, max_discount_pct::float as max_discount_pct, review_after_days,
              marketing_gap_days, refill_after_days,
              chat_mode, payment_flow, telegram_owner_chat_id is not null as owner_linked, telegram_owner_code as owner_code
       from businesses where id = $1`,
      [business.id],
    );
    // The link code would let whoever sends it receive the owner's order alerts.
    return ok(business.role === 'owner' ? settings : { ...settings, owner_code: '' });
  } catch (error) { return fail(error); }
}

function amount(value: unknown, label: string, optional = false) {
  if (optional && (value === null || value === undefined || value === '')) return null;
  const number = Number(value);
  if (value === '' || value === null || !Number.isFinite(number) || number < 0 || number > 100_000_000) {
    throw new HttpError(400, `${label} must be 0 or more.`);
  }
  return Math.round(number * 100) / 100;
}

const DISCOUNT_MODES = ['never', 'ask_team', 'up_to'];

/** A language code (checked against the shop's languages later); missing keeps the current setting. */
function language(value: unknown) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^[a-z]{2,8}$/.test(value)) throw new HttpError(400, 'Choose a language from the list.');
  return value;
}

export async function PATCH(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const deliveryFee = amount(body.delivery_fee ?? 0, 'Delivery fee');
    const freeOver = amount(body.free_delivery_over, 'Free delivery over', true);
    const instructions = String(body.payment_instructions ?? '').trim();
    if (instructions.length > 1000) throw new HttpError(400, 'Payment instructions must be 1000 characters or fewer.');
    const chatLanguage = language(body.chat_language);
    const ownerLanguage = language(body.owner_language);
    const languageSettings = await parseLanguageSettings(business.id, body, chatLanguage, ownerLanguage);
    // How long the AI stays quiet after a team member answers a chat (db/staff.sql).
    const takeoverHours = body.takeover_hours === undefined || body.takeover_hours === '' ? null : Number(body.takeover_hours);
    if (takeoverHours !== null && (!Number.isInteger(takeoverHours) || takeoverHours < 1 || takeoverHours > 72)) {
      throw new HttpError(400, 'Human takeover must be 1 to 72 hours.');
    }
    // Bargaining and after-sale ratings (db/sales_rules.sql); missing keeps the current setting.
    const discountMode = body.discount_mode === undefined || body.discount_mode === '' ? null : String(body.discount_mode);
    if (discountMode !== null && !DISCOUNT_MODES.includes(discountMode)) throw new HttpError(400, 'Choose how the AI handles discounts.');
    let maxDiscount: number | null = null;
    if (discountMode === 'up_to') {
      maxDiscount = Number(body.max_discount_pct);
      if (!Number.isFinite(maxDiscount) || maxDiscount < 1 || maxDiscount > 50) throw new HttpError(400, 'The largest discount must be 1 to 50%.');
      maxDiscount = Math.round(maxDiscount * 100) / 100;
    }
    const reviewDays = body.review_after_days === undefined || body.review_after_days === '' ? null : Number(body.review_after_days);
    if (reviewDays !== null && (!Number.isInteger(reviewDays) || reviewDays < 0 || reviewDays > 30)) {
      throw new HttpError(400, 'Ask for a rating 0 to 30 days after delivery.');
    }
    // Campaigns with consent (db/campaigns.sql); missing keeps the current setting.
    const gapDays = body.marketing_gap_days === undefined || body.marketing_gap_days === '' ? null : Number(body.marketing_gap_days);
    if (gapDays !== null && (!Number.isInteger(gapDays) || gapDays < 1 || gapDays > 30)) {
      throw new HttpError(400, 'Marketing messages: at most one every 1 to 30 days.');
    }
    const refillDays = body.refill_after_days === undefined || body.refill_after_days === '' ? null : Number(body.refill_after_days);
    if (refillDays !== null && (!Number.isInteger(refillDays) || refillDays < 0 || refillDays > 365)) {
      throw new HttpError(400, 'Refill reminders: 0 (off) to 365 days after delivery.');
    }
    await query(
      `update businesses set delivery_fee = $2, free_delivery_over = $3, payment_instructions = $4,
         chat_language = coalesce($5, chat_language), owner_language = coalesce($6, owner_language),
         takeover_hours = coalesce($7, takeover_hours), discount_mode = coalesce($8, discount_mode),
         max_discount_pct = coalesce($9, max_discount_pct), review_after_days = coalesce($10, review_after_days),
         marketing_gap_days = coalesce($11, marketing_gap_days), refill_after_days = coalesce($12, refill_after_days), updated_at = now()
       where id = $1`,
      [business.id, deliveryFee, freeOver, instructions, chatLanguage, ownerLanguage, takeoverHours, discountMode, maxDiscount, reviewDays, gapDays, refillDays],
    );
    await languageSettings.save();
    return ok({ delivery_fee: deliveryFee, free_delivery_over: freeOver, payment_instructions: instructions });
  } catch (error) { return fail(error); }
}
