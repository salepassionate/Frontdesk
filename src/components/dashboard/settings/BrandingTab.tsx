'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Palette, RotateCcw, Trash2, Type, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { BRAND } from '@/config/brand';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
  ACCENT_PRESETS,
  DEFAULT_BRAND,
  FONT_OPTIONS,
  brandStyle,
  type Brand,
  type BrandTheme,
} from '@/lib/brand';
import { BrandMark } from '../Sidebar';
import { useDashboard } from '../DashboardContext';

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
  const [previewTab, setPreviewTab] = useState<'dashboard' | 'twa'>('dashboard');

  useEffect(() => {
    api<{ brand: Brand }>('/api/settings/brand')
      .then(data => {
        setSaved(data.brand);
        setDraft(data.brand);
      })
      .catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!saved) return <PageSkeleton />;

  async function pickLogo(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > MAX_LOGO_BYTES) {
      toast.error('Logo must be 1 MB or smaller.');
      return;
    }
    setBusy(true);
    try {
      const url = await uploadLogo(selected);
      setDraft(current => ({ ...current, logo_url: url }));
    } catch (issue) {
      toast.error(errorMessage(issue));
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ brand: Brand }>('/api/settings/brand', { method: 'PUT', body: draft });
      setSaved(data.brand);
      setDraft(data.brand);
      toast.success('Branding saved successfully');
      router.refresh();
    } catch (issue) {
      toast.error(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setBusy(true);
    try {
      const data = await api<{ brand: Brand }>('/api/settings/brand', { method: 'PUT', body: { reset: true } });
      setSaved(data.brand);
      setDraft(data.brand);
      toast.success('Branding reset to Agar defaults');
      router.refresh();
    } catch (issue) {
      toast.error(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }

  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const previewName = draft.display_name || business?.name || 'My Business';
  const previewTagline = draft.tagline || 'Premier Service & Hospitality';

  return (
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card className="pb-5">
        <CardHeader
          icon={Palette}
          title="White-Label & Brand Identity"
          subtitle="Customize your business logo, primary accent color, typography, and taglines"
        />

        <div className="space-y-6 px-5 pt-5">
          {/* 1. Name & Tagline */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business Display Name" hint="Shown on your dashboard, storefront & invoices.">
              <Input
                value={draft.display_name}
                maxLength={60}
                placeholder={business?.name ?? 'My Business'}
                onChange={event => setDraft({ ...draft, display_name: event.target.value })}
              />
            </Field>

            <Field label="Tagline / Slogan" hint="Shown on your Telegram Mini App & receipts.">
              <Input
                value={draft.tagline || ''}
                maxLength={120}
                placeholder="e.g. Bole's Premier Dental Clinic"
                onChange={event => setDraft({ ...draft, tagline: event.target.value })}
              />
            </Field>
          </div>

          {/* 2. Custom Welcome Greeting */}
          <Field
            label="Voice & Chat AI Greeting"
            hint="The opening greeting spoken by your AI receptionist in Amharic & English."
          >
            <Input
              value={draft.welcome_greeting || ''}
              maxLength={250}
              placeholder="e.g. ጤና ይስጥልኝ! እንኳን ወደ ቦሌ ዴንታል በደህና መጡ። በምን ልርዳዎ?"
              onChange={event => setDraft({ ...draft, welcome_greeting: event.target.value })}
            />
          </Field>

          {/* 3. Logo Upload */}
          <div>
            <div className="mb-1.5 text-xs font-medium text-gray-300">Brand Logo</div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-ink-700 bg-ink-850 shadow-inner">
                {draft.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={draft.logo_url} alt="Logo" className="h-full w-full object-contain p-1" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-muted" />
                )}
              </span>
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={event => void pickLogo(event.target.files?.[0])}
              />
              <Button type="button" variant="secondary" loading={busy} onClick={() => file.current?.click()}>
                {draft.logo_url ? 'Replace logo' : 'Upload logo'}
              </Button>
              {draft.logo_url && (
                <Button type="button" variant="ghost" onClick={() => setDraft({ ...draft, logo_url: '' })}>
                  <Trash2 className="h-4 w-4" /> Remove
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted">Square or transparent PNG works best. Up to 1 MB.</p>
          </div>

          {/* 4. Primary Accent Colour */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-gray-300">
              <span>Brand Accent Colour</span>
              <span className="font-mono text-xs text-emerald-400 font-bold">{draft.accent}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map(color => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Use ${color}`}
                  onClick={() => setDraft({ ...draft, accent: color })}
                  style={{ backgroundColor: color }}
                  className={cn(
                    'relative flex h-10 w-10 items-center justify-center rounded-xl border-2 transition hover:scale-105 sm:h-9 sm:w-9',
                    draft.accent === color ? 'border-white ring-2 ring-white/40 shadow-glow-sm' : 'border-transparent'
                  )}
                >
                  {draft.accent === color && <Check className="h-4 w-4 text-white drop-shadow" />}
                </button>
              ))}
              <div className="flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-850 px-2 py-1">
                <input
                  type="color"
                  aria-label="Custom accent colour"
                  value={draft.accent}
                  onChange={event => setDraft({ ...draft, accent: event.target.value.toLowerCase() })}
                  className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="text-[11px] text-gray-400">Custom</span>
              </div>
            </div>
          </div>

          {/* 5. Typography / Font */}
          <div>
            <div className="mb-1.5 text-xs font-medium text-gray-300 flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-emerald-400" />
              <span>Brand Font & Typography</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {FONT_OPTIONS.map(font => (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, font: font.id })}
                  className={cn(
                    'rounded-xl border p-3 text-left transition',
                    draft.font === font.id
                      ? 'border-emerald-500 bg-emerald-500/10 text-white shadow-sm'
                      : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-gray-200'
                  )}
                >
                  <div className="text-xs font-bold text-white">{font.label}</div>
                  <div className="mt-1 text-[10px] text-gray-400 leading-tight">{font.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 6. Dashboard Theme */}
          <div>
            <div className="mb-1.5 text-xs font-medium text-gray-300">Dashboard Theme</div>
            <div role="radiogroup" className="grid grid-cols-3 gap-2">
              {THEMES.map(theme => (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={draft.theme === theme.id}
                  onClick={() => setDraft({ ...draft, theme: theme.id })}
                  className={cn(
                    'rounded-field border px-3 py-2.5 text-left transition',
                    draft.theme === theme.id
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                      : 'border-ink-700 text-gray-400 hover:text-gray-200'
                  )}
                >
                  <div className="text-sm font-medium">{theme.label}</div>
                  <div className="text-[11px] text-muted">{theme.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-ink-700 px-5 pt-4">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void reset()}>
            <RotateCcw className="h-4 w-4" /> Reset to defaults
          </Button>
          <Button type="submit" loading={busy} disabled={!changed} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
            Save Brand Settings
          </Button>
        </div>
      </Card>

      {/* Live Preview Panel */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label-caps">Live Preview</span>
          <div className="flex gap-1 rounded-lg bg-ink-800 p-0.5 border border-ink-700">
            <button
              type="button"
              onClick={() => setPreviewTab('dashboard')}
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-bold transition',
                previewTab === 'dashboard' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'
              )}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('twa')}
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-bold transition',
                previewTab === 'twa' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'
              )}
            >
              Telegram Mini App
            </button>
          </div>
        </div>

        {/* Dashboard Preview */}
        {previewTab === 'dashboard' ? (
          <div
            data-theme={draft.theme}
            style={brandStyle(draft)}
            className="rounded-card border border-ink-700 bg-sidebar-gradient p-4 text-gray-100 shadow-xl"
          >
            <BrandMark name={previewName} logo={draft.logo_url || undefined} />
            <div className="mt-4 space-y-1">
              <div
                className="rounded-[10px] border px-3 py-2 text-[13px] font-semibold text-white shadow-sm"
                style={{
                  borderColor: draft.accent,
                  backgroundColor: `${draft.accent}25`,
                }}
              >
                Overview
              </div>
              <div className="rounded-[10px] border border-transparent px-3 py-2 text-[13px] text-gray-400">
                Orders & Catalog
              </div>
              <div className="rounded-[10px] border border-transparent px-3 py-2 text-[13px] text-gray-400">
                Appointments
              </div>
            </div>
            <div
              className="mt-4 flex w-full items-center justify-center rounded-field py-2 text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: draft.accent }}
            >
              Primary Button
            </div>
          </div>
        ) : (
          /* Telegram Mini App Preview */
          <div
            style={brandStyle(draft)}
            className="rounded-3xl border border-white/10 bg-[#080a0f] p-4 text-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 overflow-hidden">
                {draft.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={draft.logo_url} alt="" className="h-full w-full object-contain p-1" />
                ) : (
                  <span className="font-bold text-sm" style={{ color: draft.accent }}>
                    {previewName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">{previewName}</div>
                <div className="truncate text-[10px] text-gray-400">{previewTagline}</div>
              </div>
            </div>

            {/* Catalog Item Preview */}
            <div className="mt-3 rounded-2xl border border-white/[0.08] bg-[#0e121b] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">Featured Service / Item</span>
                <span className="text-[10px] font-bold" style={{ color: draft.accent }}>
                  1,500 ETB
                </span>
              </div>
              <p className="mt-1 text-[10px] text-gray-400">
                {draft.welcome_greeting ? draft.welcome_greeting.slice(0, 50) + '...' : 'Available for immediate 24/7 booking'}
              </p>
              <button
                type="button"
                className="mt-3 flex w-full items-center justify-center rounded-xl py-2 text-xs font-bold text-black transition"
                style={{ backgroundColor: draft.accent }}
              >
                Order / Book Now
              </button>
            </div>

            <div className="mt-3 text-center text-[9px] text-gray-500">
              Powered by <span className="font-bold text-emerald-400">{BRAND.name} ({BRAND.amharicName})</span>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
