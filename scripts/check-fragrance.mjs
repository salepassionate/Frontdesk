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
    SELECT id, name, slug, industry_id, is_active 
    FROM businesses 
    WHERE industry_id = 'fragrance' OR name ILIKE '%perfume%' OR name ILIKE '%fragrance%'
  `);
  console.log('Fragrance businesses found:', businesses);

  if (businesses.length === 0) {
    console.log('No fragrance shop found. Let us create a luxury Addis fragrance boutique...');
  } else {
    const biz = businesses[0];
    const items = await query(`SELECT id, title, price, category FROM catalog_items WHERE business_id = $1`, [biz.id]);
    console.log(`Business "${biz.name}" (${biz.slug}) has ${items.length} catalog items:`, items.slice(0, 5));
  }
}

main().catch(console.error);
