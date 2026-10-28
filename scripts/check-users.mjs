import { Client } from 'pg';

async function main() {
  const connectionString = process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk';
  const client = new Client({ connectionString });
  await client.connect();
  const res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'users'");
  console.log('User columns:', res.rows.map(r => r.column_name));
  await client.end();
}

main().catch(console.error);
