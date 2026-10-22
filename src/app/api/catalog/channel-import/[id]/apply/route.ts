import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { applyChannelImport } from '@/lib/channel-import/apply';

type Params = { params: Promise<{ id: string }> };

/** Add the products the owner kept: { selected, use_ai_notes, default_stock, edits? }. */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Import not found.');
    const body = await readJson(request);
    return ok(await applyChannelImport(business.id, id, {
      selected: Array.isArray(body.selected) ? body.selected : [],
      use_ai_notes: body.use_ai_notes !== false,
      default_stock: Number(body.default_stock ?? 5),
      edits: body.edits && typeof body.edits === 'object' ? body.edits : undefined,
    }));
  } catch (error) { return fail(error); }
}
