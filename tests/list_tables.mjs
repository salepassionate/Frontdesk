import pg from 'pg';

async function main() {
  const pool = new pg.Pool({
    connectionString: 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk'
  });
  
  for (const table of ['conversations', 'conversation_messages', 'catalog_items', 'sales_orders', 'sales_order_items', 'item_orders', 'appointments']) {
    const res = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = $1 
      ORDER BY ordinal_position
    `, [table]);
    console.log(`\nTable ${table}:`);
    console.log(res.rows.map(r => `  ${r.column_name}: ${r.data_type}`).join('\n'));
  }
  await pool.end();
}

main().catch(console.error);
