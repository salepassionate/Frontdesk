'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Calendar } from '@/components/booking/Calendar';
import { SlotGrid } from '@/components/booking/SlotGrid';
import { formatSlotTime, useSlots, type Slot } from '@/components/booking/useSlots';
import { api } from '@/lib/api';
import { trafficSource } from '@/lib/traffic';
import { cn, formatServicePrice } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';

export type WizardService = { id: string; name: string; duration_minutes: number; price_type: string; price: number; price_max: number | null };

/** Widget "Book" tab: Select a Service → Pick a Date → Pick a Time → Your Details (docs/APP_SPEC.md E1). */
export function BookingWizard({ businessId, agentId, services, closedDays, currency, term, light = false }: {
  businessId: string; agentId?: string | null; services: WizardService[]; closedDays: number[]; currency: string; term: string; light?: boolean;
}) {
  const [step, setStep] = useState(1);
  const [service, setService] = useState<WizardService | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const { slots, loading } = useSlots(businessId, step >= 3 ? date : null, service?.id);
  const when = date && slot
    ? `${new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${formatSlotTime(slot.time)}`
    : '';

  async function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slot) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      await api('/api/public/appointments', {
        method: 'POST',
        body: {
          businessId, agentId, serviceId: service?.id, start: slot.start, name: fields.get('name'), email: fields.get('email'),
          phone: fields.get('phone'), budget: fields.get('budget'), notes: fields.get('notes'), trafficSource: trafficSource(),
        },
      });
      setDone(true);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <CheckCircle2 className="h-12 w-12 text-crimson-bright" />
        <div className={cn('mt-3 text-base font-bold', light ? 'text-gray-900' : 'text-white')}>{term} Booked!</div>
        <div className="mt-1 text-xs text-muted">Your {term.toLowerCase()} is scheduled for</div>
        <div className="mt-1 text-sm font-medium text-gray-200">{when}</div>
        <div className="mt-3 text-xs text-muted">Check your email for confirmation details.</div>
        <button onClick={() => { setDone(false); setStep(1); setSlot(null); setDate(null); }} className="mt-4 text-xs text-crimson-bright">Book another</button>
      </div>
    );
  }

  const titles = ['Select a Service', 'Pick a Date', 'Pick a Time', 'Your Details'];
  const input = cn('w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-crimson',
    light ? 'border-gray-200 bg-white text-gray-900' : 'border-ink-600 bg-field text-gray-100');
  const heading = light ? 'text-gray-900' : 'text-white';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className={cn('text-sm font-semibold', heading)}>{titles[step - 1]}</div>
        <div className="flex gap-1">{[1, 2, 3, 4].map(dot => <span key={dot} className={cn('h-1.5 w-1.5 rounded-full', dot <= step ? 'bg-crimson' : light ? 'bg-gray-200' : 'bg-ink-500')} />)}</div>
      </div>
      {step === 1 && (
        <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {services.map(option => (
            <button key={option.id} type="button" onClick={() => setService(option)}
              className={cn('w-full rounded-lg border p-3 text-left transition', service?.id === option.id ? 'border-crimson bg-crimson/10' : light ? 'border-gray-200 hover:border-gray-300' : 'border-ink-600 hover:border-ink-500')}>
              <div className={cn('text-sm font-medium', heading)}>{option.name}</div>
              <div className="text-xs text-muted">{option.duration_minutes} min · {formatServicePrice(option.price_type, option.price, option.price_max, currency)}</div>
            </button>
          ))}
          {!services.length && <p className="text-xs text-muted">No services are bookable yet.</p>}
        </div>
      )}
      {step === 2 && <div className={light ? 'text-gray-800' : 'text-gray-200'}><Calendar light={light} value={date} onChange={value => { setDate(value); setSlot(null); }} closedDays={closedDays} /></div>}
      {step === 3 && (
        <div>
          <div className="mb-2 text-xs text-muted">{date && new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <div className="max-h-52 overflow-y-auto pr-1"><SlotGrid light={light} slots={slots} loading={loading} value={slot} onChange={setSlot} /></div>
        </div>
      )}
      {step === 4 && (
        <form id="wizard-details" onSubmit={book} className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {service && <span className="rounded-full bg-crimson/15 px-2.5 py-0.5 text-[11px] text-crimson-bright">{service.name}</span>}
            <span className={cn('rounded-full px-2.5 py-0.5 text-[11px]', light ? 'bg-gray-100 text-gray-600' : 'bg-ink-700 text-gray-300')}>{when} ({service?.duration_minutes ?? 30} mins)</span>
          </div>
          <input name="name" required minLength={2} placeholder="Full name *" className={input} />
          <input name="email" type="email" required placeholder="jane@example.com" className={input} />
          <input name="phone" type="tel" placeholder="(555) 000-0000" className={input} />
          <input name="budget" placeholder="e.g. $200–$500 (optional)" className={input} />
          <textarea name="notes" rows={2} placeholder="Any additional information..." className={input} />
          {error && <p className="text-xs text-crimson-bright">{error}</p>}
        </form>
      )}
      <div className="flex gap-2 pt-1">
        {step > 1 && <button type="button" onClick={() => setStep(step - 1)} className={cn('flex-1 rounded-lg border py-2 text-xs', light ? 'border-gray-200 text-gray-600' : 'border-ink-600 text-gray-300')}>Back</button>}
        {step < 4 ? (
          <button type="button" onClick={() => setStep(step + 1)}
            disabled={(step === 1 && !service) || (step === 2 && !date) || (step === 3 && !slot)}
            className="flex-1 rounded-lg bg-primary-gradient py-2 text-xs font-semibold text-white disabled:opacity-40">Next</button>
        ) : (
          <button type="submit" form="wizard-details" disabled={busy} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary-gradient py-2 text-xs font-semibold text-white disabled:opacity-60">
            {busy ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Booking...</> : `Book ${term}`}
          </button>
        )}
      </div>
    </div>
  );
}
