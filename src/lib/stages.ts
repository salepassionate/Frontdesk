import { HttpError } from './api-server';
import { query, transaction } from './db';

// Server-only. Customer stages are data (db/configurable.sql > journey_stages): a business's own set, else its
// industry's, else the '*' default. business_stages() returns the effective set.

export type StageRow = { key: string; label: string; label_am: string; kind: 'open' | 'won' | 'lost'; sort_order: number; on_events: string[] };

/** What can move a customer into a stage, in plain words. */
export const STAGE_EVENTS = [
  { event: 'lead', label: 'Leaves a message or phone number' },
  { event: 'inquiry', label: 'Asks about an item' },
  { event: 'visit_booked', label: 'Books a visit' },
  { event: 'visit_done', label: 'Visit completed' },
  { event: 'deposit_paid', label: 'Pays a reservation deposit' },
  { event: 'order_placed', label: 'Places a store order' },
  { event: 'order_confirmed', label: 'Confirms a chat order' },
  { event: 'order_approved', label: 'Order approved by the team' },
  { event: 'order_delivered', label: 'Order delivered' },
] as const;

const STAGE_COLUMNS = 'key, label, label_am, kind, sort_order, on_events';

export function effectiveStages(businessId: string) {
  return query<StageRow>(`select ${STAGE_COLUMNS} from business_stages($1) order by sort_order`, [businessId]);
}

export async function hasOwnStages(businessId: string) {
  const [row] = await query<{ own: boolean }>('select exists (select 1 from journey_stages where business_id = $1) as own', [businessId]);
  return row.own;
}

/** Customers per stage key (a stage that is not in the set is counted under the first stage by the caller). */
export async function stageCounts(businessId: string) {
  const rows = await query<{ stage: string; count: number }>(
    'select stage, count(*)::int as count from customers where business_id = $1 group by stage', [businessId],
  );
  return Object.fromEntries(rows.map(row => [row.stage, row.count])) as Record<string, number>;
}

function slug(label: string) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^[^a-z]+/, '').slice(0, 24);
  return base.length >= 2 ? base : 'stage';
}

/** Validates a PUT body and returns rows in order, with keys kept or generated. */
export function parseStages(body: Record<string, unknown>) {
  const raw = Array.isArray(body.stages) ? body.stages as Record<string, unknown>[] : [];
  if (raw.length < 2 || raw.length > 12) throw new HttpError(400, 'Use 2 to 12 stages.');
  const known = new Set<string>(STAGE_EVENTS.map(item => item.event));
  const used = new Set<string>();
  const events = new Set<string>();
  const rows = raw.map(item => {
    const label = String(item?.label ?? '').trim();
    if (label.length < 1 || label.length > 40) throw new HttpError(400, 'Each stage name must be 1 to 40 characters.');
    const labelAm = String(item?.label_am ?? '').trim();
    if (labelAm.length > 40) throw new HttpError(400, 'Each Amharic name must be 40 characters or fewer.');
    const kind = item?.kind === 'won' || item?.kind === 'lost' ? item.kind : 'open';
    const onEvents = [...new Set(Array.isArray(item?.on_events) ? item.on_events.map(String) : [])];
    for (const event of onEvents) {
      if (!known.has(event)) throw new HttpError(400, 'Unknown event.');
      if (events.has(event)) throw new HttpError(400, 'Each event can move a customer into only one stage.');
      events.add(event);
    }
    const key = typeof item?.key === 'string' && /^[a-z][a-z0-9_]{1,30}$/.test(item.key) ? item.key : '';
    return { key, label, label_am: labelAm, kind: kind as StageRow['kind'], on_events: onEvents };
  });
  const kept = rows.filter(row => row.key).map(row => row.key);
  if (new Set(kept).size !== kept.length) throw new HttpError(400, 'Stage keys must be unique.');
  if (rows.filter(row => row.kind === 'lost').length > 1) throw new HttpError(400, 'Only one stage can be Lost.');
  if (rows[0].kind !== 'open') throw new HttpError(400, 'The first stage, where new customers start, must be a normal stage.');
  kept.forEach(key => used.add(key));
  for (const row of rows) {
    if (row.key) continue;
    const base = slug(row.label);
    let key = base;
    for (let n = 2; used.has(key); n += 1) key = `${base.slice(0, 27)}_${n}`;
    used.add(key);
    row.key = key;
  }
  return rows;
}

/** Replaces the business's own set; customers in a removed stage move to the first stage. */
export async function replaceStages(businessId: string, rows: ReturnType<typeof parseStages>) {
  await transaction(async client => {
    await client.query('delete from journey_stages where business_id = $1', [businessId]);
    for (const [index, row] of rows.entries()) {
      await client.query(
        `insert into journey_stages (business_id, key, label, label_am, sort_order, kind, on_events) values ($1, $2, $3, $4, $5, $6, $7)`,
        [businessId, row.key, row.label, row.label_am, index * 10, row.kind, row.on_events],
      );
    }
    await client.query('update customers set stage = $2 where business_id = $1 and stage <> all($3::text[])',
      [businessId, rows[0].key, rows.map(row => row.key)]);
  });
}

/** Back to the industry default; customers in stages the default lacks move to its first stage. */
export async function resetStages(businessId: string) {
  await transaction(async client => {
    await client.query('delete from journey_stages where business_id = $1', [businessId]);
    await client.query(
      `update customers set stage = (select s.key from business_stages($1) s order by s.sort_order limit 1)
       where business_id = $1 and stage <> all(array(select s.key from business_stages($1) s))`,
      [businessId],
    );
  });
}
