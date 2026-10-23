import type { PoolClient } from 'pg';
import { HttpError } from './api-server';
import { query } from './db';

// Server-only. Product fields (db/configurable.sql › attribute_definitions): an industry's standard
// fields plus the business's own, and its overrides of standard ones (a business row with the same key).
// Values live in catalog_items.details under the field's label, so changing a definition never touches them.

export const ATTRIBUTE_KINDS = ['text', 'choice', 'multi', 'notes', 'number'] as const;
export const AI_USES = ['filter', 'match', 'describe', 'hidden'] as const;
export const MAX_OWN_FIELDS = 40;

export type AttributeRow = {
  id: string; industry_id: string | null; business_id: string | null; key: string; label: string; label_am: string;
  kind: (typeof ATTRIBUTE_KINDS)[number]; options: string[]; help: string; ai_use: (typeof AI_USES)[number];
  sort_order: number; headline: boolean; ai_template: string; open_values: string[]; enabled: boolean;
};
export type AttributeWithSource = AttributeRow & { source: 'standard' | 'own' | 'override' };

export const UUID = /^[0-9a-f-]{36}$/i;

export async function standardKeys(industryId: string) {
  const rows = await query<{ key: string }>('select key from attribute_definitions where business_id is null and industry_id = $1', [industryId]);
  return new Set(rows.map(row => row.key));
}

/** The business's fields (disabled ones too when asked), each marked standard / own / override. */
export async function listAttributes(business: { id: string; industry_id: string }, includeDisabled: boolean): Promise<AttributeWithSource[]> {
  const [rows, standard] = await Promise.all([
    query<AttributeRow>('select * from business_attributes($1, $2)', [business.id, includeDisabled]),
    standardKeys(business.industry_id),
  ]);
  return rows.map(row => ({
    ...row, source: row.business_id === null ? 'standard' : standard.has(row.key) ? 'override' : 'own',
  }));
}

const clean = (value: unknown) => String(value ?? '').trim();

export function parseLabel(value: unknown) {
  const label = clean(value);
  if (!label || label.length > 60) throw new HttpError(400, 'Give the field a name of 1 to 60 characters, e.g. Material.');
  return label;
}

export function parseOptions(kind: string, value: unknown) {
  if (kind !== 'choice' && kind !== 'multi') {
    if (Array.isArray(value) && value.length) throw new HttpError(400, 'Only "One choice" and "Several choices" fields have options.');
    return [];
  }
  const options = (Array.isArray(value) ? value : []).map(clean);
  if (options.length < 2 || options.length > 30) throw new HttpError(400, 'Give 2 to 30 options.');
  if (options.some(option => !option || option.length > 60)) throw new HttpError(400, 'Each option must be 1 to 60 characters.');
  if (new Set(options.map(option => option.toLowerCase())).size !== options.length) throw new HttpError(400, 'Options must all be different.');
  return options;
}

export function parseAiUse(value: unknown) {
  const aiUse = clean(value);
  if (!(AI_USES as readonly string[]).includes(aiUse)) throw new HttpError(400, 'Choose how the AI uses this field.');
  return aiUse as AttributeRow['ai_use'];
}

/** The wording of a headline value, e.g. "made of {value}". Without headline there is no wording (strict: say so). */
export function parseTemplate(headline: boolean, templateValue: unknown, strict: boolean) {
  const template = clean(templateValue);
  if (!template) return '';
  if (!headline) {
    if (strict) throw new HttpError(400, 'A wording for the product name only applies when the field is shown next to it.');
    return '';
  }
  if (template.length > 120 || !template.includes('{value}')) throw new HttpError(400, 'The wording must contain {value}, e.g. "made of {value}".');
  return template;
}

export function parseOpenValues(value: unknown, options: string[]) {
  const open = (Array.isArray(value) ? value : []).map(clean).filter(Boolean);
  if (open.some(item => !options.includes(item))) throw new HttpError(400, 'Open values must be among the options.');
  return [...new Set(open)];
}

export function slugKey(label: string) {
  return label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'field';
}

/** A label no other field of the business already uses (values are stored under the label). */
export function assertLabelFree(fields: AttributeRow[], label: string, exceptKey?: string) {
  if (fields.some(field => field.key !== exceptKey && field.label.trim().toLowerCase() === label.toLowerCase())) {
    throw new HttpError(400, 'You already have a field with that name.');
  }
}

/** Saves a business row that copies a standard field, with some columns changed (an override). */
export async function upsertOverride(client: PoolClient, businessId: string, standard: AttributeRow, changes: Partial<AttributeRow>) {
  const next = { ...standard, ...changes };
  const { rows: [row] } = await client.query<AttributeRow>(
    `insert into attribute_definitions (business_id, key, label, label_am, kind, options, help, ai_use, sort_order, headline, ai_template, open_values, enabled)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     on conflict (business_id, key) where business_id is not null do update set
       label_am = excluded.label_am, ai_use = excluded.ai_use, sort_order = excluded.sort_order, headline = excluded.headline, enabled = excluded.enabled
     returning *`,
    [businessId, next.key, next.label, next.label_am, next.kind, JSON.stringify(next.options), next.help, next.ai_use, next.sort_order,
      next.headline, next.ai_template, next.open_values, next.enabled],
  );
  return row;
}
