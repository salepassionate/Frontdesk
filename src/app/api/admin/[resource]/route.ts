import { HttpError, fail, ok, requireAdmin } from '@/lib/api-server';
import { ADMIN_LISTS } from '@/lib/admin-data';

type Params = { params: Promise<{ resource: string }> };

// Admin panel lists: /api/admin/{overview|users|businesses|subscriptions|payments|
// agents|calls|appointments|catalog|analytics|appeals|system}. Admins only.
export async function GET(_request: Request, { params }: Params) {
  try {
    await requireAdmin();
    const { resource } = await params;
    const load = Object.hasOwn(ADMIN_LISTS, resource) ? ADMIN_LISTS[resource] : undefined;
    if (!load) throw new HttpError(404, 'Unknown admin resource.');
    return ok(await load());
  } catch (error) { return fail(error); }
}
