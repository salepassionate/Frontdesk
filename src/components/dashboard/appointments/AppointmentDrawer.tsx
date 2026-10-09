'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Banknote, CheckCircle2, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { StatusPill } from '@/components/ui/StatusPill';
import { formatInZone } from '@/lib/dates';
import { formatPrice } from '@/lib/utils';
import type { Appointment, AppointmentAction } from './useAppointments';

export function paymentLabel(appointment: Appointment, currency?: string) {
  if (appointment.payment_status === 'cash') {
    return currency && appointment.amount_paid ? `Paid (Cash) ${formatPrice(appointment.amount_paid, currency)}` : 'Paid (Cash)';
  }
  return appointment.payment_status === 'paid' ? 'Paid' : 'Unpaid';
}

export function PaymentPill({ appointment }: { appointment: Appointment }) {
  return <StatusPill tone={appointment.payment_status === 'unpaid' ? 'orange' : 'green'}>{paymentLabel(appointment)}</StatusPill>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-ink-700 px-6 py-5">
      <h3 className="label-caps mb-3">{title}</h3>
      {children}
    </section>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-0.5 break-words text-sm text-gray-100">{value || '—'}</div>
    </div>
  );
}

/**
 * Right-side "{Term} Details" drawer (APP_SPEC C10/C11): customer info,
 * schedule, notes, Mark as Cash Paid (amount → Confirm Cash), Mark Complete / Cancel.
 */
export function AppointmentDrawer({ appointment, term, timezone, currency, onClose, act }: {
  appointment: Appointment; term: string; timezone: string; currency: string; onClose: () => void;
  act: (appointment: Appointment, body: AppointmentAction, success: string) => Promise<boolean>;
}) {
  const [cash, setCash] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const open = appointment.status !== 'completed' && appointment.status !== 'cancelled';

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function run(body: AppointmentAction, success: string) {
    setBusy(true);
    const done = await act(appointment, body, success);
    setBusy(false);
    if (done) { setCash(null); setConfirmCancel(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label={`${term} Details`}
        className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-ink-700 bg-ink-800 shadow-2xl">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-modal-edge" />
        <div className="flex items-start justify-between gap-4 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-white">{appointment.customer_name}</h2>
            <p className="mt-0.5 text-xs text-muted">
              {formatInZone(appointment.scheduled_at, timezone, { hour: 'numeric', minute: '2-digit' })} · {appointment.duration_minutes}m · {term} Details · ID: {appointment.id.slice(0, 8)}...
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusPill status={appointment.status} dot />
              <PaymentPill appointment={appointment} />
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <Section title="Customer Information">
          <div className="grid grid-cols-2 gap-4">
            <Detail label="Full Name" value={appointment.customer_name} />
            <Detail label="Phone" value={appointment.customer_phone} />
            <Detail label="Email" value={appointment.customer_email} />
            <Detail label="Interested In" value={appointment.interest || appointment.service_name} />
            <Detail label="Budget" value={appointment.budget} />
          </div>
        </Section>

        <Section title={term}>
          <div className="grid grid-cols-2 gap-4">
            <Detail label="Scheduled" value={formatInZone(appointment.scheduled_at, timezone, { dateStyle: 'medium', timeStyle: 'short' })} />
            <Detail label="Duration" value={`${appointment.duration_minutes} minutes`} />
            <Detail label="Service" value={appointment.service_name || 'General'} />
            <Detail label="Price" value={appointment.service_price != null ? formatPrice(appointment.service_price, currency) : ''} />
            <Detail label="Source" value={<span className="capitalize">{appointment.source}</span>} />
          </div>
        </Section>

        <Section title="Notes">
          <p className="whitespace-pre-wrap text-sm text-gray-300">{appointment.notes || 'No notes.'}</p>
        </Section>

        <Section title="Payment Management">
          {appointment.payment_status !== 'unpaid' ? (
            <div className="flex items-center gap-2 text-sm text-green-400"><CheckCircle2 className="h-4 w-4" /> {paymentLabel(appointment, currency)}</div>
          ) : cash === null ? (
            <Button variant="secondary" className="w-full border-green-500/40 text-green-400 hover:bg-green-500/10"
              onClick={() => setCash(appointment.service_price ? String(appointment.service_price) : '')}>
              <Banknote className="h-4 w-4" /> Mark as Cash Paid
            </Button>
          ) : (
            <form className="space-y-3" onSubmit={event => { event.preventDefault(); void run({ action: 'cash', amount: Number(cash) }, 'Payment updated'); }}>
              <label className="block text-xs text-gray-300">Cash amount received ({currency})
                <Input type="number" min="0" step="0.01" required autoFocus value={cash} onChange={event => setCash(event.target.value)} className="mt-1.5" />
              </label>
              <div className="flex gap-2">
                <Button type="submit" size="sm" loading={busy} className="flex-1">Confirm Cash</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setCash(null)}>Cancel</Button>
              </div>
            </form>
          )}
        </Section>

        {open && (
          <Section title={`Quick Actions`}>
            {confirmCancel ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-300">Cancel this {term.toLowerCase()}? The customer will be emailed.</p>
                <div className="flex gap-2">
                  <Button variant="danger" size="sm" loading={busy} className="flex-1"
                    onClick={() => void run({ action: 'status', status: 'cancelled' }, 'Status updated to cancelled')}>Yes, Cancel</Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(false)}>Keep</Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" loading={busy} onClick={() => void run({ action: 'status', status: 'completed' }, 'Status updated to completed')}>
                  <CheckCircle2 className="h-4 w-4" /> Mark Complete
                </Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmCancel(true)}><XCircle className="h-4 w-4" /> Cancel</Button>
              </div>
            )}
          </Section>
        )}
      </aside>
    </div>
  );
}
