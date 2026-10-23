import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';
import { BRANCH_COLUMNS, assertBranchCapacity, parseBranch } from '@/lib/modules';

// Settings › Modules › Branches (db/modules.sql): the shops buyers can collect from.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const branches = await query(
      `select ${BRANCH_COLUMNS} from branches where business_id = $1 order by sort_order, name`, [business.id],
    );
    return ok({ branches });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const branch = parseBranch(await readJson(request));
    await assertBranchCapacity(business.id);
    const [created] = await query(
      `insert into branches (business_id, name, address, phone, hours, map_url, is_active, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, (select coalesce(max(sort_order) + 1, 0) from branches where business_id = $1))
       returning ${BRANCH_COLUMNS}`,
      [business.id, branch.name, branch.address, branch.phone, branch.hours, branch.map_url, branch.is_active],
    );
    return ok({ branch: created }, 201);
  } catch (error) { return fail(error); }
}
