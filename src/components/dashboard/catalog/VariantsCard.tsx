'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Boxes, Check, Package, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import { MAX_PRICE_TIERS, VARIANT_UNITS, type ShopModule, type VariantUnit } from '@/constants/shop-modules';
import type { Variant } from './types';

// Item detail › Sizes & stock (db/sales.sql). The AI on Telegram sells an item
// with sizes only through them and checks stock before an order is confirmed.
// Shop modules (db/modules.sql) add: how a size is sold (bottle / ml / tola / gram) with
// min/max per order, a sample flag, and wholesale prices per size.

type Draft = {
  label: string; sku: string; price: string; stock: string; is_active: boolean;
  unit: VariantUnit; min_quantity: string; max_quantity: string; is_sample: boolean;
};

const EMPTY: Draft = { label: '', sku: '', price: '', stock: '0', is_active: true, unit: 'bottle', min_quantity: '1', max_quantity: '10', is_sample: false };
const toDraft = (variant: Variant): Draft => ({
  label: variant.label, sku: variant.sku, price: String(variant.price), stock: String(variant.stock), is_active: variant.is_active,
  unit: variant.unit, min_quantity: String(variant.min_quantity), max_quantity: String(variant.max_quantity), is_sample: variant.is_sample,
});
const toBody = (draft: Draft) => ({
  ...draft, price: draft.price === '' ? null : Number(draft.price), stock: Number(draft.stock || 0),
  min_quantity: Number(draft.min_quantity || 1), max_quantity: Number(draft.max_quantity || 1),
});

const UNIT_LABELS: Record<VariantUnit, string> = { bottle: 'Bottle', ml: 'per ml', tola: 'per tola', gram: 'per gram' };
/** Suggested min/max per order for each unit; applied while the owner hasn't changed them. */
const SUGGESTED: Record<VariantUnit, [string, string]> = { bottle: ['1', '10'], ml: ['3', '100'], tola: ['1', '10'], gram: ['1', '100'] };

/** Picks a new unit, moving min/max to the new unit's suggestion while they still hold the old one's. */
function withUnit(draft: Draft, unit: VariantUnit): Partial<Draft> {
  const [min, max] = SUGGESTED[draft.unit];
  const untouched = draft.min_quantity === min && draft.max_quantity === max;
  return untouched ? { unit, min_quantity: SUGGESTED[unit][0], max_quantity: SUGGESTED[unit][1] } : { unit };
}

const priceLabel = (unit: VariantUnit) => (unit === 'bottle' ? 'price' : `price per ${unit}`);
const stockLabel = (unit: VariantUnit) => (unit === 'bottle' ? 'stock' : `stock (${unit})`);

export function VariantsCard({ itemId, currency }: { itemId: string; currency: string }) {
  const toast = useToast();
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [modules, setModules] = useState<ShopModule[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [adding, setAdding] = useState<Draft>(EMPTY);
  const [deleting, setDeleting] = useState<Variant | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const { variants: list, modules: on } = await api<{ variants: Variant[]; modules: ShopModule[] }>(`/api/catalog/${itemId}/variants`);
      setVariants(list);
      setModules(on);
      setDrafts(Object.fromEntries(list.map(variant => [variant.id, toDraft(variant)])));
    } catch (issue) { toast.error(errorMessage(issue)); }
  }, [itemId, toast]);
  useEffect(() => { void load(); }, [load]);

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy('new');
    try {
      await api(`/api/catalog/${itemId}/variants`, { method: 'POST', body: toBody(adding) });
      toast.success(`Size "${adding.label.trim()}" added`);
      setAdding(EMPTY);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function save(variant: Variant, body: object, success: string) {
    setBusy(variant.id);
    try {
      await api(`/api/catalog/${itemId}/variants/${variant.id}`, { method: 'PATCH', body });
      toast.success(success);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function remove(variant: Variant) {
    setDeleting(null);
    try {
      await api(`/api/catalog/${itemId}/variants/${variant.id}`, { method: 'DELETE' });
      toast.success(`Size "${variant.label}" deleted`);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  const active = variants?.filter(variant => variant.is_active) ?? [];
  const totalStock = active.reduce((sum, variant) => sum + variant.stock, 0);
  const activePrices = active.map(variant => variant.price);
  const set = (id: string, patch: Partial<Draft>) => setDrafts(current => ({ ...current, [id]: { ...current[id], ...patch } }));
  const samples = modules.includes('samples');
  const wholesale = modules.includes('wholesale');
  // "Sold by" shows while oils by measure is on, or when a size already uses a unit.
  const units = modules.includes('measured_oils') || Boolean(variants?.some(variant => variant.unit !== 'bottle'));
  const hasOptions = units || samples || wholesale;

  return (
    <Card className="pb-4">
      <CardHeader icon={Boxes} tint="purple" title="Sizes & stock"
        subtitle={variants?.length ? `${variants.length} size${variants.length === 1 ? '' : 's'} · ${totalStock} in stock` : 'Add sizes so your AI can take orders on Telegram'} />
      <div className="mt-4 overflow-x-auto px-5">
        <div className="min-w-[640px] space-y-2">
          <div className="grid grid-cols-[1.6fr_1fr_0.8fr_1fr_auto_auto] gap-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
            <span>Size</span><span>Price ({currency})</span><span>Stock</span><span>SKU</span><span>Active</span><span className="w-[88px]" />
          </div>
          {variants?.map(variant => {
            const draft = drafts[variant.id] ?? toDraft(variant);
            const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(variant));
            return (
              <form key={variant.id} onSubmit={event => { event.preventDefault(); void save(variant, toBody(draft), 'Size saved'); }}
                className={cn('rounded-lg', hasOptions && 'border-b border-ink-700/60 pb-2', !variant.is_active && 'opacity-60')}>
                <div className="grid grid-cols-[1.6fr_1fr_0.8fr_1fr_auto_auto] items-center gap-2">
                  <Input value={draft.label} onChange={event => set(variant.id, { label: event.target.value })} maxLength={60} required aria-label="Size" />
                  <UnitHint unit={draft.unit} kind="price">
                    <Input type="number" min={0} step="0.01" value={draft.price} onChange={event => set(variant.id, { price: event.target.value })} required aria-label={`${variant.label} ${priceLabel(draft.unit)}`} />
                  </UnitHint>
                  <UnitHint unit={draft.unit} kind="stock">
                    <Input type="number" min={0} step={1} value={draft.stock} onChange={event => set(variant.id, { stock: event.target.value })} required aria-label={`${variant.label} ${stockLabel(draft.unit)}`}
                      className={cn(variant.stock === 0 && !dirty && 'border-orange-500/50 text-orange-300')} />
                  </UnitHint>
                  <Input value={draft.sku} onChange={event => set(variant.id, { sku: event.target.value })} maxLength={60} placeholder="—" aria-label={`${variant.label} SKU`} className="font-mono text-xs" />
                  <Toggle checked={variant.is_active} disabled={busy === variant.id}
                    onChange={value => void save(variant, { is_active: value }, value ? 'Size active' : 'Size hidden from the AI')} label={`${variant.label} active`} />
                  <div className="flex w-[88px] items-center justify-end gap-1">
                    {dirty && <Button type="submit" size="sm" loading={busy === variant.id} aria-label={`Save ${variant.label}`}>{busy !== variant.id && <Check className="h-3.5 w-3.5" />}</Button>}
                    <button type="button" onClick={() => setDeleting(variant)} aria-label={`Delete ${variant.label}`}
                      className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                {hasOptions && (
                  <SizeOptions draft={draft} name={variant.label} units={units} samples={samples} onChange={patch => set(variant.id, patch)}>
                    {wholesale && <TiersEditor itemId={itemId} variant={variant} currency={currency} onSaved={load} />}
                  </SizeOptions>
                )}
              </form>
            );
          })}
          <form onSubmit={add} className="border-t border-ink-700 pt-3">
            <div className="grid grid-cols-[1.6fr_1fr_0.8fr_1fr_auto_auto] items-center gap-2">
              <Input value={adding.label} onChange={event => setAdding({ ...adding, label: event.target.value })} maxLength={60} required placeholder="e.g. 100 ml EDP" aria-label="New size" />
              <UnitHint unit={adding.unit} kind="price">
                <Input type="number" min={0} step="0.01" value={adding.price} onChange={event => setAdding({ ...adding, price: event.target.value })} required placeholder="0.00" aria-label={`New size ${priceLabel(adding.unit)}`} />
              </UnitHint>
              <UnitHint unit={adding.unit} kind="stock">
                <Input type="number" min={0} step={1} value={adding.stock} onChange={event => setAdding({ ...adding, stock: event.target.value })} required aria-label={`New size ${stockLabel(adding.unit)}`} />
              </UnitHint>
              <Input value={adding.sku} onChange={event => setAdding({ ...adding, sku: event.target.value })} maxLength={60} placeholder="SKU (optional)" aria-label="New size SKU" className="font-mono text-xs" />
              <Toggle checked={adding.is_active} onChange={value => setAdding({ ...adding, is_active: value })} label="New size active" />
              <div className="flex w-[88px] justify-end">
                <Button type="submit" size="sm" variant="secondary" loading={busy === 'new'}>{busy !== 'new' && <Plus className="h-3.5 w-3.5" />} Add</Button>
              </div>
            </div>
            {(units || samples) && (
              <SizeOptions draft={adding} name="New size" units={units} samples={samples} onChange={patch => setAdding(current => ({ ...current, ...patch }))} />
            )}
          </form>
        </div>
      </div>
      {activePrices.length > 0 && (
        <p className="mt-3 px-5 text-xs text-muted">
          From {formatPrice(Math.min(...activePrices), currency)}. Approved chat orders take stock automatically; every stock change is logged.
        </p>
      )}
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} size="sm" title="Delete size?"
        subtitle={deleting ? `"${deleting.label}" will no longer be offered by your AI.` : ''}
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button><Button variant="danger" onClick={() => deleting && void remove(deleting)}>Delete</Button></>}>
        <p className="text-sm text-gray-400">Past orders keep the size name and price. To stop selling it for a while, turn it off instead.</p>
      </Modal>
    </Card>
  );
}

/** "Price per ml" / "Stock (ml)" under the input for sizes sold by measure. */
function UnitHint({ unit, kind, children }: { unit: VariantUnit; kind: 'price' | 'stock'; children: ReactNode }) {
  if (unit === 'bottle') return <>{children}</>;
  return (
    <div>
      {children}
      <span className="mt-0.5 block px-1 text-[10px] text-gray-500">{kind === 'price' ? `Price per ${unit}` : `Stock (${unit})`}</span>
    </div>
  );
}

/** Second line of a size: sold by, min/max per order, sample flag (and the wholesale editor). */
function SizeOptions({ draft, name, units, samples, onChange, children }: {
  draft: Draft; name: string; units: boolean; samples: boolean; onChange: (patch: Partial<Draft>) => void; children?: ReactNode;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-gray-400">
      {units && (
        <>
          <label className="flex items-center gap-2">Sold by
            <Select value={draft.unit} onChange={event => onChange(withUnit(draft, event.target.value as VariantUnit))} aria-label={`${name} sold by`} className="h-8 w-28 py-0 text-xs">
              {VARIANT_UNITS.map(unit => <option key={unit} value={unit}>{UNIT_LABELS[unit]}</option>)}
            </Select>
          </label>
          <label className="flex items-center gap-2">Min per order
            <Input type="number" min={1} max={1000} step={1} value={draft.min_quantity} onChange={event => onChange({ min_quantity: event.target.value })} required
              aria-label={`${name} minimum per order`} className="h-8 w-20 py-0 text-xs" />
          </label>
          <label className="flex items-center gap-2">Max per order
            <Input type="number" min={Number(draft.min_quantity) || 1} max={1000} step={1} value={draft.max_quantity} onChange={event => onChange({ max_quantity: event.target.value })} required
              aria-label={`${name} maximum per order`} className="h-8 w-20 py-0 text-xs" />
            <span className="text-gray-500">{draft.unit === 'bottle' ? 'bottles' : draft.unit}</span>
          </label>
        </>
      )}
      {samples && (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={draft.is_sample} onChange={event => onChange({ is_sample: event.target.checked })} className="accent-crimson" />
          Sample / decant
        </label>
      )}
      {children}
    </div>
  );
}

type Tier = { min_quantity: string; price: string };

/** Wholesale prices of one size: from a quantity, a lower price per unit (saved as a whole list). */
function TiersEditor({ itemId, variant, currency, onSaved }: { itemId: string; variant: Variant; currency: string; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [tiers, setTiers] = useState<Tier[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = `/api/catalog/${itemId}/variants/${variant.id}/tiers`;
  const units = variant.unit === 'bottle' ? 'bottles' : variant.unit;

  async function show() {
    setOpen(true);
    try {
      const { tiers: list } = await api<{ tiers: { min_quantity: number; price: number }[] }>(url);
      setTiers(list.map(tier => ({ min_quantity: String(tier.min_quantity), price: String(tier.price) })));
    } catch (issue) { toast.error(errorMessage(issue)); setOpen(false); }
  }

  function close() { setOpen(false); setTiers(null); }

  async function save() {
    if (!tiers) return;
    setBusy(true);
    try {
      await api(url, { method: 'PUT', body: { tiers: tiers.map(tier => ({ min_quantity: Number(tier.min_quantity), price: tier.price === '' ? null : Number(tier.price) })) } });
      toast.success(`Wholesale prices for "${variant.label}" saved`);
      close();
      await onSaved();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  const change = (index: number, patch: Partial<Tier>) => setTiers(current => current && current.map((tier, at) => (at === index ? { ...tier, ...patch } : tier)));

  if (!open) {
    return (
      <button type="button" onClick={() => void show()} className="inline-flex items-center gap-1.5 text-blue-400 hover:underline">
        <Package className="h-3.5 w-3.5" /> Wholesale prices{variant.tier_count > 0 && ` (${variant.tier_count})`}
      </button>
    );
  }
  return (
    <div className="w-full rounded-lg border border-ink-700 bg-ink-850 p-3">
      <div className="mb-2 text-[11px] text-gray-400">
        Wholesale prices for &quot;{variant.label}&quot;: the price of one {variant.unit} from a quantity, lower than {formatPrice(variant.price, currency)}.
      </div>
      {tiers === null ? <p className="text-muted">Loading…</p> : (
        <div className="space-y-2">
          {tiers.map((tier, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <span>From</span>
              <Input type="number" min={2} max={1000} step={1} value={tier.min_quantity} onChange={event => change(index, { min_quantity: event.target.value })}
                aria-label="From quantity" className="h-8 w-20 py-0 text-xs" />
              <span>{units}:</span>
              <Input type="number" min={0} step="0.01" value={tier.price} onChange={event => change(index, { price: event.target.value })}
                aria-label="Price per unit" placeholder="0.00" className="h-8 w-28 py-0 text-xs" />
              <span>{currency} each</span>
              <button type="button" onClick={() => setTiers(tiers.filter((_, at) => at !== index))} aria-label="Remove wholesale price"
                className="rounded p-1 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><X className="h-3.5 w-3.5" /></button>
            </div>
          ))}
          {tiers.length === 0 && <p className="text-muted">No wholesale prices yet.</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {tiers.length < MAX_PRICE_TIERS && (
              <Button type="button" size="sm" variant="secondary" onClick={() => {
                const last = Number(tiers[tiers.length - 1]?.min_quantity) || 0;
                setTiers([...tiers, { min_quantity: String(last ? last * 2 : 10), price: '' }]);
              }}><Plus className="h-3.5 w-3.5" /> Add row</Button>
            )}
            <Button type="button" size="sm" loading={busy} onClick={() => void save()}>{!busy && <Check className="h-3.5 w-3.5" />} Save</Button>
            <Button type="button" size="sm" variant="ghost" onClick={close}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}
