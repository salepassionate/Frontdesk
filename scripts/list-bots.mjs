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
    if (key && vals.length) process.env[key.trim()] = vals.join('=').trim();
  }
}

import { query } from '../src/lib/db.ts';

async function main() {
  const businesses = await query(`
    SELECT id, name, slug, telegram_bot_username, 
           CASE WHEN telegram_bot_token IS NOT NULL AND telegram_bot_token <> '' THEN true ELSE false END as has_token
    FROM businesses
  `);
  console.log('Businesses and Bots:', businesses);
  process.exit(0);
}

main().catch(console.error);
