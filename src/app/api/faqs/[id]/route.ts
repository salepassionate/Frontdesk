import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseFaq } from '@/lib/validators';

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const faq = parseFaq(await readJson(request));
    const rows = await query(
      'update faqs set question = $3, answer = $4, category = $5 where id = $1 and business_id = $2 returning id',
      [id, business.id, faq.question, faq.answer, faq.category],
    );
    if (!rows.length) throw new HttpError(404, 'FAQ not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from faqs where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'FAQ not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}
