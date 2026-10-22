import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { reviewSalesOrder } from '@/lib/sales-orders';

type Params = { params: Promise<{ id: string }> };

/** Approve / Reject a confirmed chat order: { approve: boolean, note?: string }. */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    if (typeof body.approve !== 'boolean') throw new HttpError(400, 'Choose approve or reject.');
    const note = String(body.note ?? '').trim();
    if (note.length > 500) throw new HttpError(400, 'Keep the note under 500 characters.');
    return ok(await reviewSalesOrder(business.id, id, body.approve, note));
  } catch (error) { return fail(error); }
}
