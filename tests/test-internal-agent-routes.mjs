// Integration test for src/app/api/internal/agent/* — the routes Owner Jarvis's actions
// registry calls once the owner approves an Action Card (see
// AIReceptionist/receptionist/owner/actions_registry.py + frontdesk_client.py).
//
// Requires the dev server running at APP_URL (npm run local) and INTERNAL_API_SECRET set to the
// same value as AIReceptionist's FRONTDESK_INTERNAL_SECRET.
import { Pool } from 'pg';
import assert from 'node:assert/strict';

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5196';
const SECRET = process.env.INTERNAL_API_SECRET;
if (!SECRET) {
  console.error('INTERNAL_API_SECRET is not set in this shell — export the same value frontdesk/.env.local uses.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk',
});

async function call(method, path, body, secret = SECRET) {
  const res = await fetch(`${APP_URL}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(secret ? { 'x-internal-secret': secret } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function run() {
  console.log('--- Testing /api/internal/agent/* routes ---');

  const { rows: uRows } = await pool.query(
    `insert into users (email, full_name, password_hash)
     values ('internal-agent-test-owner@example.com', 'Internal Agent Test Owner', 'hash')
     on conflict (email) do update set full_name = excluded.full_name returning id`,
  );
  const ownerId = uRows[0].id;

  await pool.query("delete from businesses where slug = 'internal-agent-test-biz'");
  const { rows: bRows } = await pool.query(
    `insert into businesses (name, slug, owner_id, industry_id, timezone, currency)
     values ('Internal Agent Test Store', 'internal-agent-test-biz', $1, 'fragrance', 'Africa/Addis_Ababa', 'ETB')
     returning id`,
    [ownerId],
  );
  const businessId = bRows[0].id;

  await pool.query(
    `insert into agents (business_id, name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal, is_active)
     values ($1, 'Aster', 'alloy', 'friendly', 'Hello!', 'Original prompt', 'sales', 'consultative', 'visit', true)`,
    [businessId],
  );

  try {
    // 1. Shared-secret auth: wrong/missing secret is rejected before any validation runs.
    {
      const missing = await call('POST', '/api/internal/agent/services', { business_id: businessId, name: 'X', price: 1 }, '');
      assert.equal(missing.status, 401, 'missing secret should be 401');
      const wrong = await call('POST', '/api/internal/agent/services', { business_id: businessId, name: 'X', price: 1 }, 'not-the-secret');
      assert.equal(wrong.status, 401, 'wrong secret should be 401');
      console.log('✓ Missing/wrong x-internal-secret rejected with 401');
    }

    // 2. create_service: reuses parseService's validation — this also proves the fix for the old
    // direct-SQL tool, which never validated anything (no name length, no price bounds).
    let serviceId;
    {
      const bad = await call('POST', '/api/internal/agent/services', { business_id: businessId, price: 10 });
      assert.equal(bad.status, 400, 'missing name should be rejected by parseService');

      const created = await call('POST', '/api/internal/agent/services', {
        business_id: businessId, name: 'Rose Oil 10ml', price: 450, duration_minutes: 15, description: 'Pure rose attar.',
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.service.name, 'Rose Oil 10ml');
      assert.equal(Number(created.body.service.price), 450);
      serviceId = created.body.service.id;
      console.log('✓ create_service: validated and inserted via the real route logic');
    }

    // 3. update_service_price: a partial patch (just price) merges onto the current row.
    {
      const updated = await call('PATCH', `/api/internal/agent/services/${serviceId}`, { business_id: businessId, price: 600 });
      assert.equal(updated.status, 200);
      assert.equal(Number(updated.body.service.price), 600);
      assert.equal(updated.body.service.name, 'Rose Oil 10ml', 'unchanged fields should survive the merge');
      console.log('✓ update_service_price: partial patch merged onto the current row');
    }

    // 4. update_receptionist_persona: partial patch onto the one active agent.
    {
      const updated = await call('PATCH', '/api/internal/agent/receptionist', { business_id: businessId, greeting: 'Welcome to our boutique!' });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.agent.greeting, 'Welcome to our boutique!');
      const { rows } = await pool.query('select personality from agents where business_id = $1 and is_active = true', [businessId]);
      assert.equal(rows[0].personality, 'friendly', 'fields not in the patch should be untouched');
      console.log('✓ update_receptionist_persona: partial patch applied, other fields untouched');
    }

    // 5. add_knowledge_entry
    {
      const bad = await call('POST', '/api/internal/agent/knowledge', { business_id: businessId, title: 'X' });
      assert.equal(bad.status, 400, 'content too short should be rejected');

      const created = await call('POST', '/api/internal/agent/knowledge', {
        business_id: businessId, title: 'Return Policy', content: 'Returns accepted within 14 days with receipt.', category: 'policies',
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.item.title, 'Return Policy');
      console.log('✓ add_knowledge_entry: validated and inserted');
    }

    // 6. update_business_hours: one day, merged with the other six (all default to closed first).
    {
      const updated = await call('PATCH', '/api/internal/agent/hours', { business_id: businessId, day: 1, is_open: true, open: '09:00', close: '18:00' });
      assert.equal(updated.status, 200);
      const { rows } = await pool.query(
        'select day_of_week, is_open, open_time, close_time from business_hours where business_id = $1 order by day_of_week',
        [businessId],
      );
      assert.equal(rows.length, 7, 'all seven days should exist after the merge');
      const monday = rows.find(r => r.day_of_week === 1);
      assert.equal(monday.is_open, true);
      assert.equal(monday.open_time.slice(0, 5), '09:00');
      console.log('✓ update_business_hours: one day updated, the other six defaulted and persisted');
    }

    console.log('ALL INTERNAL AGENT ROUTE TESTS PASSED 100%! 🚀');
  } finally {
    await pool.query('delete from businesses where id = $1', [businessId]);
    await pool.query('delete from users where id = $1', [ownerId]);
    await pool.end();
  }
}

run().catch(err => {
  console.error('Internal agent route test failed:', err);
  process.exit(1);
});
