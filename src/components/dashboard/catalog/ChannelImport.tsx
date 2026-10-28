'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ImageOff, Loader2, Plus, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { StatusPill } from '@/components/ui/StatusPill';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { useAttributeSets, profileTitle, type AttributeDefinition } from './attributes';

// Send the field editor contents back too, so the owner can fix what the AI
// mis-filled at review time instead of after import.

type Size = { label: string; price: number };
type DraftProduct = {
  title: string; fields?: Record<string, string>; description: string; sizes: Size[]; photos: string[]; post_ids: number[];
  ai_notes: boolean; ai_fields?: string[];
};
type Job = {
  id: string; channel: string; status: 'reading' | 'analyzing' | 'ready' | 'applied' | 'failed';
  message: string; posts_read: number; created_items: number; draft: { products: DraftProduct[] } | null;
};
type Edit = { title: string; sizes: { label: string; price: string; stock: string }[]; fields: Record<string, string> };

const POLL_MS = 2000;

/** One product-field input (choice / multi / text / number) inside the review. */
function ProductField({ attribute, value, onChange }: { attribute: AttributeDefinition; value: string; onChange: (value: string) => void }) {
  if (attribute.kind === 'choice') {
    // A stored value that is not (or no longer) an option is still shown, never dropped.
    const options = value && !attribute.options.includes(value) ? [...attribute.options, value] : attribute.options;
    return (
      <Select value={value} onChange={event => onChange(event.target.value)} aria-label={attribute.label}>
        <option value="">—</option>
        {options.map(option => <option key={option} value={option}>{option}</option>)}
      </Select>
    );
  }
  if (attribute.kind === 'multi') {
    const selected = value.split(',').map(part => part.trim()).filter(Boolean);
    const toggle = (option: string) => onChange((selected.includes(option) ? selected.filter(item => item !== option) : [...selected, option]).join(', '));
    return (
      <div className="flex flex-wrap gap-1.5">
        {[...new Set([...attribute.options, ...selected])].map(option => (
          <button key={option} type="button" onClick={() => toggle(option)} aria-pressed={selected.includes(option)}
            className={cn('rounded-full border px-3 py-1 text-xs transition',
              selected.includes(option) ? 'border-crimson bg-crimson/15 text-white' : 'border-ink-700 text-gray-400 hover:text-white')}>
            {option}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Input type={attribute.kind === 'number' ? 'number' : 'text'} value={value} maxLength={200} aria-label={attribute.label}
      placeholder={attribute.help || undefined} onChange={event => onChange(event.target.value)} />
  );
}

export function ChannelImport({ onApplied }: { onApplied?: (created: number) => void }) {
  const toast = useToast();
  const { business } = useDashboard();
  const { shown: attributes } = useAttributeSets();
  const currency = business?.currency ?? 'ETB';
  const [channel, setChannel] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState<boolean[]>([]);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [openFields, setOpenFields] = useState<Set<number>>(new Set());
  const [fieldDirty, setFieldDirty] = useState<Set<number>>(new Set());
  const [useAiNotes, setUseAiNotes] = useState(true);
  const [stock, setStock] = useState('5');
  const [created, setCreated] = useState<number | null>(null);
  const prepared = useRef('');

  // Poll while the server reads the channel and the AI drafts products.
  const jobId = job?.id;
  const working = job?.status === 'reading' || job?.status === 'analyzing';
  useEffect(() => {
    if (!jobId || !working) return;
    let stopped = false;
    const timer = setTimeout(async () => {
      try {
        const next = await api<Job>(`/api/catalog/channel-import/${jobId}`);
        if (!stopped) setJob(next);
      } catch (issue) {
        if (!stopped) { toast.error(errorMessage(issue)); setJob(current => current && { ...current, status: 'failed', message: errorMessage(issue) }); }
      }
    }, POLL_MS);
    return () => { stopped = true; clearTimeout(timer); };
  }, [jobId, working, job, toast]);

  // A new review: everything checked, titles and sizes editable.
  useEffect(() => {
    if (job?.status !== 'ready' || !job.draft || prepared.current === job.id) return;
    prepared.current = job.id;
    const products = job.draft.products;
    setSelected(products.map(() => true));
    setEdits(products.map(product => ({
      title: product.title ?? '',
      sizes: (product.sizes ?? []).map(size => ({ label: size.label ?? '', price: String(size.price ?? ''), stock: '' })),
      fields: { ...(product.fields ?? {}) },
    })));
    setFieldDirty(new Set());
  }, [job]);

  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy('start');
    try {
      const { id } = await api<{ id: string }>('/api/catalog/channel-import', { method: 'POST', body: { channel: channel.trim() } });
      setCreated(null);
      setJob({ id, channel: channel.trim(), status: 'reading', message: 'Reading your channel…', posts_read: 0, created_items: 0, draft: null });
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function apply() {
    if (!job?.draft) return;
    const indexes = selected.flatMap((checked, index) => (checked ? [index] : []));
    const stockPerSize = Math.round(Number(stock));
    if (!Number.isFinite(stockPerSize) || stockPerSize < 0 || stockPerSize > 999) { toast.error('Stock per size must be between 0 and 999.'); return; }
    const changes: Record<string, { title: string; sizes: { label: string; price: number; stock: string | number }[]; fields?: Record<string, string> }> = {};
    for (const index of indexes) {
      const edit = edits[index];
      const title = edit.title.trim();
      if (!title) { toast.error(`Product ${index + 1} needs a name.`); return; }
      const sizes = edit.sizes.filter(size => size.label.trim())
        .map(size => ({ label: size.label.trim(), price: Number(size.price), stock: size.stock.trim() === '' ? '' : Number(size.stock) }));
      if (sizes.some(size => !Number.isFinite(size.price) || size.price < 0)) {
        toast.error(`Check the prices of "${title}".`); return;
      }
      if (sizes.some(size => size.stock !== '' && (!Number.isInteger(size.stock) || Number(size.stock) < 0))) {
        toast.error(`Check the stock of "${title}".`); return;
      }
      // Only send fields the owner actually edited; untouched drafts keep the AI-suggested-details rule.
      changes[String(index)] = { title, sizes, ...(fieldDirty.has(index) ? { fields: edit.fields } : {}) };
    }
    setBusy('apply');
    try {
      const result = await api<{ created: number }>(`/api/catalog/channel-import/${job.id}/apply`, {
        method: 'POST', body: { selected: indexes, use_ai_notes: useAiNotes, default_stock: stockPerSize, edits: changes },
      });
      setCreated(result.created);
      setJob({ ...job, status: 'applied', created_items: result.created });
      toast.success(`Created ${result.created} product${result.created === 1 ? '' : 's'}`);
      onApplied?.(result.created);
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function reset() {
    setJob(null);
    setCreated(null);
    prepared.current = '';
  }

  const setEdit = (index: number, patch: Partial<Edit>) => setEdits(list => list.map((edit, position) => (position === index ? { ...edit, ...patch } : edit)));
  const setSize = (index: number, sizeIndex: number, patch: Partial<Edit['sizes'][number]>) =>
    setEdit(index, { sizes: edits[index].sizes.map((size, position) => (position === sizeIndex ? { ...size, ...patch } : size)) });
  const setField = (index: number, key: string, value: string) => {
    setEdits(list => list.map((edit, position) => (position === index ? { ...edit, fields: { ...edit.fields, [key]: value } } : edit)));
    setFieldDirty(current => new Set(current).add(index));
  };

  if (!job) {
    return (
      <form onSubmit={start} className="space-y-3">
        <p className="text-sm text-gray-400">
          We read the public posts of your Telegram channel and turn them into products with names, sizes, prices and photos. You check everything before anything is added.
        </p>
        <Field label="Your channel" hint="For example @addisscent or t.me/addisscent. The channel must be public.">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={channel} onChange={event => setChannel(event.target.value)} placeholder="@yourchannel" required maxLength={200} autoComplete="off" className="flex-1" />
            <Button type="submit" loading={busy === 'start'}>{busy !== 'start' && <Send className="h-4 w-4" />} Start</Button>
          </div>
        </Field>
      </form>
    );
  }

  if (working) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-4">
        <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-crimson-bright" />
        <div className="text-sm">
          <div className="font-semibold text-white">{job.status === 'reading' ? `Reading ${job.channel}…` : 'Finding your products…'}</div>
          <div className="text-xs text-muted">{job.message || 'This can take a minute.'}{job.posts_read ? ` · ${job.posts_read} posts read` : ''}</div>
        </div>
      </div>
    );
  }

  if (job.status === 'failed') {
    return (
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl border border-crimson/30 bg-crimson/10 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-crimson-bright" />
          <div>
            <div className="font-semibold text-crimson-bright">The import didn&apos;t work</div>
            <div className="text-xs text-gray-300">{job.message || 'Please try again.'}</div>
          </div>
        </div>
        <Button variant="secondary" onClick={reset}><RotateCcw className="h-4 w-4" /> Try again</Button>
      </div>
    );
  }

  if (job.status === 'applied') {
    const count = created ?? job.created_items;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-xl bg-green-500/10 px-4 py-3 text-sm text-green-400">
          <CheckCircle2 className="h-4 w-4" /> Created {count} product{count === 1 ? '' : 's'}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/catalog" className="inline-flex h-10 items-center rounded-field bg-primary-gradient px-4 text-sm font-semibold text-white">Open Catalog</Link>
          <Button variant="ghost" onClick={reset}>Import another channel</Button>
        </div>
      </div>
    );
  }

  const products = job.draft?.products ?? [];
  if (!products.length) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-gray-400">{job.message || `No products were found in ${job.channel}. Posts need a product name and a price.`}</p>
        <Button variant="secondary" onClick={reset}><RotateCcw className="h-4 w-4" /> Try again</Button>
      </div>
    );
  }

  const chosen = selected.filter(Boolean).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-gray-300">Found <b className="text-white">{products.length}</b> product{products.length === 1 ? '' : 's'} in {job.channel}{job.posts_read ? ` (${job.posts_read} posts)` : ''}</span>
        <button type="button" className="text-xs text-crimson-bright hover:underline"
          onClick={() => setSelected(products.map(() => chosen < products.length))}>{chosen < products.length ? 'Select all' : 'Select none'}</button>
      </div>
      <ul className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
        {products.map((product, index) => {
          const edit = edits[index] ?? { title: product.title ?? '', sizes: (product.sizes ?? []).map(size => ({ label: size.label ?? '', price: String(size.price ?? ''), stock: '' })), fields: { ...(product.fields ?? {}) } };
          // The first few filled product fields, whatever the business's fields are.
          const facts = Object.values(edit.fields).filter(value => value.trim()).slice(0, 4);
          const opened = openFields.has(index);
          return (
            <li key={index} className={cn('rounded-xl border p-3 transition', selected[index] ? 'border-ink-600 bg-ink-850' : 'border-ink-700 bg-ink-850/40 opacity-60')}>
              <div className="flex gap-3">
                <input type="checkbox" checked={Boolean(selected[index])} aria-label={`Import ${edit.title || `product ${index + 1}`}`}
                  onChange={event => setSelected(list => list.map((value, position) => (position === index ? event.target.checked : value)))}
                  className="mt-1 h-4 w-4 shrink-0 accent-crimson" />
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink-700 bg-ink-800">
                  {product.photos?.[0]
                    // eslint-disable-next-line @next/next/no-img-element -- remote Telegram photo, shown as is before import
                    ? <img src={product.photos[0]} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    : <ImageOff className="h-5 w-5 text-gray-600" />}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input value={edit.title} onChange={event => setEdit(index, { title: event.target.value })} maxLength={120} aria-label="Product name" className="h-9 min-w-[180px] flex-1 text-sm" />
                    {product.ai_notes && <StatusPill tone="orange" className="normal-case"><Sparkles className="mr-1 inline h-3 w-3" />AI-suggested details — please check</StatusPill>}
                  </div>
                  {facts.length > 0 && <div className="text-xs text-gray-400">{facts.join(' · ')}</div>}
                  <div className="space-y-1.5">
                    {edit.sizes.map((size, sizeIndex) => (
                      <div key={sizeIndex} className="flex flex-wrap items-center gap-2">
                        <Input value={size.label} onChange={event => setSize(index, sizeIndex, { label: event.target.value })} maxLength={60} placeholder="e.g. 100 ml" aria-label="Size" className="h-8 w-28 text-xs" />
                        <Input type="number" min={0} step="0.01" value={size.price} onChange={event => setSize(index, sizeIndex, { price: event.target.value })}
                          placeholder="Price" aria-label={`${size.label || 'Size'} price (${currency})`} className="h-8 w-24 text-xs" />
                        <span className="text-[11px] text-gray-500">{currency}</span>
                        <Input type="number" min={0} max={999999} step={1} value={size.stock} onChange={event => setSize(index, sizeIndex, { stock: event.target.value })}
                          placeholder="Stock" aria-label={`${size.label || 'Size'} stock`} className="h-8 w-20 text-xs" title="Leave blank to use the stock per size below" />
                        <button type="button" aria-label="Remove size" onClick={() => setEdit(index, { sizes: edit.sizes.filter((_, position) => position !== sizeIndex) })}
                          className="rounded p-1.5 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                    <button type="button" onClick={() => setEdit(index, { sizes: [...edit.sizes, { label: '', price: '', stock: '' }] })}
                      className="inline-flex items-center gap-1 text-xs text-crimson-bright hover:underline"><Plus className="h-3 w-3" /> Add size</button>
                  </div>
                  {attributes.length > 0 && (
                    <div className="rounded-xl border border-ink-700 bg-ink-800/60 p-2">
                      <button type="button" onClick={() => setOpenFields(current => {
                        const next = new Set(current); if (next.has(index)) next.delete(index); else next.add(index);
                        return next;
                      })}
                        className="inline-flex items-center gap-1 text-xs font-medium text-gray-300 hover:text-white">
                        <Plus className={cn('h-3.5 w-3.5 transition-transform', opened && 'rotate-45')} />
                        {opened ? 'Hide' : 'Edit'} {profileTitle(business?.industry_id ?? '')}
                      </button>
                      {opened && (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {attributes.map(attribute => (
                            <Field key={attribute.id} label={attribute.label} className={attribute.kind === 'notes' ? 'sm:col-span-2' : undefined}>
                              <ProductField attribute={attribute} value={edit.fields[attribute.key] ?? ''} onChange={value => setField(index, attribute.key, value)} />
                            </Field>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="grid gap-4 rounded-xl border border-ink-700 bg-ink-850 p-4 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <Toggle checked={useAiNotes} onChange={setUseAiNotes} label="Use AI-suggested details" />
          <div className="text-sm">
            <div className="font-medium text-white">Use AI-suggested details</div>
            <div className="text-xs text-muted">When a post leaves details out, the AI suggests them from what it knows. Correct them per product with &quot;Edit {profileTitle(business?.industry_id ?? '')}&quot; above, or later in Catalog.</div>
          </div>
        </div>
        <Field label="Stock per size" hint="Leave a size's Stock blank to use this; set 0 to mark it out of stock">
          <Input type="number" min={0} max={999} step={1} value={stock} onChange={event => setStock(event.target.value)} className="w-28" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void apply()} loading={busy === 'apply'} disabled={!chosen}>Add {chosen} product{chosen === 1 ? '' : 's'} to Catalog</Button>
        <Button variant="ghost" onClick={reset} disabled={Boolean(busy)}>Start over</Button>
      </div>
    </div>
  );
}
