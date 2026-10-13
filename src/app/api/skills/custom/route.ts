import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseTopic } from '@/lib/skills';

// Add a custom topic the AI can talk about.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const topic = parseTopic(await readJson(request));
    const [row] = await query(
      `insert into business_skills (business_id, title, content, enabled) values ($1, $2, $3, $4) returning id, title, content, enabled`,
      [business.id, topic.title, topic.content, topic.enabled],
    );
    return ok({ topic: row }, 201);
  } catch (error) { return fail(error); }
}
