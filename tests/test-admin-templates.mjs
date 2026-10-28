import { Pool } from 'pg';
import assert from 'node:assert/strict';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk',
});

async function run() {
  console.log('Testing Admin Industry Templates DB integration...');

  // 1. Query templates list with counts
  const templates = await pool.query(`
    select 
      t.id, t.name, t.emoji, t.description, t.category, t.is_active,
      count(distinct s.id)::int as services_count,
      count(distinct f.id)::int as faqs_count,
      count(distinct a.id)::int as agents_count
    from industry_templates t
    left join template_services s on s.template_id = t.id
    left join template_faqs f on f.template_id = t.id
    left join template_agents a on a.template_id = t.id
    group by t.id, t.name, t.emoji, t.description, t.category, t.is_active
    order by t.name
  `);

  assert.ok(templates.rows.length >= 13, `Expected at least 13 industry templates, found ${templates.rows.length}`);
  console.log(`✓ Found ${templates.rows.length} industry templates`);

  // Verify auto_dealership vertical exists
  const auto = templates.rows.find((t) => t.id === 'auto_dealership');
  assert.ok(auto, 'Auto dealership template should exist');
  assert.ok(auto.services_count > 0, `Auto dealership should have services, got ${auto.services_count}`);
  assert.ok(auto.faqs_count > 0, `Auto dealership should have FAQs, got ${auto.faqs_count}`);
  assert.ok(auto.agents_count > 0, `Auto dealership should have an agent persona, got ${auto.agents_count}`);
  console.log(`✓ Auto dealership template has ${auto.services_count} services, ${auto.faqs_count} FAQs, and ${auto.agents_count} agent persona`);

  // 2. Query services for auto_dealership
  const services = await pool.query(
    'select id, name, duration_minutes, price, images from template_services where template_id = $1 order by sort_order',
    ['auto_dealership'],
  );
  assert.ok(services.rows.length > 0, 'Auto dealership services should not be empty');
  console.log(`✓ Verified ${services.rows.length} starter services for auto_dealership template`);

  // 3. Query FAQs for auto_dealership
  const faqs = await pool.query(
    'select id, question, answer, topic from template_faqs where template_id = $1 order by sort_order',
    ['auto_dealership'],
  );
  assert.ok(faqs.rows.length > 0, 'Auto dealership FAQs should not be empty');
  console.log(`✓ Verified ${faqs.rows.length} starter FAQs for auto_dealership template`);

  // 4. Query Agent for auto_dealership
  const agents = await pool.query(
    'select id, name, voice, agent_role, sales_style, sales_goal from template_agents where template_id = $1',
    ['auto_dealership'],
  );
  assert.ok(agents.rows.length > 0, 'Auto dealership agent should not be empty');
  console.log(`✓ Verified agent "${agents.rows[0].name}" (${agents.rows[0].agent_role}) for auto_dealership template`);

  // 5. Test active toggle
  const initialActive = auto.is_active;
  await pool.query('update industry_templates set is_active = $1 where id = $2', [!initialActive, 'auto_dealership']);
  const toggled = await pool.query('select is_active from industry_templates where id = $1', ['auto_dealership']);
  assert.equal(toggled.rows[0].is_active, !initialActive, 'Status should be toggled');

  // Revert back
  await pool.query('update industry_templates set is_active = $1 where id = $2', [initialActive, 'auto_dealership']);
  const restored = await pool.query('select is_active from industry_templates where id = $1', ['auto_dealership']);
  assert.equal(restored.rows[0].is_active, initialActive, 'Status should be restored');
  console.log('✓ Successfully tested active status toggle and rollback');

  await pool.end();
  console.log('ALL ADMIN INDUSTRY TEMPLATE TESTS PASSED CLEANLY! 🚀');
}

run().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
