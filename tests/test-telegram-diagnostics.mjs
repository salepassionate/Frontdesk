import { Client } from 'pg';

async function testTelegramDiagnosticsDB() {
  const client = new Client({ connectionString: 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk' });
  await client.connect();

  console.log('--- Testing Telegram Diagnostics & Stats DB ---');

  const { rows: bRows } = await client.query('select id, name from businesses limit 1');
  if (bRows.length === 0) throw new Error('No business found');
  const businessId = bRows[0].id;

  const testChatId = 9988776655;

  // Clean existing test chat
  await client.query('delete from telegram_messages where business_id = $1 and chat_id = $2', [businessId, testChatId]);
  await client.query('delete from telegram_chats where business_id = $1 and chat_id = $2', [businessId, testChatId]);

  // Initial stats
  const { rows: before } = await client.query(
    `select
       (select count(*) from telegram_chats where business_id = $1) as total_chats,
       (select count(*) from telegram_messages where business_id = $1 and at >= current_date) as today_messages`,
    [businessId]
  );
  const initialChats = Number(before[0].total_chats);
  const initialMessages = Number(before[0].today_messages);

  // Insert mock telegram chat & message
  await client.query(
    `insert into telegram_chats (business_id, chat_id, first_name, username, source)
     values ($1, $2, 'Diagnostic Tester', 'diag_user', 'telegram')`,
    [businessId, testChatId]
  );

  await client.query(
    `insert into telegram_messages (business_id, chat_id, role, text, at)
     values ($1, $2, 'user', 'Hello, testing telegram diagnostics', now())`,
    [businessId, testChatId]
  );

  // Stats after insertion
  const { rows: after } = await client.query(
    `select
       (select count(*) from telegram_chats where business_id = $1) as total_chats,
       (select count(*) from telegram_messages where business_id = $1 and at >= current_date) as today_messages`,
    [businessId]
  );

  const newChats = Number(after[0].total_chats);
  const newMessages = Number(after[0].today_messages);

  if (newChats !== initialChats + 1) throw new Error(`Expected chats ${initialChats + 1}, got ${newChats}`);
  if (newMessages !== initialMessages + 1) throw new Error(`Expected messages ${initialMessages + 1}, got ${newMessages}`);

  console.log(`✓ Total chats incremented: ${initialChats} -> ${newChats}`);
  console.log(`✓ Today messages incremented: ${initialMessages} -> ${newMessages}`);

  // Cleanup
  await client.query('delete from telegram_messages where business_id = $1 and chat_id = $2', [businessId, testChatId]);
  await client.query('delete from telegram_chats where business_id = $1 and chat_id = $2', [businessId, testChatId]);

  console.log('✅ Telegram Diagnostics & Stats DB verified successfully!');
  await client.end();
}

testTelegramDiagnosticsDB().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
