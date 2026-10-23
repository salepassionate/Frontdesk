import { HttpError, fail, ok, readJson, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { MAX_MEMBERS, releaseChats, staffRole, teamMember } from '@/lib/team';

type Params = { params: Promise<{ id: string }> };

// One staff member: change role, switch off / on. The owner is not a member row,
// so they can never change or remove themselves here.
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const member = await teamMember(business.id, id);
    const body = await readJson(request);
    const role = body.role === undefined ? member.role : staffRole(body.role);
    if (body.is_active !== undefined && typeof body.is_active !== 'boolean') throw new HttpError(400, 'is_active must be true or false.');
    const active = body.is_active ?? member.is_active;
    await transaction(async client => {
      await client.query('select id from businesses where id = $1 for update', [business.id]);
      if (active && !member.is_active) {
        const [{ count }] = (await client.query<{ count: number }>(
          'select count(*)::int as count from business_members where business_id = $1 and is_active', [business.id],
        )).rows;
        if (count >= MAX_MEMBERS) throw new HttpError(400, `A business can have up to ${MAX_MEMBERS} active staff members.`);
      }
      await client.query('update business_members set role = $2, is_active = $3 where id = $1', [id, role, active]);
    });
    if (!active) await releaseChats(business.id, member.user_id);
    return ok({ id, role, is_active: active });
  } catch (error) { return fail(error); }
}

/** "Remove": they keep their account but lose access to this business. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const member = await teamMember(business.id, id);
    await query('delete from business_members where id = $1 and business_id = $2', [id, business.id]);
    await releaseChats(business.id, member.user_id);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}
