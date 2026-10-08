import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseFaq } from '@/lib/validators';

const COLUMNS = 'id, question, answer, category, is_active, template_key';

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const faqs = await query(`select ${COLUMNS} from faqs where business_id = $1 order by created_at`, [business.id]);
    return ok({ faqs });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const faq = parseFaq(await readJson(request));
    const [row] = await query(
      `insert into faqs (business_id, question, answer, category) values ($1, $2, $3, $4) returning ${COLUMNS}`,
      [business.id, faq.question, faq.answer, faq.category],
    );
    return ok({ faq: row }, 201);
  } catch (error) { return fail(error); }
}
