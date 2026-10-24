'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Toggle } from '@/components/ui/Toggle';
import { AiAssist, type AssistResult } from '@/components/ui/AiAssist';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { HIGHLIGHTS, ITEM_STATUSES, PRICE_TYPE_LABELS, capitalize, presetFor, type ItemDraft, type ItemType } from './types';
import {
  attributeValue, isAttributeRow, profileTitle, setAttributeValue, splitMulti, useAttributeSets, type AttributeDefinition,
} from './attributes';

/** Uploads one file to /api/uploads; returns its URL. */
async function upload(file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await fetch('/api/uploads', { method: 'POST', body: form });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'Upload failed.');
  return data.url as string;
}

/**
 * Photos with captions. The AI receptionist narrates the captions when it
 * shows the photos to a caller, so each caption should say what the photo
 * shows. "Suggest caption" asks Gemini for a factual draft the owner edits.
 */
export function PhotoPicker({ images, captions, title, onChange }: {
  images: string[]; captions: Record<string, string>; title?: string;
  onChange: (images: string[], captions: Record<string, string>) => void;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [suggesting, setSuggesting] = useState<string | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const added: string[] = [];
    for (const file of Array.from(files)) {
      try { added.push(await upload(file)); toast.success('1 photo uploaded'); }
      catch (issue) { toast.error(errorMessage(issue)); }
    }
    onChange([...images, ...added].slice(0, 12), captions);
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  function remove(url: string) {
    onChange(images.filter(item => item !== url), Object.fromEntries(Object.entries(captions).filter(([key]) => key !== url)));
  }

  function move(url: string, step: number) {
    const from = images.indexOf(url);
    const to = from + step;
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next, captions);
  }

  async function suggest(url: string) {
    setSuggesting(url);
    try {
      const { caption } = await api<{ caption: string }>('/api/catalog/caption', { method: 'POST', body: { image: url, title } });
      onChange(images, { ...captions, [url]: caption });
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSuggesting(null); }
  }

  return (
    <div className="space-y-3">
      {images.length > 0 && <p className="text-xs text-muted">Your AI shows these photos to callers in this order and says each caption out loud, like an agent giving a tour.</p>}
      {images.map((url, index) => (
        <div key={url} className="flex gap-3 rounded-xl border border-ink-700 bg-ink-850 p-2.5">
          <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element -- local uploads, any size */}
            <img src={url} alt="" className="h-full w-full object-cover" />
            {index === 0 && <span className="absolute left-1 top-1 rounded bg-crimson px-1.5 py-0.5 text-[10px] font-semibold text-white">Cover</span>}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Textarea rows={2} value={captions[url] ?? ''} maxLength={300} aria-label={`Caption for photo ${index + 1}`}
              placeholder="What does this photo show? e.g. Bright living room with a balcony facing the park"
              onChange={event => onChange(images, { ...captions, [url]: event.target.value })} />
            <div className="flex flex-wrap items-center gap-1">
              <Button type="button" size="sm" variant="ghost" loading={suggesting === url} disabled={suggesting !== null} onClick={() => void suggest(url)}>
                <Sparkles className="h-3.5 w-3.5" /> Suggest caption
              </Button>
              <span className="flex-1" />
              <button type="button" onClick={() => move(url, -1)} disabled={index === 0} aria-label="Move photo up" className="rounded p-1.5 text-gray-400 hover:text-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => move(url, 1)} disabled={index === images.length - 1} aria-label="Move photo down" className="rounded p-1.5 text-gray-400 hover:text-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => remove(url)} aria-label="Remove photo" className="rounded p-1.5 text-crimson/80 hover:text-crimson-bright"><X className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        </div>
      ))}
      {images.length < 12 && (
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-ink-600 py-4 text-xs text-gray-400 transition hover:border-crimson/60 hover:text-white">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          Add Photos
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

/** One product profile field; `value` is the stored details value ('multi' is ", "-joined). */
function AttributeInput({ attribute, value, onChange }: { attribute: AttributeDefinition; value: string; onChange: (value: string) => void }) {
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
    const selected = splitMulti(value);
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

/**
 * Create Catalog Item / Edit fields (APP_SPEC C4–C5). Industry presets supply
 * item types, category chips, feature chips and Additional Details keys.
 */
export function ItemForm({ value, onChange, showDeposit = true }: {
  value: ItemDraft; onChange: (draft: ItemDraft) => void; showDeposit?: boolean;
}) {
  const { business } = useDashboard();
  const preset = presetFor(business?.industry_id ?? 'other');
  const { all: allAttributes, shown: attributes } = useAttributeSets();
  const [agents, setAgents] = useState<{ id: string; name: string }[]>([]);
  const [customFeature, setCustomFeature] = useState('');
  // Product fields the AI filled from the photo, until the owner changes them (keys of the field definitions).
  const [aiSuggested, setAiSuggested] = useState<string[]>([]);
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

  // Profile fields (switched-off ones too, so their stored values stay put) have their own inputs; every other row stays in Additional Details.
  const otherDetails = value.details.map((row, index) => ({ row, index })).filter(({ row }) => !isAttributeRow(allAttributes, row));

  const photos = () => value.images.filter(url => url.startsWith('/uploads/')).slice(0, 3).map(url => ({ url }));
  const knownDetails = () => value.details.filter(row => row.key.trim() && row.value.trim()).map(row => ({ label: row.key, value: row.value }));

  function acceptDescription(result: AssistResult) {
    const features = [...new Set([...value.features, ...(result.features ?? [])])];
    onChange({ ...value, description: result.description ?? value.description, features });
  }

  // Only empty fields are filled; a value the owner already entered is never replaced.
  function acceptFields(result: AssistResult) {
    let details = value.details;
    const filled: string[] = [];
    for (const suggestion of result.fields ?? []) {
      const attribute = allAttributes.find(item => item.key === suggestion.key && item.enabled);
      if (!attribute || attributeValue(details, attribute).trim()) continue;
      details = setAttributeValue(details, attribute, suggestion.value);
      filled.push(attribute.key);
    }
    onChange({ ...value, details });
    setAiSuggested(current => [...new Set([...current, ...filled])]);
  }

  function toggleFeature(feature: string) {
    set('features', value.features.includes(feature) ? value.features.filter(item => item !== feature) : [...value.features, feature]);
  }

  return (
    <div className="space-y-6">
      <Section title="Photos"><PhotoPicker images={value.images} captions={value.photo_captions} title={value.title}
        onChange={(images, captions) => onChange({ ...value, images, photo_captions: captions })} /></Section>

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
      <AiAssist task="product_description" label="Write description" className="-mt-3"
        getInputs={() => (!value.title.trim() && !photos().length ? 'Add a title or a photo first, so the AI has something to describe.' : {
          title: value.title, category: value.category, details: knownDetails(), images: photos(),
        })}
        onAccept={acceptDescription}>
        {value.description.trim() && <p className="text-xs text-amber-300">Using this replaces the description you have now.</p>}
      </AiAssist>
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
        <Field label="Highlight" hint="Your AI mentions it when the product fits what the buyer wants — never pushes it.">
          <Select value={value.highlight ?? ''} onChange={event => set('highlight', event.target.value as ItemDraft['highlight'])}>
            <option value="">None</option>
            {Object.entries(HIGHLIGHTS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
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

      {attributes.length > 0 && (
        <Section title={profileTitle(business?.industry_id ?? '')}>
          <p className="text-xs text-muted">
            Your AI uses these to recommend the right product and to describe it honestly.
            {business?.role !== 'sales' && <> <Link href="/dashboard/settings?tab=fields" className="font-medium text-crimson-bright hover:underline">Add, rename or turn off fields →</Link></>}
          </p>
          <AiAssist task="product_fields" label="Fill details from photo" acceptLabel="Fill empty fields"
            getInputs={() => (!photos().length ? 'Add a photo first. The AI fills the details from the photo.' : {
              title: value.title, category: value.category, details: knownDetails(), images: photos(),
            })}
            onAccept={acceptFields}>
            <p className="text-xs text-muted">Only empty fields are filled. Brand, size, price and similar facts are never guessed.</p>
          </AiAssist>
          <div className="grid gap-4 sm:grid-cols-2">
            {attributes.map(attribute => {
              const input = <AttributeInput attribute={attribute} value={attributeValue(value.details, attribute)}
                onChange={next => { set('details', setAttributeValue(value.details, attribute, next)); setAiSuggested(current => current.filter(key => key !== attribute.key)); }} />;
              const flag = aiSuggested.includes(attribute.key) ? <span className="ml-2 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-400">AI suggested, please check</span> : null;
              // Chips are buttons, so they sit in a plain block: a <label> would forward clicks on its text to the first chip.
              return attribute.kind === 'multi' ? (
                <div key={attribute.id} className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-gray-300">{attribute.label}{flag}</span>
                  {input}
                  {attribute.help && <span className="text-xs text-muted">{attribute.help}</span>}
                </div>
              ) : (
                <Field key={attribute.id} label={<>{attribute.label}{flag}</>} className={attribute.kind === 'notes' ? 'sm:col-span-2' : undefined}
                  hint={attribute.kind === 'choice' ? attribute.help || undefined : undefined}>
                  {input}
                </Field>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Additional Details">
        {otherDetails.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-700 px-4 py-6 text-center">
            <div className="text-sm text-gray-300">No additional details yet</div>
            <div className="text-xs text-muted">Click &quot;Add Field&quot; to add key-value pairs relevant to your business</div>
          </div>
        ) : (
          <div className="space-y-2">
            {otherDetails.map(({ row, index }) => (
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
