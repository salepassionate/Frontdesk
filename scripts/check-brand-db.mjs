import fs from 'fs';
import path from 'path';

// Load .env.local
const envPath = path.resolve('.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...vals] = trimmed.split('=');
    if (key && vals.length) {
      process.env[key.trim()] = vals.join('=').trim();
    }
  }
}

import { query } from '../src/lib/db.ts';

async function main() {
  const cols = await query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'businesses' AND column_name IN ('brand', 'custom_terms', 'logo_url')
  `);
  console.log('Columns in businesses:', cols);

  // Also ensure column exists
  await query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS brand jsonb NOT NULL DEFAULT '{}'`);
  console.log('Ensured businesses.brand column exists.');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
