'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Palette, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { ACCENT_PRESETS, DEFAULT_BRAND, brandStyle, type Brand, type BrandTheme } from '@/lib/brand';
import { BrandMark } from '../Sidebar';
import { useDashboard } from '../DashboardContext';

// Settings > Branding (db/branding.sql): the shop's own name, logo, accent colour and theme for the dashboard.
// Logos reuse /api/uploads (JPG/PNG/WebP/GIF); the file is capped at 1 MB here to keep the sidebar light.

const MAX_LOGO_BYTES = 1024 * 1024;
const THEMES: { id: BrandTheme; label: string; hint: string }[] = [
  { id: 'dark', label: 'Dark', hint: 'The default look' },
  { id: 'light', label: 'Light', hint: 'White surfaces' },
  { id: 'system', label: 'System', hint: 'Follows the device' },
];

async function uploadLogo(file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await fetch('/api/uploads', { method: 'POST', body: form });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'Upload failed.');
  return data.url as string;
}

export function BrandingTab() {
  const router = useRouter();
  const toast = useToast();
  const { business } = useDashboard();
  const file = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<Brand | null>(null);
  const [draft, setDraft] = useState<Brand>(DEFAULT_BRAND);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ brand: Brand }>('/api/settings/brand')
      .then(data => { setSaved(data.brand); setDraft(data.brand); })
      .catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!saved) return <PageSkeleton />;

  async function pickLogo(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > MAX_LOGO_BYTES) { toast.error('Logo must be 1 MB or smaller.'); return; }
    setBusy(true);
    try {
      const url = await uploadLogo(selected);
      setDraft(current => ({ ...current, logo_url: url }));
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); if (file.current) file.current.value = ''; }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ brand: Brand }>('/api/settings/brand', { method: 'PUT', body: draft });
      setSaved(data.brand); setDraft(data.brand);
      toast.success('Branding saved');
      router.refresh(); // the layout re-applies the accent, theme, logo and name
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function reset() {
    setBusy(true);
    try {
      const data = await api<{ brand: Brand }>('/api/settings/brand', { method: 'PUT', body: { reset: true } });
      setSaved(data.brand); setDraft(data.brand);
      toast.success('Branding reset to the default look');
      router.refresh();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const previewName = draft.display_name || (draft.logo_url ? business?.name : undefined);

  return (
    <form onSubmit={save} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="pb-5">
        <CardHeader icon={Palette} title="Branding" subtitle="Your name, logo and colours in your dashboard" />
        <div className="space-y-5 px-5 pt-5">
          <Field label="Display name" hint="Shown at the top of the sidebar. Leave empty to keep the CallFlow mark.">
            <Input value={draft.display_name} maxLength={40} placeholder={business?.name ?? 'My Business'}
              onChange={event => setDraft({ ...draft, display_name: event.target.value })} />
          </Field>

          <div>
            <div className="mb-1.5 text-xs font-medium text-gray-300">Logo</div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-ink-700 bg-ink-850">
                {draft.logo_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={draft.logo_url} alt="Logo" className="h-full w-full object-contain" />
                  : <ImagePlus className="h-5 w-5 text-muted" />}
              </span>
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden"
                onChange={event => void pickLogo(event.target.files?.[0])} />
              <Button type="button" variant="secondary" loading={busy} onClick={() => file.current?.click()}>
                {draft.logo_url ? 'Replace logo' : 'Upload logo'}
              </Button>
              {draft.logo_url && (
                <Button type="button" variant="ghost" onClick={() => setDraft({ ...draft, logo_url: '' })}>
                  <Trash2 className="h-4 w-4" /> Remove
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted">Square works best. PNG, JPG, WebP or GIF, up to 1 MB.</p>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-gray-300">Accent colour</div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map(color => (
                <button key={color} type="button" aria-label={`Use ${color}`} onClick={() => setDraft({ ...draft, accent: color })}
                  style={{ backgroundColor: color }}
                  className={cn('h-10 w-10 rounded-full border-2 transition sm:h-9 sm:w-9',
                    draft.accent === color ? 'border-white ring-2 ring-white/40' : 'border-transparent')} />
              ))}
              <input type="color" aria-label="Custom accent colour" value={draft.accent}
                onChange={event => setDraft({ ...draft, accent: event.target.value.toLowerCase() })}
                className="h-10 w-12 cursor-pointer rounded-lg border border-ink-600 bg-transparent p-0.5 sm:h-9" />
              <span className="font-mono text-xs text-muted">{draft.accent}</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-gray-300">Theme</div>
            <div role="radiogroup" className="grid grid-cols-3 gap-2">
              {THEMES.map(theme => (
                <button key={theme.id} type="button" role="radio" aria-checked={draft.theme === theme.id}
                  onClick={() => setDraft({ ...draft, theme: theme.id })}
                  className={cn('rounded-field border px-3 py-2.5 text-left transition',
                    draft.theme === theme.id ? 'border-crimson/60 bg-crimson/15 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200')}>
                  <div className="text-sm font-medium">{theme.label}</div>
                  <div className="text-[11px] text-muted">{theme.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-ink-700 px-5 pt-4">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void reset()}><RotateCcw className="h-4 w-4" /> Reset to default</Button>
          <Button type="submit" loading={busy} disabled={!changed}>Save branding</Button>
        </div>
      </Card>

      <div>
        <div className="label-caps mb-2">Preview</div>
        <div data-theme={draft.theme} style={brandStyle(draft)}
          className="rounded-card border border-ink-700 bg-sidebar-gradient p-4 text-gray-100">
          <BrandMark name={previewName} logo={draft.logo_url || undefined} />
          <div className="mt-4 space-y-1">
            <div className="rounded-[10px] border border-crimson/50 bg-crimson/15 px-3 py-2 text-[13px] text-white">Overview</div>
            <div className="rounded-[10px] border border-transparent px-3 py-2 text-[13px] text-gray-400">Orders</div>
          </div>
          <div className="mt-4 inline-flex h-9 items-center rounded-field bg-primary-gradient px-4 text-xs font-semibold text-white shadow-glow-sm">Primary button</div>
        </div>
      </div>
    </form>
  );
}
