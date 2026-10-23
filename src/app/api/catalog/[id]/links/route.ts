import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { LINK_KINDS, assertOwnItem } from '@/lib/catalog';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

// Item detail › Alternatives & pairings (db/catalog_schema.sql): the owner's own
// suggestions, which the AI offers first (e.g. "too expensive?" → a cheaper one).
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await assertOwnItem(business.id, id);
    const links = await query(
      `select l.id, l.kind, l.note, l.related_id, i.title, i.status, i.images[1] as image,
              coalesce((select min(v.price) from catalog_variants v where v.item_id = i.id and v.is_active), i.price)::float as from_price
       from catalog_item_links l join catalog_items i on i.id = l.related_id and i.business_id = l.business_id
       where l.item_id = $1 and l.business_id = $2 order by l.created_at`,
      [id, business.id],
    );
    return ok({ links });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    await assertOwnItem(business.id, id);
    const body = await readJson(request);
    const kind = String(body.kind ?? '');
    if (!(LINK_KINDS as readonly string[]).includes(kind)) throw new HttpError(400, `Kind must be one of: ${LINK_KINDS.join(', ')}.`);
    const relatedId = String(body.related_id ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(relatedId)) throw new HttpError(400, 'Choose one of your catalog items.');
    if (relatedId === id) throw new HttpError(400, 'An item cannot be linked to itself.');
    const note = String(body.note ?? '').trim();
    if (note.length > 120) throw new HttpError(400, 'Keep the note to 120 characters or fewer.');
    const related = await query<{ title: string }>('select title from catalog_items where id = $1 and business_id = $2', [relatedId, business.id]);
    if (!related.length) throw new HttpError(400, 'Choose one of your catalog items.');
    const rows = await query(
      `insert into catalog_item_links (business_id, item_id, related_id, kind, note) values ($1, $2, $3, $4, $5)
       on conflict (item_id, related_id, kind) do nothing returning id, kind, note, related_id`,
      [business.id, id, relatedId, kind, note],
    );
    if (!rows.length) throw new HttpError(409, `"${related[0].title}" is already in this list.`);
    return ok({ link: rows[0] }, 201);
  } catch (error) { return fail(error); }
}
