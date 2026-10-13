'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ImagePlus, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { ITEM_STATUSES, PRICE_TYPE_LABELS, capitalize, presetFor, type ItemDraft, type ItemType } from './types';

/** Uploads one file to /api/uploads; returns its URL. */
async function upload(file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await fetch('/api/uploads', { method: 'POST', body: form });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'Upload failed.');
  return data.url as string;
}

export function PhotoPicker({ images, onChange }: { images: string[]; onChange: (images: string[]) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const added: string[] = [];
    for (const file of Array.from(files)) {
      try { added.push(await upload(file)); toast.success('1 photo uploaded'); }
      catch (issue) { toast.error(errorMessage(issue)); }
    }
    onChange([...images, ...added].slice(0, 12));
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
      {images.map((url, index) => (
        <div key={url} className="group relative aspect-square overflow-hidden rounded-xl border border-ink-700 bg-ink-850">
          {/* eslint-disable-next-line @next/next/no-img-element -- local uploads, any size */}
          <img src={url} alt="" className="h-full w-full object-cover" />
          {index === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-crimson px-1.5 py-0.5 text-[10px] font-semibold text-white">Cover</span>}
          <button type="button" onClick={() => onChange(images.filter(item => item !== url))} aria-label="Remove photo"
            className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100">
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
      {images.length < 12 && (
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ink-600 text-xs text-gray-400 transition hover:border-crimson/60 hover:text-white">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          Add Photo
        </button>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={event => void add(event.target.files)} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="space-y-2"><div className="label-caps">{title}</div>{children}</div>;
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-ink-700 bg-ink-850 px-4 py-3">
      <div><div className="text-sm text-white">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

/**
 * Create Catalog Item / Edit fields (APP_SPEC C4–C5). Industry presets supply
 * item types, category chips, feature chips and Additional Details keys.
 */
export function ItemForm({ value, onChange, showDeposit = true }: {
  value: ItemDraft; onChange: (draft: ItemDraft) => void; showDeposit?: boolean;
}) {
  const { business } = useDashboard();
  const preset = presetFor(business?.industry_id ?? 'other');
  const [agents, setAgents] = useState<{ id: string; name: string }[]>([]);
  const [customFeature, setCustomFeature] = useState('');
  const set = <K extends keyof ItemDraft>(key: K, next: ItemDraft[K]) => onChange({ ...value, [key]: next });

  useEffect(() => {
    void api<{ agents: { id: string; name: string }[] }>('/api/agents').then(data => setAgents(data.agents)).catch(() => setAgents([]));
  }, []);

  function changeType(type: ItemType) {
    // Re-seed empty Additional Details rows with the new type's keys.
    const filled = value.details.filter(row => row.value.trim());
    const keys = (preset.detailKeys[type] ?? []).filter(key => !filled.some(row => row.key === key));
    onChange({ ...value, item_type: type, details: [...filled, ...keys.map(key => ({ key, value: '' }))] });
  }

  function toggleFeature(feature: string) {
    set('features', value.features.includes(feature) ? value.features.filter(item => item !== feature) : [...value.features, feature]);
  }

  return (
    <div className="space-y-6">
      <Section title="Photos"><PhotoPicker images={value.images} onChange={images => set('images', images)} /></Section>

      <Section title="Item Type">
        <div className="flex flex-wrap gap-2">
          {preset.itemTypes.map(option => (
            <button key={option.value} type="button" onClick={() => changeType(option.value as ItemType)}
              className={cn('rounded-xl border px-4 py-2 text-sm transition',
                value.item_type === option.value ? 'border-crimson bg-crimson/15 text-white' : 'border-ink-700 bg-ink-850 text-gray-300 hover:border-ink-600')}>
              {option.label}
            </button>
          ))}
        </div>
      </Section>

      <Field label="Title *">
        <Input value={value.title} onChange={event => set('title', event.target.value)} required maxLength={160}
          placeholder={value.item_type === 'listing' ? 'e.g. 2022 Honda Accord Sport — 28k Miles' : 'e.g. Full Synthetic Oil Change'} />
      </Field>
      <Field label="Description">
        <Textarea value={value.description} onChange={event => set('description', event.target.value)} rows={4}
          placeholder="Describe the item or service, highlight key features and condition..." />
      </Field>

      <Field label="Category">
        <Input value={value.category} onChange={event => set('category', event.target.value)} placeholder={`e.g. ${preset.categories.slice(0, 2).join(', ')}`} />
      </Field>
      <div className="-mt-3 flex flex-wrap gap-1.5">
        {preset.categories.map(category => (
          <button key={category} type="button" onClick={() => set('category', category)}
            className={cn('rounded-full px-3 py-1 text-xs transition',
              value.category === category ? 'bg-crimson text-white' : 'bg-ink-750 text-gray-400 hover:text-white')}>
            {category}
          </button>
        ))}
      </div>

      {value.item_type === 'listing' && (
        <Section title="Location">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr_80px_100px]">
            <Input value={value.address} onChange={event => set('address', event.target.value)} placeholder="123 Main St" aria-label="Address" />
            <Input value={value.city} onChange={event => set('city', event.target.value)} placeholder="New York" aria-label="City" />
            <Input value={value.state} onChange={event => set('state', event.target.value)} placeholder="NY" aria-label="State" />
            <Input value={value.zip} onChange={event => set('zip', event.target.value)} placeholder="10001" aria-label="ZIP" />
          </div>
        </Section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Price (${business?.currency ?? 'USD'})`}>
          <Input type="number" min="0" step="0.01" value={value.price || ''} onChange={event => set('price', Number(event.target.value))} placeholder="e.g. 24990" />
        </Field>
        <Field label="Price Type">
          <Select value={value.price_type} onChange={event => set('price_type', event.target.value)}>
            {Object.entries(PRICE_TYPE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </Select>
        </Field>
        {value.price_type === 'range' && (
          <Field label="Maximum price">
            <Input type="number" min="0" step="0.01" value={value.price_max ?? ''} onChange={event => set('price_max', event.target.value ? Number(event.target.value) : null)} />
          </Field>
        )}
        <Field label="Status">
          <Select value={value.status} onChange={event => set('status', event.target.value as ItemDraft['status'])}>
            {ITEM_STATUSES.map(status => <option key={status} value={status}>{capitalize(status)}</option>)}
          </Select>
        </Field>
      </div>

      <Section title="Features & Highlights">
        <div className="flex flex-wrap gap-1.5">
          {[...new Set([...preset.features, ...value.features])].map(feature => (
            <button key={feature} type="button" onClick={() => toggleFeature(feature)}
              className={cn('rounded-full border px-3 py-1 text-xs transition',
                value.features.includes(feature) ? 'border-crimson bg-crimson/15 text-white' : 'border-ink-700 text-gray-400 hover:text-white')}>
              {feature}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Input value={customFeature} onChange={event => setCustomFeature(event.target.value)} placeholder="Add a custom feature..."
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (customFeature.trim()) { toggleFeature(customFeature.trim()); setCustomFeature(''); } } }} />
          <Button type="button" variant="secondary" onClick={() => { if (customFeature.trim()) { toggleFeature(customFeature.trim()); setCustomFeature(''); } }}>Add</Button>
        </div>
      </Section>

      <Section title="Additional Details">
        {value.details.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-700 px-4 py-6 text-center">
            <div className="text-sm text-gray-300">No additional details yet</div>
            <div className="text-xs text-muted">Click &quot;Add Field&quot; to add key-value pairs relevant to your business</div>
          </div>
        ) : (
          <div className="space-y-2">
            {value.details.map((row, index) => (
              <div key={index} className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
                <Input value={row.key} aria-label="Detail name" placeholder="Field"
                  onChange={event => set('details', value.details.map((item, at) => (at === index ? { ...item, key: event.target.value } : item)))} />
                <Input value={row.value} aria-label={`${row.key || 'Detail'} value`} placeholder="Value"
                  onChange={event => set('details', value.details.map((item, at) => (at === index ? { ...item, value: event.target.value } : item)))} />
                <button type="button" onClick={() => set('details', value.details.filter((_, at) => at !== index))} aria-label={`Remove ${row.key}`}
                  className="rounded-lg px-2 text-crimson-bright hover:bg-crimson/10"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
        <Button type="button" size="sm" variant="ghost" onClick={() => set('details', [...value.details, { key: '', value: '' }])}>
          <Plus className="h-4 w-4" /> Add Field
        </Button>
      </Section>

      <Field label="Item-Specific AI Agent">
        <Select value={value.agent_id ?? ''} onChange={event => set('agent_id', event.target.value || null)}>
          <option value="">No dedicated agent (use default)</option>
          {agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
        </Select>
      </Field>

      <div className="space-y-2">
        <ToggleRow label="Featured" checked={value.is_featured} onChange={next => set('is_featured', next)} />
        <ToggleRow label="Active (visible to AI)" hint="Your AI agent mentions this item during calls" checked={value.visible_to_ai} onChange={next => set('visible_to_ai', next)} />
        <ToggleRow label="Show on Storefront" checked={value.storefront_enabled} onChange={next => set('storefront_enabled', next)} />
      </div>

      {showDeposit && (
        <Field label={`Deposit Amount (${business?.currency ?? 'USD'})`} hint="Customers pay this online to reserve the item. Needs your Chapa key in Settings.">
          <Input type="number" min="0" step="0.01" value={value.deposit_amount ?? ''} placeholder="e.g. 100 — leave blank to disable deposits"
            onChange={event => set('deposit_amount', event.target.value ? Number(event.target.value) : null)} />
        </Field>
      )}
    </div>
  );
}
