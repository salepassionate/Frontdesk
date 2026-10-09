'use client';

import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ImagePlus, Loader2, Plus, RefreshCw, Star, Trash2, X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

// Small form pieces for the Website Builder's left panel.

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</div>;
}

export function Text({ label, value, onChange, placeholder, multiline = false }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; multiline?: boolean;
}) {
  return (
    <label className="block">
      <Label>{label}</Label>
      {multiline
        ? <textarea className="field min-h-[72px] resize-y text-[13px]" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} />
        : <input className="field text-[13px]" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} />}
    </label>
  );
}

export function Section({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="border-b border-ink-700">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-white hover:bg-ink-750/50">
        {title}<ChevronDown className={cn('h-4 w-4 text-gray-500 transition', open && 'rotate-180')} />
      </button>
      {open && <div className="space-y-3 px-4 pb-4">{children}</div>}
    </div>
  );
}

/** Image upload to /api/uploads with replace / remove. */
export function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/uploads', { method: 'POST', body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'Upload failed.');
      onChange(data.url);
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  }

  return (
    <div>
      <Label>{label}</Label>
      {value ? (
        <div className="relative h-24 overflow-hidden rounded-xl border border-ink-700">
          {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
          <img src={value} alt="" className="h-full w-full object-cover" />
          <div className="absolute right-1.5 top-1.5 flex gap-1">
            <button type="button" onClick={() => input.current?.click()} aria-label="Replace image" className="rounded-full bg-black/70 p-1 text-white"><RefreshCw className="h-3 w-3" /></button>
            <button type="button" onClick={() => onChange('')} aria-label="Remove image" className="rounded-full bg-black/70 p-1 text-white"><X className="h-3 w-3" /></button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void upload(event.dataTransfer.files[0]); }}
          className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ink-600 text-xs text-gray-400 hover:border-crimson/60">
          {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Uploading...</> : <><ImagePlus className="h-5 w-5" /> Click or drag to upload<span className="text-[10px] text-gray-500">PNG, JPG, WebP · max 5 MB</span></>}
        </button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={event => void upload(event.target.files?.[0])} />
    </div>
  );
}

/** Repeatable cards ("Service n", "Member n", …) with add / remove. */
export function ListEditor<T>({ items, onChange, title, addLabel, blank, render }: {
  items: T[]; onChange: (items: T[]) => void; title: string; addLabel: string; blank: T;
  render: (item: T, update: (patch: Partial<T>) => void) => ReactNode;
}) {
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-ink-700 bg-ink-850 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-300">{title} {index + 1}</span>
            <button type="button" onClick={() => onChange(items.filter((_, at) => at !== index))} aria-label={`Remove ${title} ${index + 1}`} className="text-crimson/80 hover:text-crimson-bright"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
          {render(item, patch => onChange(items.map((entry, at) => (at === index ? { ...entry, ...patch } : entry))))}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, blank])} className="inline-flex items-center gap-1 text-xs font-semibold text-crimson-bright hover:underline"><Plus className="h-3.5 w-3.5" /> {addLabel}</button>
    </div>
  );
}

export function Stars({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div><Label>Rating</Label>
      <div className="flex gap-1">{[1, 2, 3, 4, 5].map(star => (
        <button key={star} type="button" onClick={() => onChange(star)} aria-label={`${star} stars`}><Star className={cn('h-5 w-5', star <= value ? 'fill-amber-400 text-amber-400' : 'text-gray-600')} /></button>
      ))}</div>
    </div>
  );
}
