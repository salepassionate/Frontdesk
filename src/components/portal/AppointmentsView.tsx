'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, Banknote, Briefcase, CalendarClock, CheckCircle2, ChevronDown, CreditCard, DollarSign, Loader2, Shield, X, XCircle } from 'lucide-react';
import { SlotGrid } from '@/components/booking/SlotGrid';
import { useSlots, type Slot } from '@/components/booking/useSlots';
import { StripeCheckout } from '@/components/payments/StripeCheckout';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatInZone } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import type { PortalAppointment } from '@/lib/portal';
import { PortalHeader, PortalLoading } from './PortalHeader';

type Data = { appointments: PortalAppointment[]; email: string; ownsBusiness: boolean };

/** My Appointments (APP_SPEC F2): upcoming + history, pay, reschedule, cancel. */
export function AppointmentsView() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/portal/appointments')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!data) return <PortalLoading title="My Appointments" />;
  const now = Date.now();
  const upcoming = data.appointments
    .filter(item => (item.status === 'confirmed' || item.status === 'pending') && new Date(item.scheduled_at).getTime() >= now)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const history = data.appointments.filter(item => !upcoming.includes(item));

  return (
    <div className="max-w-4xl">
      <PortalHeader title="My Appointments" subtitle={data.email} onRefresh={() => void load()} />
      {!data.ownsBusiness && <ActivateBanner />}
      <Section title="Upcoming" count={upcoming.length} tone="text-crimson-bright">
        {upcoming.length === 0 ? <p className="rounded-xl border border-ink-700 bg-ink-800 p-6 text-center text-sm text-muted">No upcoming appointments.</p>
          : upcoming.map(item => <AppointmentCard key={item.id} appointment={item} upcoming onChanged={load} />)}
      </Section>
      <Section title="History" count={history.length} tone="text-gray-400">
        {history.length === 0 ? <p className="rounded-xl border border-ink-700 bg-ink-800 p-6 text-center text-sm text-muted">Past and cancelled appointments appear here.</p>
          : history.map(item => <AppointmentCard key={item.id} appointment={item} onChanged={load} />)}
      </Section>
    </div>
  );
}

function Section({ title, count, tone, children }: { title: string; count: number; tone: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className={cn('mb-3 text-xs font-bold uppercase tracking-[0.14em]', tone)}>{title} · {count}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function ActivateBanner() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function activate() {
    setBusy(true);
    try { await api('/api/portal/activate', { method: 'POST' }); router.push('/dashboard'); router.refresh(); }
    catch (issue) { toast.error(errorMessage(issue)); setBusy(false); }
  }
  return (
    <div className="mb-8 flex flex-wrap items-center gap-4 rounded-2xl border border-crimson/30 bg-gradient-to-r from-crimson-night/80 to-ink-800 p-5">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-crimson/20 text-crimson-bright"><Briefcase className="h-5 w-5" /></span>
      <div className="min-w-[220px] flex-1">
        <div className="font-semibold text-white">Want to manage your business?</div>
        <div className="text-sm text-gray-400">Activate your free Agent Dashboard — manage catalog, AI receptionist &amp; client bookings.</div>
      </div>
      <button onClick={() => void activate()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-field bg-primary-gradient px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Setting up…</> : <><ArrowRight className="h-4 w-4" /> Activate Now</>}
      </button>
    </div>
  );
}

function paymentText(item: PortalAppointment) {
  if (item.payment_status === 'paid') return '✓ Paid';
  if (item.payment_status === 'cash') return '✓ Paid (Cash)';
  if (item.payment_method === 'cash') return 'Cash at visit';
  return null;
}

function AppointmentCard({ appointment: item, upcoming = false, onChanged }: { appointment: PortalAppointment; upcoming?: boolean; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'reschedule' | 'cancel' | 'pay' | null>(null);
  const [busy, setBusy] = useState(false);
  const zone = item.timezone;
  const tile = item.status === 'completed' ? 'bg-green-500/15 text-green-400' : item.status === 'pending' ? 'bg-amber-500/15 text-amber-400'
    : item.status === 'cancelled' ? 'bg-gray-500/15 text-gray-400' : 'bg-crimson/15 text-crimson-bright';
  const paid = paymentText(item);

  async function act(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      await api(`/api/portal/appointments/${item.id}`, { method: 'PATCH', body });
      toast.success(success, 'A confirmation email is on its way.');
      setMode(null);
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-ink-700 bg-ink-800">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-4 p-4 text-left">
        <span className={cn('flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl', tile)}>
          <span className="text-[10px] font-bold uppercase">{formatInZone(item.scheduled_at, zone, { month: 'short' })}</span>
          <span className="text-xl font-bold leading-none">{formatInZone(item.scheduled_at, zone, { day: 'numeric' })}</span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={item.status} tone={item.status === 'confirmed' ? 'red' : item.status === 'pending' ? 'amber' : undefined} />
            {paid && <StatusPill tone="green">{paid}</StatusPill>}
          </div>
          <div className="mt-1 truncate font-semibold text-white">{item.service_name || 'General Appointment'}</div>
          <div className="text-xs text-muted">
            {formatInZone(item.scheduled_at, zone, { hour: 'numeric', minute: '2-digit' })} · {formatInZone(item.scheduled_at, zone, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · {item.business_name}
          </div>
        </div>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-gray-500 transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t border-ink-700 p-4 text-sm">
          <div className="label-caps mb-2">Appointment Details</div>
          <div className="grid gap-1 text-gray-300 sm:grid-cols-2">
            <div>Phone: {item.customer_phone || '—'}</div>
            <div>Email: {item.customer_email}</div>
            {item.interest && <div>Interest: {item.interest}</div>}
            {item.amount_due != null && <div>Price: {formatPrice(item.amount_due, item.currency)}</div>}
            {item.notes && <div className="sm:col-span-2">Notes: {item.notes}</div>}
          </div>
        </div>
      )}

      {upcoming && mode === null && (
        <div className="flex flex-wrap gap-2 border-t border-ink-700 p-4">
          {item.payment_status === 'unpaid' && item.payment_method !== 'cash' && (
            <button onClick={() => setMode('pay')} className="inline-flex items-center gap-1.5 rounded-field bg-primary-gradient px-3.5 py-2 text-sm font-semibold text-white"><CreditCard className="h-4 w-4" /> Pay Now</button>
          )}
          <button onClick={() => setMode('reschedule')} className="inline-flex items-center gap-1.5 rounded-field border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-sm font-semibold text-indigo-300"><CalendarClock className="h-4 w-4" /> Reschedule</button>
          <button onClick={() => setMode('cancel')} className="inline-flex items-center gap-1.5 rounded-field border border-ink-600 px-3.5 py-2 text-sm text-gray-300 hover:text-crimson-bright"><XCircle className="h-4 w-4" /> Cancel</button>
        </div>
      )}

      {mode === 'cancel' && (
        <div className="border-t border-ink-700 bg-crimson/5 p-4">
          <div className="flex items-center gap-2 font-semibold text-white"><AlertTriangle className="h-4 w-4 text-crimson-bright" /> Cancel this appointment?</div>
          <p className="mt-1 text-sm text-gray-400">This cannot be undone. You&apos;ll receive a confirmation email.</p>
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => void act({ action: 'cancel' }, 'Appointment cancelled')} className="inline-flex items-center gap-1.5 rounded-field bg-crimson px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Cancelling…</> : <><XCircle className="h-4 w-4" /> Yes, Cancel</>}
            </button>
            <button onClick={() => setMode(null)} className="rounded-field border border-ink-600 px-4 py-2 text-sm text-gray-300">Keep It</button>
          </div>
        </div>
      )}

      {mode === 'reschedule' && (
        <Reschedule appointment={item} busy={busy} onCancel={() => setMode(null)}
          onConfirm={slot => void act({ action: 'reschedule', start: slot.start }, 'Appointment rescheduled')} />
      )}

      {mode === 'pay' && <PayModal appointment={item} onClose={() => setMode(null)} onPaid={onChanged} />}
    </article>
  );
}

function Reschedule({ appointment, busy, onCancel, onConfirm }: {
  appointment: PortalAppointment; busy: boolean; onCancel: () => void; onConfirm: (slot: Slot) => void;
}) {
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState<Slot | null>(null);
  const { slots, loading } = useSlots(appointment.business_id, date || null, appointment.service_id);
  return (
    <div className="space-y-3 border-t border-indigo-500/30 bg-indigo-500/5 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-indigo-200"><CalendarClock className="h-4 w-4" /> Choose a new date &amp; time</div>
      <label className="block max-w-xs"><span className="label-caps">Date</span>
        <input type="date" className="field mt-1.5" min={new Date().toISOString().slice(0, 10)} value={date} onChange={event => { setDate(event.target.value); setSlot(null); }} />
      </label>
      {date && <div><div className="label-caps mb-1.5">Available Slots</div><SlotGrid slots={slots} loading={loading} value={slot} onChange={setSlot} columns={4} /></div>}
      <div className="flex flex-wrap gap-2">
        <button disabled={!slot || busy} onClick={() => slot && onConfirm(slot)} className="inline-flex items-center gap-1.5 rounded-field bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Rescheduling…</> : <><CalendarClock className="h-4 w-4" /> Confirm Reschedule</>}
        </button>
        <button onClick={onCancel} className="rounded-field border border-ink-600 px-4 py-2 text-sm text-gray-300">Discard</button>
      </div>
      <p className="text-xs text-muted">Status resets to Pending — the business will re-approve your new time.</p>
    </div>
  );
}

/** "Pay for Appointment": cash at the visit, or online on the business's Stripe. */
function PayModal({ appointment, onClose, onPaid }: { appointment: PortalAppointment; onClose: () => void; onPaid: () => Promise<void> }) {
  const toast = useToast();
  const [step, setStep] = useState<'choose' | 'online' | 'cash-done' | 'paid'>('choose');
  const [intent, setIntent] = useState<{ clientSecret: string; publishableKey: string } | null>(null);
  const [busy, setBusy] = useState<'cash' | 'online' | null>(null);
  const due = appointment.amount_due;
  const money = due != null ? formatPrice(due, appointment.currency) : null;

  async function choose(method: 'cash' | 'online') {
    setBusy(method);
    try {
      const result = await api<{ clientSecret?: string; publishableKey?: string }>(`/api/portal/appointments/${appointment.id}/pay`, { method: 'POST', body: { method } });
      if (method === 'cash') { setStep('cash-done'); await onPaid(); }
      else { setIntent({ clientSecret: result.clientSecret!, publishableKey: result.publishableKey! }); setStep('online'); }
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Pay for Appointment" className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-ink-700 bg-ink-800 p-6 shadow-2xl">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
        <h2 className="text-lg font-semibold text-white">Pay for Appointment</h2>
        <p className="text-sm text-muted">{appointment.service_name || 'General Appointment'}</p>

        {step === 'cash-done' || step === 'paid' ? (
          <div className="flex flex-col items-center py-6 text-center">
            <CheckCircle2 className="h-14 w-14 text-green-400" />
            <h3 className="mt-3 text-xl font-bold text-white">{step === 'paid' ? 'Payment Received!' : 'Cash Payment Noted!'}</h3>
            <p className="mt-1 text-sm text-gray-300">{step === 'paid' ? `Thank you — ${appointment.business_name} has been notified and a receipt is on its way.` : `Please bring cash to your appointment. ${appointment.business_name} has been notified.`}</p>
            <button onClick={onClose} className="mt-6 rounded-field bg-ink-700 px-6 py-2.5 text-sm font-medium text-white">Done</button>
          </div>
        ) : step === 'online' && intent ? (
          <div className="mt-5">
            <StripeCheckout clientSecret={intent.clientSecret} publishableKey={intent.publishableKey} payLabel={`Pay ${money} Online`} receiptEmail={appointment.customer_email}
              note={`🛡 Payments secured by Stripe · SSL encrypted · Goes directly to ${appointment.business_name}`} onBack={() => setStep('choose')}
              onPaid={async paymentIntentId => {
                await api(`/api/portal/appointments/${appointment.id}/pay/confirm`, { method: 'POST', body: { paymentIntentId } });
                setStep('paid');
                await onPaid();
              }} />
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-ink-700 bg-ink-850 p-4">
              <div className="label-caps">Amount Due</div>
              <div className="mt-1 text-3xl font-bold text-white">{money ?? 'To be confirmed'}</div>
              <div className="text-xs text-muted">{money ? 'Full payment required' : 'The business sets the final price — pay in person'}</div>
            </div>
            <div className="text-sm font-medium text-gray-200">How would you like to pay?</div>
            <button disabled={!money || !appointment.payments_enabled || busy !== null} onClick={() => void choose('online')}
              className="flex w-full items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4 text-left transition hover:border-crimson/50 disabled:opacity-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-crimson/15 text-crimson-bright">{busy === 'online' ? <Loader2 className="h-5 w-5 animate-spin" /> : <DollarSign className="h-5 w-5" />}</span>
              <span><span className="block font-semibold text-white">Pay Online</span>
                <span className="block text-xs text-muted">{appointment.payments_enabled ? 'Pay securely with card via Stripe' : `${appointment.business_name} doesn't take online payments yet`}</span></span>
            </button>
            <button disabled={busy !== null} onClick={() => void choose('cash')}
              className="flex w-full items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4 text-left transition hover:border-crimson/50 disabled:opacity-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/15 text-green-400">{busy === 'cash' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Banknote className="h-5 w-5" />}</span>
              <span><span className="block font-semibold text-white">Pay in Person (Cash)</span><span className="block text-xs text-muted">I will pay cash when I visit</span></span>
            </button>
            <p className="flex items-center gap-1.5 text-xs text-muted"><Shield className="h-3.5 w-3.5" /> Online payments go directly to {appointment.business_name}.</p>
          </div>
        )}
      </div>
    </div>
  );
}
