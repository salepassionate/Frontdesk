import { Client } from 'pg';
import { seedBusinessOnboarding } from '../src/lib/onboarding.ts';

async function testOnboardingDB() {
  const client = new Client({ connectionString: 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk' });
  await client.connect();

  console.log('--- Testing DB-Driven Onboarding Seeder ---');

  // Create temporary owner and business
  const { rows: userRows } = await client.query(
    `insert into users (email, full_name, password_hash) values ('db-test-owner@example.com', 'DB Test Owner', 'test-hash')
     on conflict (email) do update set full_name = excluded.full_name returning id`
  );
  const userId = userRows[0].id;

  // Clean existing test business if any
  await client.query("delete from businesses where slug = 'db-test-medical'");

  const { rows: bRows } = await client.query(
    `insert into businesses (name, slug, owner_id, industry_id, timezone, currency)
     values ('Apex Medical Center', 'db-test-medical', $1, 'medical', 'Africa/Addis_Ababa', 'ETB')
     returning id`,
    [userId]
  );
  const businessId = bRows[0].id;

  try {
    // Run seedBusinessOnboarding
    await seedBusinessOnboarding(client, businessId, 'Apex Medical Center', 'medical');

    // Verify agents
    const { rows: agents } = await client.query(
      'select id, name, voice, agent_role, template_key from agents where business_id = $1',
      [businessId]
    );
    console.log('Created Agents:', agents);
    if (agents.length === 0) throw new Error('No agent was created');

    // Verify services
    const { rows: services } = await client.query(
      'select id, name, price, duration_minutes from services where business_id = $1',
      [businessId]
    );
    console.log(`Created ${services.length} Services:`, services.map(s => s.name));
    if (services.length !== 5) throw new Error(`Expected 5 services, got ${services.length}`);

    // Verify FAQs
    const { rows: faqs } = await client.query(
      'select id, question from faqs where business_id = $1',
      [businessId]
    );
    console.log(`Created ${faqs.length} FAQs:`, faqs.map(f => f.question));
    if (faqs.length !== 5) throw new Error(`Expected 5 FAQs, got ${faqs.length}`);

    // Verify widget
    const { rows: widgets } = await client.query(
      'select id, name from widgets where business_id = $1',
      [businessId]
    );
    console.log('Created Widget:', widgets[0]?.name);
    if (widgets.length === 0) throw new Error('No widget was created');

    console.log('\n✅ DB-Driven Onboarding test passed with 100% verification!');
  } finally {
    // Teardown
    await client.query('delete from businesses where id = $1', [businessId]);
    await client.query('delete from users where id = $1', [userId]);
    await client.end();
  }
}

testOnboardingDB().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
