import { CATALOG_PRESETS } from '@/constants/presets';
import type { IndustryId } from '@/constants';
import type { VariantUnit } from '@/constants/shop-modules';

export type ItemType = 'service' | 'product' | 'listing';
export type ItemStatus = 'active' | 'inactive' | 'sold' | 'completed';
export type ItemHighlight = '' | 'bestseller' | 'new' | 'staff_pick' | 'clearance';

export type CatalogItem = {
  id: string; item_type: ItemType; title: string; description: string; category: string; price: number;
  price_max: number | null; price_type: string; status: ItemStatus; visible_to_ai: boolean; is_featured: boolean;
  storefront_enabled: boolean; images: string[]; photo_captions: Record<string, string>; features: string[]; details: { key: string; value: string }[];
  agent_id: string | null; deposit_amount: number | null; address: string; city: string; state: string; zip: string;
  highlight: ItemHighlight; created_at: string; updated_at: string;
  /** Catalog list only: sizes (db/sales.sql) summed up. */
  variant_count?: number; from_price?: number | null; total_stock?: number;
};

export type Variant = {
  id: string; label: string; sku: string; price: number; stock: number; is_active: boolean; sort_order: number;
  /** Shop modules (db/modules.sql): how it is sold, limits per order line, sample size, wholesale price count. */
  unit: VariantUnit; min_quantity: number; max_quantity: number; is_sample: boolean; tier_count: number;
};

export type ItemDraft = Omit<CatalogItem, 'id' | 'created_at' | 'updated_at'>;

export const ITEM_STATUSES: ItemStatus[] = ['active', 'inactive', 'sold', 'completed'];

/** Badge text and colour for an item's highlight (db/sales_rules.sql). */
export const HIGHLIGHTS: Record<Exclude<ItemHighlight, ''>, { label: string; tone: 'amber' | 'blue' | 'purple' | 'orange' }> = {
  bestseller: { label: 'Bestseller', tone: 'amber' }, new: { label: 'New arrival', tone: 'blue' },
  staff_pick: { label: 'Staff pick', tone: 'purple' }, clearance: { label: 'Clearance', tone: 'orange' },
};

export const PRICE_TYPE_LABELS: Record<string, string> = {
  fixed: 'Fixed Price', range: 'Price Range', starting_at: 'Starting At', call_for_price: 'Call for Price', free: 'Free',
};

export const presetFor = (industry: string) => CATALOG_PRESETS[industry as IndustryId] ?? CATALOG_PRESETS.default;

/** Industry label for an item type, e.g. listing → "Vehicle Listing". */
export function typeLabel(industry: string, type: string) {
  return presetFor(industry).itemTypes.find(option => option.value === type)?.label
    ?? { service: 'Service', product: 'Product', listing: 'Listing' }[type] ?? type;
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function emptyDraft(industry: string): ItemDraft {
  const type = presetFor(industry).itemTypes[0].value as ItemType;
  return {
    item_type: type, title: '', description: '', category: '', price: 0, price_max: null, price_type: 'fixed', status: 'active',
    visible_to_ai: true, is_featured: false, storefront_enabled: true, images: [], photo_captions: {}, features: [],
    details: (presetFor(industry).detailKeys[type] ?? []).map(key => ({ key, value: '' })),
    agent_id: null, deposit_amount: null, address: '', city: '', state: '', zip: '', highlight: '',
  };
}
