import { HttpError } from './api-server';
import { query } from './db';

// Server-only helpers for the business-knowledge API, shared by src/app/api/knowledge/route.ts
// and the internal agent route (src/app/api/internal/agent/knowledge).

const VALID_CATEGORIES = ['general', 'policies', 'staff', 'pricing', 'faq', 'instructions'] as const;

export type KnowledgeInput = { title: string; category: string; content: string; is_active: boolean };

export function parseKnowledge(body: Record<string, unknown>): KnowledgeInput {
  const title = String(body.title ?? '').trim();
  if (!title || title.length < 2 || title.length > 160) {
    throw new HttpError(400, 'Title must be between 2 and 160 characters.');
  }
  const category = String(body.category ?? 'general').trim();
  if (!VALID_CATEGORIES.includes(category as (typeof VALID_CATEGORIES)[number])) {
    throw new HttpError(400, 'Invalid category selected.');
  }
  const content = String(body.content ?? '').trim();
  if (!content || content.length < 10 || content.length > 10000) {
    throw new HttpError(400, 'Content must be between 10 and 10,000 characters.');
  }
  return { title, category, content, is_active: body.is_active !== false };
}

export async function createKnowledgeItem(businessId: string, body: Record<string, unknown>) {
  const item = parseKnowledge(body);
  const [row] = await query(
    `insert into business_knowledge (business_id, title, category, content, is_active, sort_order)
     values ($1, $2, $3, $4, $5, (select coalesce(max(sort_order), 0) + 1 from business_knowledge where business_id = $1))
     returning id, title, category, content, is_active, sort_order, created_at`,
    [businessId, item.title, item.category, item.content, item.is_active],
  );
  return row;
}

/** Lists (or searches by title/category/content) the business's active policies/FAQs - what the
 * AI salesperson actually knows to tell customers. */
export async function listKnowledgeBase(businessId: string, search = '', limit = 20) {
  return query<{ title: string; category: string; content: string }>(
    `select title, category, content
     from business_knowledge
     where business_id = $1 and is_active = true
       and ($2 = '' or title ilike $3 or category ilike $3 or content ilike $3)
     order by sort_order, created_at desc
     limit $4`,
    [businessId, search, `%${search}%`, limit],
  );
}
