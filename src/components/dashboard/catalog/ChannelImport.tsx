'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ImageOff, Loader2, Plus, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { StatusPill } from '@/components/ui/StatusPill';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

// "Import from your Telegram channel" (db/shop_setup.sql channel_imports): the
// server reads the channel's public posts, the AI drafts products, the owner
// reviews them here and the chosen ones become catalog items with sizes.
// Used in Catalog › From Telegram channel and in the setup wizard.

type Size = { label: string; price: number };
type DraftProduct = {
  title: string; brand: string; type: string; inspired_by: string; family: string[];
  top_notes: string; heart_notes: string; base_notes: string; concentration: string; gender: string;
  occasions: string[]; description: string; sizes: Size[]; photos: string[]; post_ids: number[]; ai_notes: boolean;
};
type Job = {
  id: string; channel: string; status: 'reading' | 'analyzing' | 'ready' | 'applied' | 'failed';
  message: string; posts_read: number; created_items: number; draft: { products: DraftProduct[] } | null;
};
type Edit = { title: string; sizes: { label: string; price: string }[] };

const POLL_MS = 2000;

export function ChannelImport({ onApplied }: { onApplied?: (created: number) => void }) {
  const toast = useToast();
  const { business } = useDashboard();
  const currency = business?.currency ?? 'ETB';
  const [channel, setChannel] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState<boolean[]>([]);
  const [edits, setEdits] = useState<Edit[]>([]);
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
      sizes: (product.sizes ?? []).map(size => ({ label: size.label ?? '', price: String(size.price ?? '') })),
    })));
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
    const changes: Record<string, { title: string; sizes: Size[] }> = {};
    for (const index of indexes) {
      const edit = edits[index];
      const title = edit.title.trim();
      if (!title) { toast.error(`Product ${index + 1} needs a name.`); return; }
      const sizes = edit.sizes.filter(size => size.label.trim()).map(size => ({ label: size.label.trim(), price: Number(size.price) }));
      if (sizes.some(size => size.price === null || !Number.isFinite(size.price) || size.price < 0)) {
        toast.error(`Check the prices of "${title}".`); return;
      }
      changes[String(index)] = { title, sizes };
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
          const edit = edits[index] ?? { title: product.title, sizes: [] };
          const notes = [['Top', product.top_notes], ['Heart', product.heart_notes], ['Base', product.base_notes]].filter(([, value]) => value);
          const facts = [product.brand, product.type, product.concentration, product.gender, product.inspired_by && `Inspired by ${product.inspired_by}`].filter(Boolean);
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
                    {product.ai_notes && <StatusPill tone="orange" className="normal-case"><Sparkles className="mr-1 inline h-3 w-3" />AI-suggested notes — please check</StatusPill>}
                  </div>
                  {(facts.length > 0 || product.family?.length > 0) && (
                    <div className="text-xs text-gray-400">{[...facts, product.family?.length ? product.family.join(', ') : ''].filter(Boolean).join(' · ')}</div>
                  )}
                  {notes.length > 0 && <div className="text-xs text-muted">{notes.map(([label, value]) => `${label}: ${value}`).join(' · ')}</div>}
                  <div className="space-y-1.5">
                    {edit.sizes.map((size, sizeIndex) => (
                      <div key={sizeIndex} className="flex items-center gap-2">
                        <Input value={size.label} onChange={event => setSize(index, sizeIndex, { label: event.target.value })} maxLength={60} placeholder="e.g. 100 ml" aria-label="Size" className="h-8 w-32 text-xs" />
                        <Input type="number" min={0} step="0.01" value={size.price} onChange={event => setSize(index, sizeIndex, { price: event.target.value })}
                          placeholder="Price" aria-label={`${size.label || 'Size'} price (${currency})`} className="h-8 w-28 text-xs" />
                        <span className="text-[11px] text-gray-500">{currency}</span>
                        <button type="button" aria-label="Remove size" onClick={() => setEdit(index, { sizes: edit.sizes.filter((_, position) => position !== sizeIndex) })}
                          className="rounded p-1.5 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                    <button type="button" onClick={() => setEdit(index, { sizes: [...edit.sizes, { label: '', price: '' }] })}
                      className="inline-flex items-center gap-1 text-xs text-crimson-bright hover:underline"><Plus className="h-3 w-3" /> Add size</button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="grid gap-4 rounded-xl border border-ink-700 bg-ink-850 p-4 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <Toggle checked={useAiNotes} onChange={setUseAiNotes} label="Use AI-suggested notes" />
          <div className="text-sm">
            <div className="font-medium text-white">Use AI-suggested notes</div>
            <div className="text-xs text-muted">When a post has no notes, the AI suggests them from what it knows. Check them later in Catalog.</div>
          </div>
        </div>
        <Field label="Stock per size" hint="You can correct stock per product later">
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
