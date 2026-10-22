'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Boxes, Check, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import type { Variant } from './types';

// Item detail › Sizes & stock (db/sales.sql). The AI on Telegram sells an item
// with sizes only through them and checks stock before an order is confirmed.

type Draft = { label: string; sku: string; price: string; stock: string; is_active: boolean };

const EMPTY: Draft = { label: '', sku: '', price: '', stock: '0', is_active: true };
const toDraft = (variant: Variant): Draft => ({
  label: variant.label, sku: variant.sku, price: String(variant.price), stock: String(variant.stock), is_active: variant.is_active,
});
const toBody = (draft: Draft) => ({ ...draft, price: draft.price === '' ? null : Number(draft.price), stock: Number(draft.stock || 0) });

export function VariantsCard({ itemId, currency }: { itemId: string; currency: string }) {
  const toast = useToast();
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [adding, setAdding] = useState<Draft>(EMPTY);
  const [deleting, setDeleting] = useState<Variant | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const { variants: list } = await api<{ variants: Variant[] }>(`/api/catalog/${itemId}/variants`);
      setVariants(list);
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
                className={cn('grid grid-cols-[1.6fr_1fr_0.8fr_1fr_auto_auto] items-center gap-2 rounded-lg', !variant.is_active && 'opacity-60')}>
                <Input value={draft.label} onChange={event => set(variant.id, { label: event.target.value })} maxLength={60} required aria-label="Size" />
                <Input type="number" min={0} step="0.01" value={draft.price} onChange={event => set(variant.id, { price: event.target.value })} required aria-label={`${variant.label} price`} />
                <Input type="number" min={0} step={1} value={draft.stock} onChange={event => set(variant.id, { stock: event.target.value })} required aria-label={`${variant.label} stock`}
                  className={cn(variant.stock === 0 && !dirty && 'border-orange-500/50 text-orange-300')} />
                <Input value={draft.sku} onChange={event => set(variant.id, { sku: event.target.value })} maxLength={60} placeholder="—" aria-label={`${variant.label} SKU`} className="font-mono text-xs" />
                <Toggle checked={variant.is_active} disabled={busy === variant.id}
                  onChange={value => void save(variant, { is_active: value }, value ? 'Size active' : 'Size hidden from the AI')} label={`${variant.label} active`} />
                <div className="flex w-[88px] items-center justify-end gap-1">
                  {dirty && <Button type="submit" size="sm" loading={busy === variant.id} aria-label={`Save ${variant.label}`}>{busy !== variant.id && <Check className="h-3.5 w-3.5" />}</Button>}
                  <button type="button" onClick={() => setDeleting(variant)} aria-label={`Delete ${variant.label}`}
                    className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
                </div>
              </form>
            );
          })}
          <form onSubmit={add} className="grid grid-cols-[1.6fr_1fr_0.8fr_1fr_auto_auto] items-center gap-2 border-t border-ink-700 pt-3">
            <Input value={adding.label} onChange={event => setAdding({ ...adding, label: event.target.value })} maxLength={60} required placeholder="e.g. 100 ml EDP" aria-label="New size" />
            <Input type="number" min={0} step="0.01" value={adding.price} onChange={event => setAdding({ ...adding, price: event.target.value })} required placeholder="0.00" aria-label="New size price" />
            <Input type="number" min={0} step={1} value={adding.stock} onChange={event => setAdding({ ...adding, stock: event.target.value })} required aria-label="New size stock" />
            <Input value={adding.sku} onChange={event => setAdding({ ...adding, sku: event.target.value })} maxLength={60} placeholder="SKU (optional)" aria-label="New size SKU" className="font-mono text-xs" />
            <Toggle checked={adding.is_active} onChange={value => setAdding({ ...adding, is_active: value })} label="New size active" />
            <div className="flex w-[88px] justify-end">
              <Button type="submit" size="sm" variant="secondary" loading={busy === 'new'}>{busy !== 'new' && <Plus className="h-3.5 w-3.5" />} Add</Button>
            </div>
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
