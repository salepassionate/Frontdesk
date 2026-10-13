import { HttpError } from './api-server';
import { query } from './db';

// Server-only. AI Skills (db/skills.sql): the platform menu for the
// business's industry merged with the business's own choices, plus its
// custom topics. The Python receptionist reads the same tables.

export type Skill = {
  key: string; category: string; title: string; description: string; content_label: string;
  content_example: string; status: 'available' | 'coming_soon'; enabled: boolean; content: string;
};
export type CustomTopic = { id: string; title: string; content: string; enabled: boolean };

export async function businessSkills(businessId: string, industryId: string) {
  const skills = await query<Skill>(
    `select s.key, s.category, s.title, s.description, s.content_label, s.content_example, s.status,
            coalesce(b.enabled, s.default_enabled) and s.status = 'available' as enabled, coalesce(b.content, '') as content
     from skills s left join business_skills b on b.skill_key = s.key and b.business_id = $1
     where s.industry_id is null or s.industry_id = $2
     order by s.status, s.sort_order`,
    [businessId, industryId],
  );
  const custom = await query<CustomTopic>(
    `select id, title, content, enabled from business_skills where business_id = $1 and skill_key is null order by created_at`,
    [businessId],
  );
  return { skills, custom };
}

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

export async function saveSkill(businessId: string, industryId: string, key: string, body: Record<string, unknown>) {
  const [skill] = await query<{ status: string }>(
    'select status from skills where key = $1 and (industry_id is null or industry_id = $2)', [key, industryId],
  );
  if (!skill) throw new HttpError(404, 'Skill not found.');
  if (skill.status !== 'available') throw new HttpError(400, 'This skill is coming soon.');
  await query(
    `insert into business_skills (business_id, skill_key, enabled, content) values ($1, $2, $3, $4)
     on conflict (business_id, skill_key) where skill_key is not null
     do update set enabled = excluded.enabled, content = excluded.content, updated_at = now()`,
    [businessId, key, body.enabled !== false, text(body.content, 4000)],
  );
}

export function parseTopic(body: Record<string, unknown>) {
  const title = text(body.title, 120);
  const content = text(body.content, 4000);
  if (title.length < 2) throw new HttpError(400, 'Give the topic a short title.');
  if (content.length < 2) throw new HttpError(400, 'Write what the AI should tell callers about this topic.');
  return { title, content, enabled: body.enabled !== false };
}
