import { HttpError } from './api-server';
import { query, transaction } from './db';
import { LOCKED_PAGES, MENU_PAGES, SECTIONS, type MenuEntry, type SectionKey } from '@/components/dashboard/nav';

// Server-only. The dashboard menu a business sees: platform defaults per industry (nav_defaults) with the
// business's own choices on top (business_nav). The pages are in nav.ts; see db/menu.sql.

export async function loadMenu(businessId: string): Promise<MenuEntry[]> {
  return query<MenuEntry>('select page_key, visible, section, sort_order from business_menu($1)', [businessId]);
}

/** The editor's view: every page with its effective choice, and whether the business changed anything. */
export async function menuForEditor(businessId: string) {
  const rows = await query<MenuEntry & { custom: boolean }>('select page_key, visible, section, sort_order, custom from business_menu($1)', [businessId]);
  const chosen = new Map(rows.map(row => [row.page_key, row]));
  return {
    custom: rows.some(row => row.custom),
    pages: MENU_PAGES.map(page => {
      const row = chosen.get(page.key);
      return {
        key: page.key, visible: LOCKED_PAGES.includes(page.key) || (row?.visible ?? true), locked: LOCKED_PAGES.includes(page.key),
        section: (row?.section ?? page.section) as SectionKey, sort_order: row?.sort_order ?? 1000 + page.index,
      };
    }),
  };
}

type Choice = { key: string; visible: boolean; section: string; sort_order: number };

export function parseChoices(body: unknown): Choice[] {
  const list = (body as { pages?: unknown })?.pages;
  if (!Array.isArray(list) || list.length > MENU_PAGES.length) throw new HttpError(400, 'Send the list of pages.');
  const known = new Set(MENU_PAGES.map(page => page.key));
  const sections = new Set<string>(SECTIONS.map(section => section.key));
  const seen = new Set<string>();
  return list.map(raw => {
    const item = raw as Partial<Choice>;
    if (typeof item.key !== 'string' || !known.has(item.key) || seen.has(item.key)) throw new HttpError(400, 'Unknown page in the menu.');
    seen.add(item.key);
    if (typeof item.section !== 'string' || !sections.has(item.section)) throw new HttpError(400, 'Choose a section for each page.');
    return {
      key: item.key, section: item.section,
      visible: LOCKED_PAGES.includes(item.key) ? true : item.visible !== false,
      sort_order: Math.max(0, Math.min(9999, Math.round(Number(item.sort_order) || 0))),
    };
  });
}

/** Replaces the business's own menu with exactly these choices (one transaction). */
export async function saveMenu(businessId: string, choices: Choice[]) {
  await transaction(async client => {
    await client.query('delete from business_nav where business_id = $1', [businessId]);
    for (const choice of choices) {
      await client.query(
        'insert into business_nav (business_id, page_key, visible, section, sort_order) values ($1, $2, $3, $4, $5)',
        [businessId, choice.key, choice.visible, choice.section, choice.sort_order]);
    }
  });
}

export async function resetMenu(businessId: string) {
  await query('delete from business_nav where business_id = $1', [businessId]);
}
