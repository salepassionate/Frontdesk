import { Pool, type PoolClient, type QueryResultRow } from 'pg';

// Server-only. One pool per server process; reused across hot reloads in dev.
const globalForPool = globalThis as unknown as { frontdeskPool?: Pool };

export const databaseConfigured = Boolean(process.env.DATABASE_URL);

function pool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. See docs/SETUP.md.');
  globalForPool.frontdeskPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  return globalForPool.frontdeskPool;
}

export async function query<T extends QueryResultRow>(text: string, values: unknown[] = []) {
  return (await pool().query<T>(text, values)).rows;
}

/**
 * Like `transaction`, but writes in it record where the buyer came from on
 * their customer-journey card (db/journey.sql reads `frontdesk.source`).
 */
export async function sourcedTransaction<T>(source: string, work: (client: PoolClient) => Promise<T>) {
  return transaction(async client => {
    if (source) await client.query("select set_config('frontdesk.source', $1, true)", [source]);
    return work(client);
  });
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await pool().connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
