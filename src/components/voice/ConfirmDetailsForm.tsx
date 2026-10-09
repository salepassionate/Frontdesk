'use client';

import { useState, type FormEvent } from 'react';
import { Calendar, Hash, Mail, Phone, ShieldCheck, User, X, type LucideIcon } from 'lucide-react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BookingDetails } from './useVoiceCall';

/** Formats the slot in the business's time zone, e.g. "Mon, Oct 12, 11:00 AM". */
export function formatSlot(details: Pick<BookingDetails, 'start' | 'time_zone'>) {
  return new Date(details.start).toLocaleString('en-US', {
    timeZone: details.time_zone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function Row({ icon: Icon, label, light, children }: { icon: LucideIcon; label: string; light: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={cn('mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider', light ? 'text-gray-500' : 'text-muted')}>
        <Icon className="h-3 w-3" /> {label}
      </span>
      {children}
    </label>
  );
}

/**
 * "Confirm Your Details" form shown when the AI is ready to book during a call
 * (docs/APP_SPEC.md E1/E2). Confirming answers the agent's RPC; the agent then
 * saves the booking and tells the caller.
 */
export function ConfirmDetailsForm({ details, term, light = false, onConfirm, onCancel }: {
  details: BookingDetails; term: string; light?: boolean;
  onConfirm: (details: Partial<BookingDetails>) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState({ name: details.name, phone: details.phone, email: details.email, budget: details.budget, notes: details.notes });
  const [busy, setBusy] = useState(false);
  const set = (field: keyof typeof draft) => (event: { target: { value: string } }) => setDraft({ ...draft, [field]: event.target.value });

  function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    onConfirm(draft);
  }

  const input = cn('w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:border-crimson',
    light ? 'border-gray-200 bg-white text-gray-900' : 'border-ink-600 bg-field text-gray-100');

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <div className={cn('text-sm font-semibold', light ? 'text-gray-900' : 'text-white')}>Confirm Your Details</div>
          <div className="text-xs text-muted">Please verify before we book your {term.toLowerCase()}</div>
        </div>
        <button type="button" onClick={onCancel} aria-label="Cancel booking" className="rounded-lg p-1 text-gray-400 hover:text-crimson"><X className="h-4 w-4" /></button>
      </div>
      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium', light ? 'bg-red-50 text-crimson-dark' : 'bg-crimson/15 text-crimson-bright')}>
        <Calendar className="h-3.5 w-3.5" /> {formatSlot(details)}
      </span>
      <Row light={light} icon={User} label="Full Name"><input className={input} value={draft.name} onChange={set('name')} required /></Row>
      <Row light={light} icon={Phone} label="Phone Number"><input className={input} value={draft.phone} onChange={set('phone')} /></Row>
      <Row light={light} icon={Mail} label="Email Address"><input className={input} type="email" value={draft.email} onChange={set('email')} required /></Row>
      <Row light={light} icon={ShieldCheck} label="What are you interested in? (optional)"><input className={input} value={draft.notes} onChange={set('notes')} /></Row>
      <Row light={light} icon={Hash} label="Budget range (optional)"><input className={input} value={draft.budget} onChange={set('budget')} placeholder='e.g. $500–$1000, or "Flexible"' /></Row>
      <button type="submit" disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-gradient py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Confirming...</> : `Confirm ${term}`}
      </button>
    </form>
  );
}
