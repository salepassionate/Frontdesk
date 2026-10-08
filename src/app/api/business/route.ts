import { HttpError, businessColumns, fail, ok, readJson, requireUser, toBusiness } from '@/lib/api-server';
import { validateBusiness } from '@/lib/booking';
import { query } from '@/lib/db';
import { businessSchema } from '@/validations';

const editable = ['name', 'industry', 'timezone', 'currency', 'phone', 'opening_hours',
  'ai_enabled', 'ai_greeting', 'ai_personality', 'ai_faqs', 'ai_transfer_contacts'] as const;
const jsonColumns = new Set(['opening_hours', 'ai_faqs', 'ai_transfer_contacts']);

async function parse(request: Request) {
  const body = await readJson(request);
  const result = businessSchema.safeParse(body);
  if (result.success) return result.data;
  // Prefer the specific rule that failed; malformed bodies get the generic message.
  let message = 'Invalid business settings.';
  try { message = validateBusiness(body) ?? message; } catch { /* malformed body */ }
  throw new HttpError(400, message);
}

const values = (business: Record<string, unknown>) =>
  editable.map(column => jsonColumns.has(column) ? JSON.stringify(business[column]) : business[column]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await parse(request);
    const [row] = await query(
      `insert into businesses (owner_id, ${editable.join(', ')})
       values ($1, ${editable.map((_, index) => `$${index + 2}`).join(', ')})
       returning ${businessColumns}`,
      [user.id, ...values(business)],
    );
    return ok({ business: toBusiness(row) }, 201);
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const business = await parse(request);
    const [row] = await query(
      `update businesses set ${editable.map((column, index) => `${column} = $${index + 2}`).join(', ')}
       where owner_id = $1 returning ${businessColumns}`,
      [user.id, ...values(business)],
    );
    if (!row) throw new HttpError(404, 'Set up your business first.');
    return ok({ business: toBusiness(row) });
  } catch (error) { return fail(error); }
}
