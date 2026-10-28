import { Client } from 'pg';

async function testKnowledgeDB() {
  const client = new Client({ connectionString: 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk' });
  await client.connect();

  console.log('--- Testing Business Knowledge DB Operations ---');

  // Find a business
  const { rows: bRows } = await client.query('select id, name from businesses limit 1');
  if (bRows.length === 0) throw new Error('No business found to test knowledge');
  const businessId = bRows[0].id;

  // 1. Insert knowledge document
  const { rows: inserted } = await client.query(
    `insert into business_knowledge (business_id, title, category, content, is_active)
     values ($1, '12-Month Quality Warranty', 'policies', 'All parts and services are covered under a full 12-month or 12,000-mile parts and labor guarantee.', true)
     returning id, title, category, content, is_active`,
    [businessId]
  );
  const docId = inserted[0].id;
  console.log('✓ Inserted Knowledge Doc:', inserted[0].title);

  // 2. Query knowledge
  const { rows: queried } = await client.query(
    'select id, title, content from business_knowledge where id = $1',
    [docId]
  );
  if (queried.length !== 1) throw new Error('Failed to query knowledge document');
  console.log('✓ Queried Knowledge Doc:', queried[0].content);

  // 3. Update knowledge
  await client.query(
    `update business_knowledge
     set content = 'Updated warranty: 24-month or 24,000-mile comprehensive protection.'
     where id = $1`,
    [docId]
  );
  const { rows: updated } = await client.query('select content from business_knowledge where id = $1', [docId]);
  if (!updated[0].content.includes('24-month')) throw new Error('Update failed');
  console.log('✓ Updated Knowledge Doc:', updated[0].content);

  // 4. Delete knowledge
  await client.query('delete from business_knowledge where id = $1', [docId]);
  const { rows: deleted } = await client.query('select 1 from business_knowledge where id = $1', [docId]);
  if (deleted.length !== 0) throw new Error('Delete failed');
  console.log('✓ Deleted Knowledge Doc cleanly');

  console.log('\n✅ Business Knowledge DB integration test passed with 100% verification!');
  await client.end();
}

testKnowledgeDB().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
