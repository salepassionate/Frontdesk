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
  const [biz] = await query(`
    SELECT id, name, slug, phone, address, city, brand 
    FROM businesses 
    WHERE slug = 'addis-scent-house'
  `);
  console.log('Current Addis Scent House data:', biz);

  // Let's ensure it has a gorgeous royal amber / rose gold boutique brand identity
  const luxuryBrand = {
    display_name: 'Addis Scent House',
    tagline: 'Luxury French & Arabian Perfumery · Bole Medhanialem',
    accent: '#f59e0b', // Royal Amber / Gold
    font: 'serif',
    theme: 'dark',
    welcome_greeting: 'ጤና ይስጥልኝ! እንኳን ወደ አዲስ ሴንት ሀውስ በደህና መጡ። የእርስዎን ተወዳጅ ሽቶ ዛሬ ይዘዙ።',
  };

  await query(`
    UPDATE businesses 
    SET brand = $2::jsonb, 
        phone = COALESCE(NULLIF(phone, ''), '0911223344'),
        address = 'Bole Medhanialem, Edna Mall Area',
        city = 'Addis Ababa',
        updated_at = NOW()
    WHERE id = $1
  `, [biz.id, JSON.stringify(luxuryBrand)]);

  console.log('Configured Addis Scent House with Luxury Amber theme and Bole address.');
}

main().catch(console.error);
