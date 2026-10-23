'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlarmClock, Handshake, MessageSquare, Phone, Plus, Search, Send, Target, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ConsentBadge } from '@/components/dashboard/ConsentBadge';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { formatInZone } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { FOLLOW_UP_DAYS, MANUAL_SOURCES, sourceLabel, stageKeyOf, stageLabel, stageTone, type Stage } from '@/lib/journey';
import { cn } from '@/lib/utils';
import type { CustomerMemory as Memory, PipelineCustomer } from '@/lib/pipeline';
import { CustomerMemory } from './CustomerMemory';

// Pipeline (customer journey, phase 1): every buyer as a card on the stage
// they reached, where they came from, who needs a follow-up, and each buyer's
// full timeline. The database moves buyers forward by itself as they ask,
// book, visit and pay (db/journey.sql); the team adds notes, walk-ins and
// follow-up dates and can set any stage.

type TimelineEvent = { id: string; kind: string; title: string; detail: string; at: string };
type CardData = { customer: PipelineCustomer; events: TimelineEvent[]; memory: Memory | null; timezone: string };
type PipelineData = { customers: PipelineCustomer[]; stages: Stage[] };

function ago(value: string) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export function PipelineView() {
  const toast = useToast();
  const [data, setData] = useState<PipelineData | null>(null);
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [followUpOnly, setFollowUpOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api<PipelineData>('/api/pipeline')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  const customers = data?.customers;
  const sources = useMemo(() => [...new Set((customers ?? []).map(customer => customer.source))].sort(), [customers]);
  if (!data || !customers) return <PageSkeleton />;
  const { stages } = data;

  const q = search.trim().toLowerCase();
  const visible = customers.filter(customer => (!q || `${customer.name} ${customer.phone} ${customer.email} ${customer.interest}`.toLowerCase().includes(q))
    && (!source || customer.source === source) && (!followUpOnly || customer.needs_follow_up));
  const kindOf = (customer: PipelineCustomer) => stages.find(stage => stage.key === stageKeyOf(stages, customer.stage))?.kind ?? 'open';
  const inProgress = customers.filter(customer => kindOf(customer) === 'open').length;
  const won = customers.filter(customer => kindOf(customer) === 'won').length;
  const hasWon = stages.some(stage => stage.kind === 'won');
  const followUps = customers.filter(customer => customer.needs_follow_up).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon={Users} tint="red" value={customers.length} label="Buyers" />
        <KpiCard icon={AlarmClock} tint="orange" value={followUps} label="Need a follow-up" />
        <KpiCard icon={Target} tint="indigo" value={inProgress} label="In progress" />
        <KpiCard icon={Handshake} tint="green" value={hasWon && customers.length ? `${Math.round((won / customers.length) * 100)}%` : '—'} label={`Won (${won})`} />
      </div>

      <Card className="flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, phone, interest…" className="pl-9" aria-label="Search buyers" />
        </div>
        <Select value={source} onChange={event => setSource(event.target.value)} aria-label="Filter by source" className="w-auto">
          <option value="">All sources</option>
          {sources.map(id => <option key={id} value={id}>{sourceLabel(id)}</option>)}
        </Select>
        <button onClick={() => setFollowUpOnly(!followUpOnly)}
          className={cn('rounded-field border px-3 py-2 text-sm', followUpOnly ? 'border-amber-500/50 bg-amber-500/10 text-amber-200' : 'border-ink-600 text-gray-300 hover:border-ink-500')}>
          <AlarmClock className="mr-1.5 inline h-4 w-4" />Needs follow-up ({followUps})
        </button>
        <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add customer</Button>
      </Card>

      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-px-3 pb-2 sm:snap-none">
        {stages.map(stage => {
          const cards = visible.filter(customer => stageKeyOf(stages, customer.stage) === stage.key);
          return (
            <div key={stage.key} className="w-[78vw] max-w-72 shrink-0 snap-start sm:w-64">
              <div className="mb-2 flex items-baseline justify-between px-1" title={stage.label_am || undefined}>
                <span className={cn('text-xs font-semibold uppercase tracking-wide', stageTone(stages, stage.key))}>{stage.label}</span>
                <span className="text-xs text-muted">{cards.length}</span>
              </div>
              <div className="space-y-2">
                {cards.map(customer => (
                  <button key={customer.id} onClick={() => setOpenId(customer.id)}
                    className="w-full rounded-xl border border-ink-700 bg-ink-850 p-3 text-left transition hover:border-crimson/50">
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-white">{customer.name || customer.phone || customer.email}</span>
                      {customer.needs_follow_up && <span title="Needs a follow-up"><AlarmClock className="h-4 w-4 shrink-0 text-amber-400" /></span>}
                    </div>
                    {customer.interest && <div className="mt-0.5 truncate text-xs text-gray-400">{customer.interest}</div>}
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                      <span className="flex items-center gap-1">
                        <span className="rounded-full bg-ink-700 px-2 py-0.5">{sourceLabel(customer.source)}</span>
                        {customer.telegram_linked && <span title="On Telegram"><Send className="h-3 w-3 text-sky-400" /></span>}
                        <ConsentBadge consent={customer.consent} />
                      </span>
                      <span>{ago(customer.last_activity_at)}</span>
                    </div>
                  </button>
                ))}
                {cards.length === 0 && <div className="rounded-xl border border-dashed border-ink-700 p-3 text-center text-xs text-muted">No buyers</div>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        Buyers move forward by themselves as they ask questions, leave their number, book, visit and pay. You can rename the steps in Settings › Customer stages.
        &quot;Needs follow-up&quot; = still before the ordering steps with no activity for {FOLLOW_UP_DAYS} days, or their follow-up date has come.
        Tip: add <code className="text-gray-300">?src=tiktok</code> (or telegram, facebook…) to the links you post, so buyers show where they came from.
      </p>

      {openId && <CustomerModal id={openId} stages={stages} onClose={() => setOpenId(null)} onChanged={load} />}
      {adding && <AddCustomerModal onClose={() => setAdding(false)} onAdded={async id => { setAdding(false); await load(); setOpenId(id); }} />}
    </div>
  );
}

function CustomerModal({ id, stages, onClose, onChanged }: { id: string; stages: Stage[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const { business } = useDashboard();
  const [data, setData] = useState<CardData | null>(null);
  const [draft, setDraft] = useState<PipelineCustomer | null>(null);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<CardData>(`/api/pipeline/${id}`)
      .then(result => { setData(result); setDraft(result.customer); })
      .catch(issue => toast.error(errorMessage(issue)));
  }, [id, toast]);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      const result = await api<CardData>(`/api/pipeline/${id}`, {
        method: 'PATCH',
        body: { name: draft.name, phone: draft.phone, email: draft.email, interest: draft.interest, notes: draft.notes,
          source: draft.source, stage: draft.stage, next_follow_up: draft.next_follow_up ?? '' },
      });
      setData(result); setDraft(result.customer);
      toast.success('Saved');
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function addNote(event: FormEvent) {
    event.preventDefault();
    if (!note.trim()) return;
    try {
      const result = await api<CardData>(`/api/pipeline/${id}/notes`, { method: 'POST', body: { note } });
      setData(result); setNote('');
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  async function sendTelegram(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      const result = await api<CardData>(`/api/pipeline/${id}/telegram`, { method: 'POST', body: { text: message } });
      setData(result); setMessage('');
      toast.success('Sent on Telegram');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSending(false); }
  }

  async function forgetMemory() {
    try {
      const result = await api<CardData>(`/api/pipeline/${id}/memory`, { method: 'DELETE' });
      setData(result);
      toast.success('The AI forgot this buyer');
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  const when = (value: string) => formatInZone(value, data?.timezone ?? 'UTC', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const set = <K extends keyof PipelineCustomer>(key: K, value: PipelineCustomer[K]) => draft && setDraft({ ...draft, [key]: value });

  return (
    <Modal open onClose={onClose} size="xl" title={data?.customer.name || 'Buyer'}
      subtitle={data ? `${stageLabel(stages, data.customer.stage)} · from ${sourceLabel(data.customer.source)}` : 'Loading…'}>
      {!data || !draft ? <PageSkeleton /> : (
        <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
          <form onSubmit={save} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Stage">
                <Select value={stageKeyOf(stages, draft.stage)} onChange={event => set('stage', event.target.value)}>
                  {stages.map(stage => <option key={stage.key} value={stage.key}>{stage.label}</option>)}
                </Select>
              </Field>
              <Field label="Next follow-up">
                <Input type="date" value={draft.next_follow_up ?? ''} onChange={event => set('next_follow_up', event.target.value || null)} />
              </Field>
            </div>
            <Field label="Name"><Input value={draft.name} onChange={event => set('name', event.target.value)} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Phone"><Input value={draft.phone} onChange={event => set('phone', event.target.value)} type="tel" /></Field>
              <Field label="Email"><Input value={draft.email} onChange={event => set('email', event.target.value)} type="email" /></Field>
            </div>
            <Field label="Interested in"><Input value={draft.interest} onChange={event => set('interest', event.target.value)} /></Field>
            <Field label="Came from">
              <Select value={draft.source} onChange={event => set('source', event.target.value)}>
                {[...new Set([draft.source, ...MANUAL_SOURCES])].map(id => <option key={id} value={id}>{sourceLabel(id)}</option>)}
              </Select>
            </Field>
            <Field label="Notes"><Textarea rows={3} value={draft.notes} onChange={event => set('notes', event.target.value)} /></Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy}>Save</Button>
              {draft.phone && <a href={`tel:${draft.phone}`} className="inline-flex items-center gap-1.5 rounded-field border border-ink-600 px-3 py-2 text-sm text-gray-200"><Phone className="h-4 w-4" /> Call</a>}
            </div>
          </form>

          <div>
            {data.customer.telegram_linked && (
              <form onSubmit={sendTelegram} className="mb-4 rounded-xl border border-sky-500/30 bg-sky-500/5 p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-sky-300"><Send className="h-3.5 w-3.5" /> Message on Telegram <ConsentBadge consent={data.customer.consent} className="ml-auto" /></div>
                <div className="flex gap-2">
                  <Input value={message} onChange={event => setMessage(event.target.value)} placeholder="Write to the buyer…" aria-label="Telegram message" />
                  <Button type="submit" loading={sending} disabled={!message.trim()}>Send</Button>
                </div>
              </form>
            )}
            <CustomerMemory memory={data.memory} telegramLinked={data.customer.telegram_linked} currency={business?.currency ?? 'USD'} onForget={forgetMemory} />
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white"><Target className="h-4 w-4 text-crimson-bright" /> Journey</div>
            <form onSubmit={addNote} className="mb-3 flex gap-2">
              <Input value={note} onChange={event => setNote(event.target.value)} placeholder="Add a note — e.g. called, will visit Saturday" aria-label="New note" />
              <Button type="submit" variant="secondary" disabled={!note.trim()}><MessageSquare className="h-4 w-4" /></Button>
            </form>
            <ol className="relative max-h-[420px] space-y-3 overflow-y-auto border-l border-ink-700 pl-4">
              {data.events.map(event => (
                <li key={event.id} className="relative">
                  <span className={cn('absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full',
                    event.kind === 'note' ? 'bg-blue-400' : event.kind === 'stage' ? 'bg-gray-400'
                      : event.kind.startsWith('telegram') || event.kind === 'follow_up' ? 'bg-sky-400' : 'bg-crimson-bright')} />
                  <div className="text-sm text-white">{event.title}</div>
                  {event.detail && <div className="whitespace-pre-line text-xs text-gray-400">{event.detail}</div>}
                  <div className="text-[11px] text-muted">{when(event.at)}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Modal>
  );
}

function AddCustomerModal({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => Promise<void> }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '', email: '', interest: '', source: 'walk_in', notes: '' });
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { const { id } = await api<{ id: string }>('/api/pipeline', { method: 'POST', body: form }); await onAdded(id); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Add customer" subtitle="Someone who called, walked in or was referred"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" form="add-customer" loading={busy}>Add</Button></>}>
      <form id="add-customer" onSubmit={submit} className="space-y-3">
        <Field label="Name *"><Input value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required autoFocus /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone"><Input value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} type="tel" placeholder="09…" /></Field>
          <Field label="Email"><Input value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} type="email" /></Field>
        </div>
        <Field label="Interested in"><Input value={form.interest} onChange={event => setForm({ ...form, interest: event.target.value })} placeholder="e.g. 3-bedroom in Ayat" /></Field>
        <Field label="Came from">
          <Select value={form.source} onChange={event => setForm({ ...form, source: event.target.value })}>
            {MANUAL_SOURCES.map(id => <option key={id} value={id}>{sourceLabel(id)}</option>)}
          </Select>
        </Field>
        <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} /></Field>
      </form>
    </Modal>
  );
}
