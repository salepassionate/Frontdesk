// Catalog Excel/CSV import (APP_SPEC C3, Flow 21): the column reference, the
// template's example rows, and turning sheet rows into item payloads with
// per-row issues. Pure functions, used in the browser.

export const IMPORT_COLUMNS: { key: string; required?: boolean; enum?: boolean; hint: string }[] = [
  { key: 'title', required: true, hint: 'Name of the item (required)' },
  { key: 'description', hint: 'Short description' },
  { key: 'category', hint: 'e.g. Electronics, Consulting' },
  { key: 'item_type', enum: true, hint: 'service · product · listing' },
  { key: 'price', hint: 'Number, e.g. 99.99' },
  { key: 'price_type', enum: true, hint: 'fixed · starting_at · range · call_for_price' },
  { key: 'address', hint: 'Location (optional)' },
  { key: 'city', hint: 'Location (optional)' },
  { key: 'state', hint: 'Location (optional)' },
  { key: 'zip', hint: 'Location (optional)' },
  { key: 'features', hint: 'Semicolon-separated, e.g. Fast; Reliable' },
  { key: 'status', enum: true, hint: 'active · inactive · sold · completed' },
  { key: 'storefront_enabled', enum: true, hint: 'true or false' },
  { key: 'sizes', hint: 'Size:price per size, e.g. "100 ml:4200; 50 ml:2500"; per-size stock with "100 ml:4200:3"' },
  { key: 'stock', hint: 'Stock per size (blank = 0)' },
];

export const EXAMPLE_ROWS: string[][] = [
  ['Premium Consultation', 'One-hour strategy session with senior expert', 'Consulting', 'service', '250', 'fixed', '123 Main St', 'New York', 'NY', '10001', 'Video call available; Report included', 'active', 'true'],
  ['Wireless Headphones Pro', 'Noise-cancelling, 30hr battery life', 'Electronics', 'product', '149', 'fixed', '', '', '', '', 'Bluetooth 5.0; USB-C charging; Foldable', 'active', 'true'],
  ['Downtown Office Space', '1,200 sqft open-plan office, 6th floor', 'Commercial', 'listing', '3500', 'starting_at', '88 Park Ave', 'Austin', 'TX', '78701', 'Parking included; 24/7 access; Kitchen', 'active', 'false'],
];

const ENUMS: Record<string, string[]> = {
  item_type: ['service', 'product', 'listing'],
  price_type: ['fixed', 'starting_at', 'range', 'call_for_price', 'free'],
  status: ['active', 'inactive', 'sold', 'completed'],
  storefront_enabled: ['true', 'false', 'yes', 'no', '1', '0'],
};

/** RFC 4180-style CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(cells => cells.some(cell => cell.trim()));
}

export type ImportRow = { values: Record<string, string>; issues: string[] };

/** First row = headers (case/space-insensitive). Returns one entry per data row. `extraColumns` are the business's attribute keys. */
export function rowsFromSheet(sheet: unknown[][], extraColumns: string[] = []): ImportRow[] {
  if (sheet.length < 2) return [];
  const headers = sheet[0].map(cell => String(cell ?? '').trim().toLowerCase().replace(/\s+/g, '_'));
  return sheet.slice(1)
    .filter(cells => cells.some(cell => String(cell ?? '').trim()))
    .map(cells => {
      const values: Record<string, string> = {};
      const known = [...IMPORT_COLUMNS.map(column => column.key), ...extraColumns];
      headers.forEach((header, index) => {
        if (known.includes(header)) values[header] = String(cells[index] ?? '').trim();
      });
      const issues: string[] = [];
      if (!values.title) issues.push('title is required');
      for (const [key, allowed] of Object.entries(ENUMS)) {
        if (values[key] && !allowed.includes(values[key].toLowerCase())) issues.push(`${key} "${values[key]}" is not one of ${allowed.slice(0, 4).join(', ')}`);
      }
      if (values.price && !Number.isFinite(Number(values.price.replace(/[$,\s]/g, '')))) issues.push(`price "${values.price}" is not a number`);
      if (values.price) values.price = values.price.replace(/[$,\s]/g, '');
      return { values, issues };
    });
}
