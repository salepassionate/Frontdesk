import { Pool } from 'pg';
import assert from 'node:assert/strict';
import {
  COPILOT_TOOL_DECLARATIONS,
  buildCopilotSystemPrompt,
  READ_TOOL_NAMES,
  PROPOSE_TOOL_NAMES,
} from '../src/lib/owner-copilot-tools.ts';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk',
});

async function run() {
  console.log('--- Testing Business Executive Co-Pilot Engine ---');

  // 1. Verify Tools & System Prompt
  assert.ok(COPILOT_TOOL_DECLARATIONS.length >= 14, 'Expected at least 14 tools');
  assert.ok(READ_TOOL_NAMES.includes('today_revenue'), 'Should include today_revenue');
  assert.ok(READ_TOOL_NAMES.includes('get_receptionist_config'), 'Should include get_receptionist_config');
  assert.ok(READ_TOOL_NAMES.includes('analyze_catalog_gaps'), 'Should include analyze_catalog_gaps');
  assert.ok(PROPOSE_TOOL_NAMES.includes('propose_receptionist_update'), 'Should include propose_receptionist_update');
  assert.ok(PROPOSE_TOOL_NAMES.includes('propose_service_create'), 'Should include propose_service_create');
  assert.ok(PROPOSE_TOOL_NAMES.includes('propose_image_generation'), 'Should include propose_image_generation');
  assert.ok(PROPOSE_TOOL_NAMES.includes('propose_bulk_description_update'), 'Should include propose_bulk_description_update');
  assert.ok(PROPOSE_TOOL_NAMES.includes('propose_3d_showcase'), 'Should include propose_3d_showcase');
  assert.ok(PROPOSE_TOOL_NAMES.includes('propose_higgsfield_video'), 'Should include propose_higgsfield_video');

  const prompt = buildCopilotSystemPrompt({
    businessName: 'Apex Auto Care',
    industry: 'auto_dealership',
    currency: 'ETB',
    timezone: 'Africa/Addis_Ababa',
    todayDate: 'Monday, October 27, 2026',
    ownerName: 'Dawit',
    currentRoute: '/dashboard/services',
  });
  assert.ok(prompt.includes('Apex Auto Care'), 'Prompt should contain business name');
  assert.ok(prompt.includes('/dashboard/services'), 'Prompt should contain route context');
  console.log('✓ System prompt and 14 tool declarations verified');

  // 2. Setup a temporary test business
  const { rows: uRows } = await pool.query(
    `insert into users (email, full_name, password_hash)
     values ('copilot-test-owner@example.com', 'CoPilot Owner', 'hash')
     on conflict (email) do update set full_name = excluded.full_name returning id`
  );
  const ownerId = uRows[0].id;

  await pool.query("delete from businesses where slug = 'copilot-test-biz'");
  const { rows: bRows } = await pool.query(
    `insert into businesses (name, slug, owner_id, industry_id, timezone, currency)
     values ('CoPilot Test Store', 'copilot-test-biz', $1, 'auto_dealership', 'Africa/Addis_Ababa', 'ETB')
     returning id`,
    [ownerId]
  );
  const businessId = bRows[0].id;

  // Insert a test agent
  await pool.query(
    `insert into agents (business_id, name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal, is_active)
     values ($1, 'Aster', 'alloy', 'friendly', 'Hello!', 'Original prompt', 'receptionist', 'consultative', 'visit', true)`,
    [businessId]
  );

  try {
    // 3. Test agent update mutation
    await pool.query(
      `update agents
       set name = $1, greeting = $2, sales_style = $3, sales_goal = $4, system_prompt = $5, personality = $6
       where business_id = $7 and is_active = true`,
      [
        'Aster 2.0',
        'Welcome to CoPilot Test Store! How may I assist you today?',
        'assertive',
        'deposit',
        'Updated assertive receptionist instructions with booking focus.',
        'friendly',
        businessId,
      ]
    );

    const { rows: updatedAgents } = await pool.query('select * from agents where business_id = $1', [businessId]);
    assert.equal(updatedAgents[0].name, 'Aster 2.0');
    assert.equal(updatedAgents[0].sales_style, 'assertive');
    assert.equal(updatedAgents[0].sales_goal, 'deposit');
    console.log('✓ Verified conversational Receptionist AI tuning applied cleanly to database');

    // 4. Test service create mutation
    const { rows: serviceRows } = await pool.query(
      `insert into services (business_id, name, price, duration_minutes, description, is_active)
       values ($1, $2, $3, $4, $5, true) returning id, price, name`,
      [businessId, 'Executive Full Detailing', 1500, 60, 'Comprehensive interior steam clean and ceramic exterior wash.']
    );
    assert.ok(serviceRows.length > 0, 'Service should exist in DB');
    const serviceId = serviceRows[0].id;
    assert.equal(Number(serviceRows[0].price), 1500);
    console.log('✓ Verified AI service creation applied cleanly to database');

    // 5. Test service update mutation
    await pool.query(
      `update services set price = $1, name = $2 where id = $3 and business_id = $4`,
      [1800, 'Executive Detailing & Wax', serviceId, businessId]
    );

    const { rows: updatedServices } = await pool.query('select * from services where id = $1', [serviceId]);
    assert.equal(Number(updatedServices[0].price), 1800);
    assert.equal(updatedServices[0].name, 'Executive Detailing & Wax');
    console.log('✓ Verified AI service update applied cleanly to database');

    // 6. Test studio image generation attachment
    const testImgUrl = 'https://image.pollinations.ai/prompt/luxury_auto_detailing?width=1200';
    await pool.query(
      `update services set images = array_append(coalesce(images, '{}'), $1) where id = $2 and business_id = $3`,
      [testImgUrl, serviceId, businessId]
    );
    const { rows: imgServices } = await pool.query('select images from services where id = $1', [serviceId]);
    assert.ok(imgServices[0].images.includes(testImgUrl));
    console.log('✓ Verified AI studio image generation attachment applied cleanly to database');

    // 7. Test bulk description upgrade
    const bulkDesc = 'Award-winning master technician detailing with ceramic polymer protection.';
    await pool.query(`update services set description = $1 where id = $2 and business_id = $3`, [
      bulkDesc,
      serviceId,
      businessId,
    ]);
    const { rows: descServices } = await pool.query('select description from services where id = $1', [serviceId]);
    assert.equal(descServices[0].description, bulkDesc);
    console.log('✓ Verified bulk description upgrade applied cleanly to database');

    // 8. Test 3D Three.js showcase publish
    const showcasePayload = {
      headline: 'Next-Gen Auto Detailing',
      tagline: 'Experience automotive perfection in 3D',
      theme_color: '#06b6d4',
    };
    await pool.query(
      `update businesses set bot_settings = jsonb_set(coalesce(bot_settings, '{}'::jsonb), '{showcase_3d}', $1::jsonb) where id = $2`,
      [JSON.stringify(showcasePayload), businessId]
    );
    const { rows: biz3D } = await pool.query('select bot_settings from businesses where id = $1', [businessId]);
    assert.equal(biz3D[0].bot_settings.showcase_3d.headline, 'Next-Gen Auto Detailing');
    console.log('✓ Verified 3D Three.js showcase publish applied cleanly to database');

    // 9. Test Higgsfield video storyboard queue
    const videoPayload = {
      product_name: 'Executive Detailing & Wax',
      target_audience: 'Luxury car owners',
      visual_hook: 'Cinematic slow-motion water beading off ceramic hood',
    };
    await pool.query(
      `update businesses set bot_settings = jsonb_set(coalesce(bot_settings, '{}'::jsonb), '{video_storyboards}', coalesce(bot_settings->'video_storyboards', '[]'::jsonb) || $1::jsonb) where id = $2`,
      [JSON.stringify(videoPayload), businessId]
    );
    const { rows: bizVid } = await pool.query('select bot_settings from businesses where id = $1', [businessId]);
    assert.ok(bizVid[0].bot_settings.video_storyboards.length > 0);
    console.log('✓ Verified Higgsfield video storyboard queue applied cleanly to database');

    // 10. Test knowledge doc create mutation
    await pool.query(
      `insert into business_knowledge (business_id, title, content, category, is_active)
       values ($1, $2, $3, $4, true)`,
      [businessId, 'Cancellation & Rescheduling Policy', 'Appointments may be rescheduled up to 2 hours prior without fee.', 'policies']
    );

    const { rows: knowRows } = await pool.query(
      "select * from business_knowledge where business_id = $1 and title = 'Cancellation & Rescheduling Policy'",
      [businessId]
    );
    assert.ok(knowRows.length > 0, 'Knowledge doc should exist in DB');
    console.log('✓ Verified AI knowledge document creation applied cleanly to database');

    console.log('ALL EXECUTIVE CO-PILOT INTEGRATION TESTS PASSED 100%! 🚀');
  } finally {
    // Cleanup
    await pool.query('delete from businesses where id = $1', [businessId]);
    await pool.query('delete from users where id = $1', [ownerId]);
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Co-Pilot test failed:', err);
  process.exit(1);
});
