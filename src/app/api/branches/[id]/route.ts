import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { BRANCH_COLUMNS, parseBranch, type BranchInput } from '@/lib/modules';

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f-]{36}$/i;

/** Edit a branch, or reorder it: { move: 'up' | 'down' } swaps it with its neighbour. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!UUID.test(id)) throw new HttpError(404, 'Branch not found.');
    const body = await readJson(request);
    const updated = await transaction(async client => {
      const current = (await client.query<BranchInput & { sort_order: number }>(
        `select name, address, phone, hours, map_url, is_active, sort_order from branches where id = $1 and business_id = $2 for update`,
        [id, business.id],
      )).rows[0];
      if (!current) throw new HttpError(404, 'Branch not found.');
      if (body.move === 'up' || body.move === 'down') {
        // Renumber in the current order, then swap with the neighbour.
        const ids = (await client.query<{ id: string }>(
          'select id from branches where business_id = $1 order by sort_order, name for update', [business.id],
        )).rows.map(row => row.id);
        const at = ids.indexOf(id);
        const to = body.move === 'up' ? at - 1 : at + 1;
        if (to >= 0 && to < ids.length) [ids[at], ids[to]] = [ids[to], ids[at]];
        await client.query(
          `update branches b set sort_order = o.position from unnest($2::uuid[]) with ordinality o(id, position)
           where b.id = o.id and b.business_id = $1`,
          [business.id, ids],
        );
      } else {
        const branch = parseBranch(body, current);
        await client.query(
          `update branches set name = $3, address = $4, phone = $5, hours = $6, map_url = $7, is_active = $8 where id = $1 and business_id = $2`,
          [id, business.id, branch.name, branch.address, branch.phone, branch.hours, branch.map_url, branch.is_active],
        );
      }
      return (await client.query(`select ${BRANCH_COLUMNS} from branches where id = $1`, [id])).rows[0];
    });
    return ok({ branch: updated });
  } catch (error) { return fail(error); }
}

/** Past orders keep their line; only the link to the branch is cleared. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!UUID.test(id)) throw new HttpError(404, 'Branch not found.');
    const rows = await query('delete from branches where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Branch not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}
