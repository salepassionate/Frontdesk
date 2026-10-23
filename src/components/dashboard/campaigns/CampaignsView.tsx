'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Ban, BellOff, BellRing, Copy, Megaphone, Pencil, Plus, Send, ShoppingBag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { CatalogItem } from '../catalog/types';
import { CAMPAIGN_TEMPLATES } from './templates';

// Campaigns with consent (db/campaigns.sql): the owner writes a message and
// schedules it; the Telegram worker sends it only to buyers who said yes, at
// most once per marketing gap. "Will reach N" uses the same rule (campaign_audience).

type Status = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled';
type Audience = 'all' | 'taste' | 'bought';
type Campaign = {
  id: string; name: string; text_en: string; text_am: string; item_ids: string[]; items: { id: string; title: string }[];
  audience: Audience; status: Status; scheduled_at: string | null; sent_at: string | null; created_at: string;
  sent: number; failed: number; replied: number; ordered: number;
};
type Kpis = { subscribers: number; opted_out: number; sent_30d: number; orders_30d: number };
type Draft = { name: string; text_en: string; text_am: string; item_ids: string[]; audience: Audience; when: 'now' | 'later'; scheduled_at: string };
type Item = Pick<CatalogItem, 'id' | 'title' | 'category'>;

const AUDIENCES: { id: Audience; label: string; hint: string }[] = [
  { id: 'all', label: 'All subscribers', hint: 'Everyone who said yes to updates.' },
  { id: 'taste', label: 'Matching taste', hint: 'Buyers whose remembered likes match the featured products.' },
  { id: 'bought', label: 'Bought before', hint: 'Buyers who bought one of the featured products.' },
];
const audienceLabel = (id: Audience) => AUDIENCES.find(option => option.id === id)?.label ?? id;
const MAX_TEXT = 1500;
const MAX_ITEMS = 10;

/** An ISO date as the value of a datetime-local input, in the browser's time zone. */
function toLocal(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const day = (at: string) => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const people = (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`;

const emptyDraft = (): Draft => ({ name: '', text_en: '', text_am: '', item_ids: [], audience: 'all', when: 'now', scheduled_at: '' });
const toDraft = (campaign: Campaign): Draft => ({
  name: campaign.name, text_en: campaign.text_en, text_am: campaign.text_am, item_ids: campaign.item_ids, audience: campaign.audience,
  when: campaign.status === 'scheduled' && campaign.scheduled_at && new Date(campaign.scheduled_at).getTime() > Date.now() ? 'later' : 'now',
  scheduled_at: campaign.scheduled_at ? toLocal(campaign.scheduled_at) : '',
});

function CampaignStatus({ campaign }: { campaign: Campaign }) {
  if (campaign.status === 'scheduled' && campaign.scheduled_at) {
    const due = new Date(campaign.scheduled_at).getTime() <= Date.now();
    return <StatusPill tone="blue" dot className="normal-case">{due ? 'Sending shortly' : `Scheduled for ${day(campaign.scheduled_at)}`}</StatusPill>;
  }
  if (campaign.status === 'sending') return <StatusPill tone="amber" dot className="normal-case">Sending</StatusPill>;
  if (campaign.status === 'sent') return <StatusPill tone="green" dot className="normal-case">Sent {campaign.sent_at ? day(campaign.sent_at) : ''}</StatusPill>;
  if (campaign.status === 'cancelled') return <StatusPill tone="red" dot className="normal-case">Cancelled</StatusPill>;
  return <StatusPill tone="gray" dot className="normal-case">Draft</StatusPill>;
}

export function CampaignsView() {
  const toast = useToast();
  const [data, setData] = useState<{ campaigns: Campaign[]; kpis: Kpis } | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [reach, setReach] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setData(await api<{ campaigns: Campaign[]; kpis: Kpis }>('/api/campaigns')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    void api<{ items: CatalogItem[] }>('/api/catalog')
      .then(loaded => setItems(loaded.items.sort((a, b) => a.title.localeCompare(b.title))))
      .catch(() => setItems([]));
  }, []);

  // "Will reach N people", refreshed as the audience or featured products change.
  const audience = editing?.draft.audience;
  const itemKey = editing?.draft.item_ids.join(',');
  useEffect(() => {
    if (!audience) return;
    setReach(null);
    const timer = setTimeout(() => {
      api<{ count: number }>('/api/campaigns/preview', { method: 'POST', body: { audience, item_ids: itemKey ? itemKey.split(',') : [] } })
        .then(result => setReach(result.count))
        .catch(() => setReach(null));
    }, 300);
    return () => clearTimeout(timer);
  }, [audience, itemKey]);

  async function run(key: string, work: () => Promise<void>) {
    setBusy(key);
    try { await work(); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function save(status: 'draft' | 'scheduled') {
    if (!editing) return;
    const { id, draft } = editing;
    const later = status === 'scheduled' && draft.when === 'later';
    if (later && !draft.scheduled_at) { toast.error('Choose when to send it, or pick Send now.'); return; }
    const body = {
      name: draft.name, text_en: draft.text_en, text_am: draft.text_am, item_ids: draft.item_ids, audience: draft.audience,
      status, scheduled_at: later ? new Date(draft.scheduled_at).toISOString() : null,
    };
    void run(status === 'draft' ? 'draft' : 'schedule', async () => {
      if (id) await api(`/api/campaigns/${id}`, { method: 'PATCH', body });
      else await api('/api/campaigns', { method: 'POST', body });
      toast.success(status === 'draft' ? 'Draft saved' : later ? `"${draft.name.trim()}" scheduled` : `"${draft.name.trim()}" is on its way`,
        status === 'scheduled' && !later ? 'Your bot starts sending within a minute.' : undefined);
      setConfirming(false);
      setEditing(null);
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (editing?.draft.when === 'now') setConfirming(true);
    else save('scheduled');
  }

  const open = (id: string | null, draft: Draft) => { setReach(null); setEditing({ id, draft }); };

  if (!data) return <PageSkeleton />;
  const { campaigns, kpis } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Campaigns</h2>
          <p className="mt-1 text-sm text-muted">Announce new arrivals and holiday greetings on Telegram — only to buyers who said yes to updates.</p>
        </div>
        <Button className="ml-auto" onClick={() => open(null, emptyDraft())}><Plus className="h-4 w-4" /> New campaign</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={BellRing} tint="green" value={kpis.subscribers} label="Subscribers" hint="Said yes to updates" />
        <KpiCard icon={BellOff} tint="gray" value={kpis.opted_out} label="Opted out" hint="Said no or stop" />
        <KpiCard icon={Send} tint="blue" value={kpis.sent_30d} label="Sent last 30 days" hint="Campaigns, back-in-stock and refill messages" />
        <KpiCard icon={ShoppingBag} tint="amber" value={kpis.orders_30d} label="Orders after a message" hint="Confirmed within 7 days of a message, last 30 days" />
      </div>

      <Card>
        <CardHeader icon={Megaphone} tint="purple" title="Your campaigns" subtitle="Each buyer gets at most one marketing message per your gap (Settings › Telegram)." />
        <div className="mt-4">
          {campaigns.length === 0 ? (
            <EmptyState icon={Megaphone} title="No campaigns yet" description="Start from a template, e.g. a Meskel greeting or a new arrival, and feature a few products."
              action={<Button size="sm" onClick={() => open(null, emptyDraft())}><Plus className="h-3.5 w-3.5" /> New campaign</Button>} />
          ) : (
            <Table>
              <thead><tr><Th>Name</Th><Th>Audience</Th><Th>Status</Th><Th>Sent</Th><Th>Failed</Th><Th>Replied</Th><Th>Ordered</Th><Th className="text-right">Actions</Th></tr></thead>
              <tbody>
                {campaigns.map(campaign => {
                  const counted = campaign.status === 'sent' || campaign.status === 'sending';
                  const stat = (value: number) => counted ? value : <span className="text-muted">—</span>;
                  return (
                    <Tr key={campaign.id}>
                      <Td className="max-w-[240px]">
                        <div className="font-medium text-white">{campaign.name}</div>
                        {campaign.items.length > 0 && <div className="truncate text-xs text-muted" title={campaign.items.map(item => item.title).join(', ')}>{campaign.items.map(item => item.title).join(', ')}</div>}
                      </Td>
                      <Td className="whitespace-nowrap">{audienceLabel(campaign.audience)}</Td>
                      <Td><CampaignStatus campaign={campaign} /></Td>
                      <Td>{stat(campaign.sent)}</Td>
                      <Td>{stat(campaign.failed)}</Td>
                      <Td>{stat(campaign.replied)}</Td>
                      <Td className="font-semibold text-amber-400">{stat(campaign.ordered)}</Td>
                      <Td className="text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {(campaign.status === 'draft' || campaign.status === 'scheduled') && (
                            <Button size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => open(campaign.id, toDraft(campaign))}>
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                          )}
                          {campaign.status === 'scheduled' && (
                            <Button size="sm" variant="ghost" loading={busy === `cancel:${campaign.id}`} disabled={Boolean(busy)}
                              onClick={() => void run(`cancel:${campaign.id}`, async () => {
                                await api(`/api/campaigns/${campaign.id}/cancel`, { method: 'POST' });
                                toast.success(`"${campaign.name}" cancelled`);
                              })}>
                              {busy !== `cancel:${campaign.id}` && <Ban className="h-3.5 w-3.5" />} Cancel
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" disabled={Boolean(busy)} aria-label={`Duplicate ${campaign.name}`} title="Duplicate"
                            onClick={() => open(null, { ...toDraft(campaign), name: `Copy of ${campaign.name}`.slice(0, 80), when: 'now', scheduled_at: '' })}>
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          {(campaign.status === 'draft' || campaign.status === 'cancelled') && (
                            <Button size="sm" variant="danger" disabled={Boolean(busy)} onClick={() => setDeleting(campaign)} aria-label={`Delete ${campaign.name}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </div>
      </Card>

      {editing && (
        <Modal open onClose={() => setEditing(null)} size="xl" title={editing.id ? 'Edit campaign' : 'New campaign'}
          subtitle="Only buyers who said yes to updates get it; they can say stop anytime."
          footer={<>
            <span className="mr-auto text-sm text-gray-300">
              {reach === null ? 'Counting who it reaches…' : <>Will reach <span className="font-semibold text-white">{people(reach)}</span></>}
            </span>
            <Button variant="ghost" onClick={() => setEditing(null)}>Close</Button>
            <Button variant="secondary" loading={busy === 'draft'} disabled={Boolean(busy)} onClick={() => save('draft')}>Save draft</Button>
            <Button type="submit" form="campaign-form" loading={busy === 'schedule'} disabled={Boolean(busy)}>
              {busy !== 'schedule' && <Send className="h-4 w-4" />} {editing.draft.when === 'now' ? 'Send now' : 'Schedule'}
            </Button>
          </>}>
          <CampaignForm draft={editing.draft} items={items} onChange={draft => setEditing({ ...editing, draft })} onSubmit={submit} />
        </Modal>
      )}

      <Modal open={confirming} onClose={() => setConfirming(false)} size="sm"
        title={reach === null ? 'Send it now?' : `Send to ${people(reach)} now?`}
        subtitle="Your bot starts sending within a minute. This can't be undone."
        footer={<>
          <Button variant="ghost" onClick={() => setConfirming(false)}>Not yet</Button>
          <Button loading={busy === 'schedule'} onClick={() => save('scheduled')}><Send className="h-4 w-4" /> Send now</Button>
        </>}>
        <p className="text-sm text-gray-400">Buyers who got a marketing message recently are skipped, so nobody hears from you too often.</p>
      </Modal>

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} size="sm" title={`Delete "${deleting?.name ?? ''}"?`}
        footer={<>
          <Button variant="ghost" onClick={() => setDeleting(null)}>Keep it</Button>
          <Button variant="danger" loading={busy === 'delete'} onClick={() => deleting && void run('delete', async () => {
            await api(`/api/campaigns/${deleting.id}`, { method: 'DELETE' });
            toast.success(`"${deleting.name}" deleted`);
            setDeleting(null);
          })}>Delete</Button>
        </>}>
        <p className="text-sm text-gray-400">It was never sent, so no buyer is affected.</p>
      </Modal>
    </div>
  );
}

function CampaignForm({ draft, items, onChange, onSubmit }: {
  draft: Draft; items: Item[]; onChange: (draft: Draft) => void; onSubmit: (event: FormEvent) => void;
}) {
  const [search, setSearch] = useState('');
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? items.filter(item => `${item.title} ${item.category}`.toLowerCase().includes(term)) : items;
  }, [items, search]);
  const toggle = (id: string) => {
    if (draft.item_ids.includes(id)) set({ item_ids: draft.item_ids.filter(value => value !== id) });
    else if (draft.item_ids.length < MAX_ITEMS) set({ item_ids: [...draft.item_ids, id] });
  };
  const needsItems = draft.audience !== 'all' && draft.item_ids.length === 0;

  return (
    <form id="campaign-form" onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" hint="Only your team sees it." className="sm:col-span-2">
        <Input value={draft.name} onChange={event => set({ name: event.target.value })} maxLength={80} required placeholder="e.g. Meskel collection" />
      </Field>

      <div className="space-y-2 sm:col-span-2">
        <span className="text-xs font-medium text-gray-300">Start from a template</span>
        <div className="flex flex-wrap gap-1.5">
          {CAMPAIGN_TEMPLATES.map(template => (
            <button key={template.id} type="button"
              onClick={() => set({ text_en: template.text_en, text_am: template.text_am, name: draft.name.trim() ? draft.name : template.name })}
              className="rounded-full border border-ink-700 bg-ink-800 px-3 py-1 text-xs font-medium text-gray-300 transition hover:border-crimson/50 hover:text-white">
              {template.label}
            </button>
          ))}
        </div>
      </div>

      <Field label="Message in English" hint={`${draft.text_en.length}/${MAX_TEXT}`}>
        <Textarea rows={6} value={draft.text_en} maxLength={MAX_TEXT} onChange={event => set({ text_en: event.target.value })} placeholder="Hi {name}! …" />
      </Field>
      <Field label="Message in Amharic" hint={`${draft.text_am.length}/${MAX_TEXT}`}>
        <Textarea rows={6} value={draft.text_am} maxLength={MAX_TEXT} onChange={event => set({ text_am: event.target.value })} placeholder="ሰላም {name}! …" />
      </Field>
      <p className="-mt-2 text-xs text-muted sm:col-span-2">Each buyer gets their own language; if one is empty they get the other. {'{name}'} = the buyer&apos;s first name.</p>

      <div className="space-y-2 sm:col-span-2">
        <span className="text-xs font-medium text-gray-300">Featured products <span className="font-normal text-muted">(optional, up to {MAX_ITEMS}; the first one&apos;s photo is attached)</span></span>
        {draft.item_ids.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {draft.item_ids.map((id, index) => (
              <span key={id} className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs',
                index === 0 ? 'border-crimson/50 bg-crimson/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-300')}>
                {index === 0 && <span className="text-[10px] text-crimson-bright">📷</span>}
                {byId.get(id)?.title ?? 'Removed product'}
                <button type="button" onClick={() => toggle(id)} aria-label="Remove" className="text-gray-500 hover:text-white"><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        )}
        <div className="rounded-xl border border-ink-700 bg-ink-850 p-3">
          <div className="flex items-center gap-2">
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products…" aria-label="Search products" />
            <span className="shrink-0 text-xs text-muted">{draft.item_ids.length}/{MAX_ITEMS} chosen</span>
          </div>
          <ul className="mt-2 max-h-48 space-y-0.5 overflow-y-auto">
            {filtered.length === 0 && <li className="px-2 py-1.5 text-xs text-muted">{items.length ? 'No matching products' : 'Your catalog is empty.'}</li>}
            {filtered.map(item => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-200 hover:bg-ink-750">
                  <input type="checkbox" checked={draft.item_ids.includes(item.id)} onChange={() => toggle(item.id)} className="accent-crimson"
                    disabled={!draft.item_ids.includes(item.id) && draft.item_ids.length >= MAX_ITEMS} />
                  <span className="truncate">{item.title}</span>
                  {item.category && <span className="ml-auto shrink-0 text-xs text-muted">{item.category}</span>}
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-2 sm:col-span-2">
        <span className="text-xs font-medium text-gray-300">Who gets it</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {AUDIENCES.map(option => (
            <button key={option.id} type="button" onClick={() => set({ audience: option.id })}
              className={cn('rounded-xl border px-3 py-2 text-left transition',
                draft.audience === option.id ? 'border-crimson/50 bg-crimson/15' : 'border-ink-700 bg-ink-800 hover:border-ink-600')}>
              <div className="text-sm font-medium text-white">{option.label}</div>
              <div className="text-xs text-muted">{option.hint}</div>
            </button>
          ))}
        </div>
        {needsItems && <p className="text-xs text-amber-400">Feature at least one product for this audience.</p>}
      </div>

      <div className="space-y-2 sm:col-span-2">
        <span className="text-xs font-medium text-gray-300">When</span>
        <div className="flex flex-wrap items-center gap-2">
          {[{ when: 'now' as const, label: 'Send now' }, { when: 'later' as const, label: 'Pick a date and time' }].map(option => (
            <button key={option.when} type="button" onClick={() => set({ when: option.when })}
              className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                draft.when === option.when ? 'border-crimson/50 bg-crimson/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-white')}>
              {option.label}
            </button>
          ))}
          {draft.when === 'later' && (
            <Input type="datetime-local" className="w-auto" value={draft.scheduled_at} min={toLocal(new Date().toISOString())}
              max={toLocal(new Date(Date.now() + 90 * 86_400_000).toISOString())} onChange={event => set({ scheduled_at: event.target.value })}
              aria-label="Send at" required />
          )}
        </div>
      </div>
    </form>
  );
}
