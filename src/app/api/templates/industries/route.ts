import { ok, fail } from '@/lib/api-server';
import { query } from '@/lib/db';
import { INDUSTRIES } from '@/constants';

export async function GET() {
  try {
    const dbTemplates = await query<{
      id: string;
      name: string;
      emoji: string;
      description: string;
      category: string;
      custom_terms: Record<string, string>;
      services_count: string;
      faqs_count: string;
      agents_count: string;
    }>(`
      select 
        t.id, t.name, t.emoji, t.description, t.category, t.custom_terms,
        count(distinct s.id) as services_count,
        count(distinct f.id) as faqs_count,
        count(distinct a.id) as agents_count
      from industry_templates t
      left join template_services s on s.template_id = t.id
      left join template_faqs f on f.template_id = t.id
      left join template_agents a on a.template_id = t.id
      where t.is_active = true
      group by t.id, t.name, t.emoji, t.description, t.category, t.custom_terms
      order by t.name
    `);

    if (dbTemplates.length > 0) {
      return ok({
        industries: dbTemplates.map(t => ({
          id: t.id,
          name: t.name,
          emoji: t.emoji,
          description: t.description,
          category: t.category,
          customTerms: t.custom_terms,
          servicesCount: Number(t.services_count),
          faqsCount: Number(t.faqs_count),
          agentsCount: Number(t.agents_count),
        })),
        source: 'database',
      });
    }

    // Fallback to static INDUSTRIES constant if DB templates empty
    return ok({
      industries: INDUSTRIES.map(ind => ({
        id: ind.id,
        name: ind.label,
        emoji: ind.emoji,
        description: `Template for ${ind.label}`,
        category: 'services',
        customTerms: ind.terms,
        servicesCount: 5,
        faqsCount: 5,
        agentsCount: 1,
      })),
      source: 'static',
    });
  } catch (error) {
    return fail(error);
  }
}
