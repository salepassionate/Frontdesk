import { HttpError } from './api-server';
import { query } from './db';
import { MAX_BRANCHES, SHOP_MODULES, type ShopModule } from '@/constants/shop-modules';

// Server-only. Optional shop modules (db/modules.sql): which ones a shop has on,
// and branch (pickup location) validation.

export async function businessModules(businessId: string): Promise<ShopModule[]> {
  const [row] = await query<{ modules: string[] }>('select modules from businesses where id = $1', [businessId]);
  return (row?.modules ?? []).filter((module): module is ShopModule => (SHOP_MODULES as readonly string[]).includes(module));
}

/** A modules list from the browser: known keys only, each once. */
export function parseModules(value: unknown): ShopModule[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'Choose which modules to use.');
  const modules = [...new Set(value.map(String))];
  if (modules.some(module => !(SHOP_MODULES as readonly string[]).includes(module))) throw new HttpError(400, 'Unknown module.');
  return SHOP_MODULES.filter(module => modules.includes(module));
}

export const BRANCH_COLUMNS = 'id, name, address, phone, hours, map_url, is_active, sort_order';

export type BranchInput = { name: string; address: string; phone: string; hours: string; map_url: string; is_active: boolean };

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

/** Validates a branch; `current` fills fields a partial edit leaves out. */
export function parseBranch(body: Record<string, unknown>, current?: BranchInput): BranchInput {
  const merged = { ...current, ...body };
  const name = text(merged.name, 80);
  if (!name) throw new HttpError(400, 'Give the branch a name, e.g. Bole branch.');
  const mapUrl = text(merged.map_url, 500);
  if (mapUrl && !/^https?:\/\//i.test(mapUrl)) throw new HttpError(400, 'The map link must start with https://');
  if (merged.is_active !== undefined && typeof merged.is_active !== 'boolean') throw new HttpError(400, 'Choose open or closed.');
  return {
    name, address: text(merged.address, 200), phone: text(merged.phone, 40), hours: text(merged.hours, 120), map_url: mapUrl,
    is_active: merged.is_active ?? true,
  };
}

export async function assertBranchCapacity(businessId: string) {
  const [{ count }] = await query<{ count: number }>('select count(*)::int as count from branches where business_id = $1', [businessId]);
  if (count >= MAX_BRANCHES) throw new HttpError(400, `You can add up to ${MAX_BRANCHES} branches.`);
}
