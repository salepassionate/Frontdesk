import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseModules } from '@/lib/modules';

// Settings › Modules (db/modules.sql): which optional shop modules are on, and the gift wrap fee.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [settings] = await query(
      'select modules, gift_wrap_fee::float as gift_wrap_fee from businesses where id = $1', [business.id],
    );
    return ok(settings);
  } catch (error) { return fail(error); }
}

/** { modules?: string[], gift_wrap_fee?: number }; missing keeps the current setting. */
export async function PATCH(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const modules = body.modules === undefined ? null : parseModules(body.modules);
    let fee: number | null = null;
    if (body.gift_wrap_fee !== undefined && body.gift_wrap_fee !== '') {
      fee = Number(body.gift_wrap_fee);
      if (body.gift_wrap_fee === null || !Number.isFinite(fee) || fee < 0 || fee > 100_000_000) throw new HttpError(400, 'Gift wrap fee must be 0 or more.');
      fee = Math.round(fee * 100) / 100;
    }
    const [settings] = await query(
      `update businesses set modules = coalesce($2, modules), gift_wrap_fee = coalesce($3, gift_wrap_fee), updated_at = now()
       where id = $1 returning modules, gift_wrap_fee::float as gift_wrap_fee`,
      [business.id, modules, fee],
    );
    return ok(settings);
  } catch (error) { return fail(error); }
}
