import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { inquiryReplied } from '@/lib/events';

type Params = { params: Promise<{ id: string }> };

// Reply to a catalog inquiry (a design gap in the video, APP_SPEC C6 / Flow 8):
// saves the reply, marks it "replied" and emails the client.
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const reply = String((await readJson(request)).reply ?? '').trim().slice(0, 4000);
    if (reply.length < 2) throw new HttpError(400, 'Write a reply.');
    const rows = await query(
      `update catalog_inquiries set reply = $1, replied_at = now(), status = 'replied'
       where id = $2 and business_id = $3 returning id`,
      [reply, id, business.id],
    );
    if (!rows.length) throw new HttpError(404, 'Inquiry not found.');
    return ok({ emailed: await inquiryReplied(id) });
  } catch (error) { return fail(error); }
}
