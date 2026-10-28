import { Client } from 'pg';
import { INDUSTRIES, termsFor } from '../src/constants/index.ts';
import { SERVICE_TEMPLATES, FAQ_TEMPLATES, AGENT_TEMPLATES } from '../src/constants/presets.ts';

async function seed() {
  const connectionString = process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk';
  const client = new Client({ connectionString });
  await client.connect();

  console.log('Seeding Database-Driven Industry Templates...');

  for (const ind of INDUSTRIES) {
    const terms = termsFor(ind.id);
    const services = SERVICE_TEMPLATES[ind.id] || [];
    const faqs = FAQ_TEMPLATES[ind.id] || [];
    const agents = AGENT_TEMPLATES.filter(a => a.industries === 'all' || (Array.isArray(a.industries) && a.industries.includes(ind.id)));

    // Upsert industry_template
    await client.query(
      `insert into industry_templates (id, name, emoji, description, custom_terms, is_active, updated_at)
       values ($1, $2, $3, $4, $5, true, now())
       on conflict (id) do update set
         name = excluded.name,
         emoji = excluded.emoji,
         description = excluded.description,
         custom_terms = excluded.custom_terms,
         updated_at = now()`,
      [ind.id, ind.label, ind.emoji, `Full business template for ${ind.label}`, JSON.stringify(terms)]
    );

    // Delete existing template sub-records for clean idempotent seed
    await client.query('delete from template_services where template_id = $1', [ind.id]);
    await client.query('delete from template_faqs where template_id = $1', [ind.id]);
    await client.query('delete from template_agents where template_id = $1', [ind.id]);

    // Insert services
    for (let i = 0; i < services.length; i++) {
      const s = services[i];
      await client.query(
        `insert into template_services (template_id, name, duration_minutes, price, description, is_popular, sort_order)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [ind.id, s.name, s.duration, s.price, s.description, i < 2, i]
      );
    }

    // Insert FAQs
    for (let i = 0; i < faqs.length; i++) {
      const f = faqs[i];
      await client.query(
        `insert into template_faqs (template_id, question, answer, topic, sort_order)
         values ($1, $2, $3, $4, $5)`,
        [ind.id, f.question, f.answer, f.topic, i]
      );
    }

    // Insert Agents
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      await client.query(
        `insert into template_agents (template_id, name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal, sort_order)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          ind.id,
          a.name,
          a.voice,
          a.personality,
          a.greeting,
          a.systemPrompt,
          a.specialty.toLowerCase().includes('sales') ? 'sales_consultant' : 'receptionist',
          'friendly',
          'help customers, answer questions, and schedule bookings',
          i,
        ]
      );
    }

    console.log(`✓ Seeded ${ind.label} (${ind.id}): ${services.length} services, ${faqs.length} FAQs, ${agents.length} agent templates`);
  }

  const { rows: totals } = await client.query(`
    select 
      (select count(*) from industry_templates) as templates_count,
      (select count(*) from template_services) as services_count,
      (select count(*) from template_faqs) as faqs_count,
      (select count(*) from template_agents) as agents_count
  `);

  console.log('\n--- Database Templates Seeding Complete ---');
  console.log(totals[0]);

  await client.end();
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
