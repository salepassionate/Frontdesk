import { Client } from 'pg';

async function migrate() {
  const connectionString = process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk';
  const client = new Client({ connectionString });
  await client.connect();

  console.log('Migrating users table for Telegram authentication...');
  await client.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_id bigint;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_username text;
    CREATE UNIQUE INDEX IF NOT EXISTS users_telegram_id ON users(telegram_id) WHERE telegram_id IS NOT NULL;
  `);

  console.log('Migration completed successfully.');
  await client.end();
}

migrate().catch(console.error);
