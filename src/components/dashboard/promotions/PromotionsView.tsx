'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BadgePercent, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { CatalogItem } from '../catalog/types';

// Promotions (db/sales_rules.sql): percent off chosen products or everything,
// between two dates, optionally from a minimum quantity. The AI quotes the
// promotion price on Telegram and order lines remember which promotion applied.

type Status = 'running' | 'scheduled' | 'ended' | 'paused';
type Promotion = {
  id: string; name: string; percent: number; item_ids: string[]; items: { id: string; title: string }[];
  min_quantity: number; starts_at: string; ends_at: string | null; is_active: boolean; status: Status;
};
type Draft = { name: string; percent: string; all: boolean; item_ids: string[]; min_quantity: string; starts_at: string; ends_at: string };

const TONES: Record<Status, 'green' | 'blue' | 'gray' | 'amber'> = { running: 'green', scheduled: 'blue', ended: 'gray', paused: 'amber' };

/** An ISO date as the value of a datetime-local input, in the browser's time zone. */
function toLocal(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const day = (at: string) => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const emptyDraft = (): Draft => ({ name: '', percent: '10', all: true, item_ids: [], min_quantity: '1', starts_at: toLocal(new Date().toISOString()), ends_at: '' });
const toDraft = (promo: Promotion): Draft => ({
  name: promo.name, percent: String(promo.percent), all: promo.item_ids.length === 0, item_ids: promo.item_ids,
  min_quantity: String(promo.min_quantity), starts_at: toLocal(promo.starts_at), ends_at: promo.ends_at ? toLocal(promo.ends_at) : '',
});

export function PromotionsView() {
  const toast = useToast();
  const [promotions, setPromotions] = useState<Promotion[] | null>(null);
  const [items, setItems] = useState<Pick<CatalogItem, 'id' | 'title' | 'category'>[]>([]);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setPromotions((await api<{ promotions: Promotion[] }>('/api/promotions')).promotions); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    void api<{ items: CatalogItem[] }>('/api/catalog')
      .then(data => setItems(data.items.sort((a, b) => a.title.localeCompare(b.title))))
      .catch(() => setItems([]));
  }, []);

  async function run(key: string, work: () => Promise<void>) {
    setBusy(key);
    try { await work(); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const { id, draft } = editing;
    if (!draft.all && !draft.item_ids.length) { toast.error('Choose at least one product, or pick All products.'); return; }
    const body = {
      name: draft.name, percent: Number(draft.percent), item_ids: draft.all ? [] : draft.item_ids, min_quantity: Number(draft.min_quantity || 1),
      starts_at: draft.starts_at ? new Date(draft.starts_at).toISOString() : null, ends_at: draft.ends_at ? new Date(draft.ends_at).toISOString() : null,
    };
    void run('save', async () => {
      if (id) await api(`/api/promotions/${id}`, { method: 'PATCH', body });
      else await api('/api/promotions', { method: 'POST', body });
      toast.success(id ? 'Promotion updated' : `"${draft.name.trim()}" created`);
      setEditing(null);
    });
  }

  if (!promotions) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Promotions</h2>
          <p className="mt-1 text-sm text-muted">Percent off some products or everything. Your AI quotes the promotion price to buyers on Telegram.</p>
        </div>
        <Button className="ml-auto" onClick={() => setEditing({ id: null, draft: emptyDraft() })}><Plus className="h-4 w-4" /> New promotion</Button>
      </div>

      <Card>
        <CardHeader icon={BadgePercent} tint="amber" title="Your promotions" subtitle="When several apply, the buyer gets the biggest one — they never add up." />
        <div className="mt-4">
          {promotions.length === 0 ? (
            <EmptyState icon={BadgePercent} title="No promotions yet" description="Create one, e.g. 10% off all perfumes this week, or 15% off when buying 2 or more."
              action={<Button size="sm" onClick={() => setEditing({ id: null, draft: emptyDraft() })}><Plus className="h-3.5 w-3.5" /> New promotion</Button>} />
          ) : (
            <Table>
              <thead><tr><Th>Name</Th><Th>Off</Th><Th>Products</Th><Th>From qty</Th><Th>Dates</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
              <tbody>
                {promotions.map(promo => (
                  <Tr key={promo.id}>
                    <Td className="font-medium text-white">{promo.name}</Td>
                    <Td className="whitespace-nowrap font-semibold text-amber-400">{promo.percent}%</Td>
                    <Td className="max-w-[260px]">
                      {promo.item_ids.length === 0 ? 'All products' : (
                        <span title={promo.items.map(item => item.title).join(', ')} className="line-clamp-2">
                          {promo.items.map(item => item.title).join(', ') || `${promo.item_ids.length} removed products`}
                        </span>
                      )}
                    </Td>
                    <Td>{promo.min_quantity > 1 ? `${promo.min_quantity}+` : 'Any'}</Td>
                    <Td className="whitespace-nowrap text-xs">
                      <div>{day(promo.starts_at)}</div>
                      <div className="text-muted">{promo.ends_at ? `to ${day(promo.ends_at)}` : 'No end date'}</div>
                    </Td>
                    <Td><StatusPill tone={TONES[promo.status]} status={promo.status} dot /></Td>
                    <Td className="text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => setEditing({ id: promo.id, draft: toDraft(promo) })}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button size="sm" variant="ghost" loading={busy === `active:${promo.id}`} disabled={Boolean(busy)}
                          onClick={() => void run(`active:${promo.id}`, async () => {
                            await api(`/api/promotions/${promo.id}`, { method: 'PATCH', body: { is_active: !promo.is_active } });
                            toast.success(promo.is_active ? `"${promo.name}" paused` : `"${promo.name}" resumed`);
                          })}>
                          {busy !== `active:${promo.id}` && (promo.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />)}
                          {promo.is_active ? 'Pause' : 'Resume'}
                        </Button>
                        <Button size="sm" variant="danger" disabled={Boolean(busy)} onClick={() => setDeleting(promo)} aria-label={`Delete ${promo.name}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </Card>

      {editing && (
        <Modal open onClose={() => setEditing(null)} size="lg" title={editing.id ? 'Edit promotion' : 'New promotion'}
          subtitle="Order lines keep the price they were confirmed at; changes apply to new orders."
          footer={<>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="promotion-form" loading={busy === 'save'}>{editing.id ? 'Save changes' : 'Create promotion'}</Button>
          </>}>
          <PromotionForm draft={editing.draft} items={items} onChange={draft => setEditing({ ...editing, draft })} onSubmit={save} />
        </Modal>
      )}

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} size="sm" title={`Delete "${deleting?.name ?? ''}"?`}
        subtitle="Orders already placed keep their promotion price."
        footer={<>
          <Button variant="ghost" onClick={() => setDeleting(null)}>Keep it</Button>
          <Button variant="danger" loading={busy === 'delete'} onClick={() => deleting && void run('delete', async () => {
            await api(`/api/promotions/${deleting.id}`, { method: 'DELETE' });
            toast.success(`"${deleting.name}" deleted`);
            setDeleting(null);
          })}>Delete</Button>
        </>}>
        <p className="text-sm text-gray-400">To stop it for now and use it again later, pause it instead.</p>
      </Modal>
    </div>
  );
}

function PromotionForm({ draft, items, onChange, onSubmit }: {
  draft: Draft; items: Pick<CatalogItem, 'id' | 'title' | 'category'>[]; onChange: (draft: Draft) => void; onSubmit: (event: FormEvent) => void;
}) {
  const [search, setSearch] = useState('');
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? items.filter(item => `${item.title} ${item.category}`.toLowerCase().includes(term)) : items;
  }, [items, search]);
  const toggle = (id: string) => set({ item_ids: draft.item_ids.includes(id) ? draft.item_ids.filter(value => value !== id) : [...draft.item_ids, id] });

  return (
    <form id="promotion-form" onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" className="sm:col-span-2">
        <Input value={draft.name} onChange={event => set({ name: event.target.value })} maxLength={80} required placeholder="e.g. Holiday sale" />
      </Field>
      <Field label="Percent off" hint="More than 0, up to 90%.">
        <Input type="number" min={0.5} max={90} step="0.5" value={draft.percent} onChange={event => set({ percent: event.target.value })} required />
      </Field>
      <Field label="From quantity" hint="e.g. 2 = only when buying 2 or more of a product">
        <Input type="number" min={1} max={100} step={1} value={draft.min_quantity} onChange={event => set({ min_quantity: event.target.value })} required />
      </Field>

      <div className="space-y-2 sm:col-span-2">
        <span className="text-xs font-medium text-gray-300">Products</span>
        <div className="flex gap-2">
          {[{ all: true, label: 'All products' }, { all: false, label: 'Choose products' }].map(option => (
            <button key={option.label} type="button" onClick={() => set({ all: option.all })}
              className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                draft.all === option.all ? 'border-crimson/50 bg-crimson/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-white')}>
              {option.label}
            </button>
          ))}
        </div>
        {!draft.all && (
          <div className="rounded-xl border border-ink-700 bg-ink-850 p-3">
            <div className="flex items-center gap-2">
              <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products…" aria-label="Search products" />
              <span className="shrink-0 text-xs text-muted">{draft.item_ids.length} chosen</span>
            </div>
            <ul className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
              {filtered.length === 0 && <li className="px-2 py-1.5 text-xs text-muted">{items.length ? 'No matching products' : 'Your catalog is empty.'}</li>}
              {filtered.map(item => (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-200 hover:bg-ink-750">
                    <input type="checkbox" checked={draft.item_ids.includes(item.id)} onChange={() => toggle(item.id)} className="accent-crimson" />
                    <span className="truncate">{item.title}</span>
                    {item.category && <span className="ml-auto shrink-0 text-xs text-muted">{item.category}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <Field label="Starts">
        <Input type="datetime-local" value={draft.starts_at} onChange={event => set({ starts_at: event.target.value })} required />
      </Field>
      <Field label="Ends (optional)" hint="Leave empty to run until you pause or delete it.">
        <Input type="datetime-local" value={draft.ends_at} min={draft.starts_at || undefined} onChange={event => set({ ends_at: event.target.value })} />
      </Field>
    </form>
  );
}
