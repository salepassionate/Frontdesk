'use client';

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { AddressElement, Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { ArrowLeft, CalendarCheck, CheckCircle2, CreditCard, Loader2, MessageSquare, X } from 'lucide-react';
import { SlotGrid } from '@/components/booking/SlotGrid';
import { formatSlotTime, useSlots, type Slot } from '@/components/booking/useSlots';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/utils';

export type ModalItem = {
  id: string; title: string; business_id: string; currency: string; deposit_amount: number | null; price: number;
};
type Contact = { name: string; email: string; phone: string };

/** Name/email of a signed-in client, used to prefill the forms. */
function usePrefill(): Contact {
  const [contact, setContact] = useState<Contact>({ name: '', email: '', phone: '' });
  useEffect(() => {
    void api<{ user: { email: string; full_name: string } | null }>('/api/auth/me')
      .then(({ user }) => { if (user) setContact({ name: user.full_name, email: user.email, phone: '' }); })
      .catch(() => undefined);
  }, []);
  return contact;
}

function Shell({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-ink-700 bg-ink-800 shadow-2xl">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-modal-edge" />
        <div className="flex items-start justify-between gap-4 border-b border-ink-700 px-6 py-5">
          <div><h2 className="text-lg font-semibold text-white">{title}</h2><p className="mt-0.5 text-sm text-muted">{subtitle}</p></div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

function ContactFields({ value, onChange }: { value: Contact; onChange: (contact: Contact) => void }) {
  return (
    <div className="space-y-3">
      <input className="field" required minLength={2} placeholder="Full name *" value={value.name} onChange={event => onChange({ ...value, name: event.target.value })} aria-label="Full name" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="field" type="email" required placeholder="Email *" value={value.email} onChange={event => onChange({ ...value, email: event.target.value })} aria-label="Email" />
        <input className="field" type="tel" placeholder="Phone" value={value.phone} onChange={event => onChange({ ...value, phone: event.target.value })} aria-label="Phone" />
      </div>
    </div>
  );
}

function Success({ title, children, onClose, action }: { title: string; children: ReactNode; onClose: () => void; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <CheckCircle2 className="h-14 w-14 text-crimson-bright" />
      <h3 className="mt-3 text-xl font-bold text-white">{title}</h3>
      <div className="mt-2 space-y-1 text-sm text-gray-300">{children}</div>
      <div className="mt-6 flex gap-3">{action}<button onClick={onClose} className="rounded-field bg-ink-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-ink-600">{action ? 'Close' : 'Done'}</button></div>
    </div>
  );
}

function useContact() {
  const prefill = usePrefill();
  const [contact, setContact] = useState<Contact | null>(null);
  return [contact ?? prefill, setContact] as const;
}

/** "Ask a Question" (APP_SPEC A5): creates a catalog inquiry. */
export function AskModal({ item, onClose }: { item: ModalItem; onClose: () => void }) {
  const [contact, setContact] = useContact();
  const [message, setMessage] = useState(`Hi, I'm interested in ${item.title}. Could you provide more details?`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try { await api('/api/public/inquiries', { method: 'POST', body: { itemId: item.id, ...contact, message } }); setSentTo(contact.email); }
    catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Ask a Question" subtitle={item.title} onClose={onClose}>
      {sentTo ? (
        <Success title="Inquiry Sent!" onClose={onClose}>The business will reply to <b className="text-white">{sentTo}</b> shortly.</Success>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <ContactFields value={contact} onChange={setContact} />
          <textarea className="field min-h-[110px]" required value={message} onChange={event => setMessage(event.target.value)} aria-label="Your question" />
          {error && <p className="text-sm text-crimson-bright">{error}</p>}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-field bg-primary-gradient py-3 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : <><MessageSquare className="h-4 w-4" /> Send Inquiry</>}
          </button>
        </form>
      )}
    </Shell>
  );
}

/** "Schedule an Appointment" (APP_SPEC A5, Flow 6): General Appointment, interest = item. */
export function ScheduleModal({ item, onClose }: { item: ModalItem; onClose: () => void }) {
  const [contact, setContact] = useContact();
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const { slots, loading } = useSlots(item.business_id, date || null, undefined);
  const today = new Date().toISOString().slice(0, 10);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!slot) return;
    setBusy(true); setError('');
    try {
      await api('/api/public/appointments', { method: 'POST', body: { businessId: item.business_id, itemId: item.id, start: slot.start, ...contact, notes } });
      setDone(`${new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} at ${formatSlotTime(slot.time)}`);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Schedule an Appointment" subtitle={item.title} onClose={onClose}>
      {done ? (
        <Success title="Appointment Scheduled!" onClose={onClose}><div className="text-white">{done}</div><div>Confirmation sent to {contact.email}</div></Success>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-gray-300">Schedule an appointment for <b className="text-white">{item.title}</b>. You&apos;ll receive a confirmation email.</p>
          <ContactFields value={contact} onChange={setContact} />
          <label className="block">
            <span className="label-caps">Preferred Date *</span>
            <input type="date" className="field mt-1.5" required min={today} value={date} onChange={event => { setDate(event.target.value); setSlot(null); }} />
          </label>
          {date && (
            <div>
              <div className="label-caps mb-1.5">Select Time *</div>
              <SlotGrid slots={slots} loading={loading} value={slot} onChange={setSlot} columns={3} />
            </div>
          )}
          <textarea className="field min-h-[80px]" placeholder="Additional notes (optional)" value={notes} onChange={event => setNotes(event.target.value)} aria-label="Additional notes" />
          {error && <p className="text-sm text-crimson-bright">{error}</p>}
          <button type="submit" disabled={busy || !slot} className="flex w-full items-center justify-center gap-2 rounded-field bg-primary-gradient py-3 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Scheduling…</> : <><CalendarCheck className="h-4 w-4" /> Confirm Appointment</>}
          </button>
        </form>
      )}
    </Shell>
  );
}

type Shipping = { address: string; city: string; state: string; zip: string; country: string };
type Started = { clientSecret: string; publishableKey: string; amount: number };

/**
 * "Book & Pay Deposit · $X" (APP_SPEC A5, Flow 5) and "Buy Now" for products
 * (our design for Flow 7): details → Stripe Payment Element on the business's
 * own Stripe account → server-verified confirmation.
 */
export function PaymentModal({ item, kind, onClose }: { item: ModalItem; kind: 'deposit' | 'purchase'; onClose: () => void }) {
  const [contact, setContact] = useContact();
  const [shipping, setShipping] = useState<Shipping>({ address: '', city: '', state: '', zip: '', country: 'US' });
  const [started, setStarted] = useState<Started | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ref, setRef] = useState('');
  const amount = kind === 'deposit' ? item.deposit_amount ?? 0 : item.price;
  const money = formatPrice(amount, item.currency);
  const stripePromise = useMemo(() => (started ? loadStripe(started.publishableKey) : null), [started]);

  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      setStarted(await api<Started>('/api/public/payments/intent', {
        method: 'POST', body: { itemId: item.id, kind, ...contact, shipping: kind === 'purchase' ? shipping : undefined },
      }));
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  const title = kind === 'deposit' ? 'Book & Pay Deposit' : 'Buy Now';
  return (
    <Shell title={title} subtitle={`${money} ${kind === 'deposit' ? 'Deposit' : 'Total'} · ${item.title}`} onClose={onClose}>
      {ref ? (
        <Success title={kind === 'deposit' ? 'Booking Confirmed!' : 'Order Confirmed!'} onClose={onClose}
          action={<a href={kind === 'deposit' ? '/portal/bookings' : '/portal/purchases'} className="rounded-field bg-primary-gradient px-5 py-2.5 text-sm font-semibold text-white">{kind === 'deposit' ? 'View My Bookings' : 'View My Purchases'}</a>}>
          <div>{kind === 'deposit'
            ? 'Deposit paid. Check your email for details. The business will be in touch within 1–2 business days.'
            : 'Payment received. Check your email for your order details and tracking updates.'}</div>
          <div className="font-mono text-xs text-gray-500">Ref: {ref}</div>
        </Success>
      ) : started && stripePromise ? (
        <Elements stripe={stripePromise} options={{ clientSecret: started.clientSecret, appearance: { theme: 'night', variables: { colorPrimary: '#dc2626' } } }}>
          <CheckoutForm item={item} kind={kind} money={money} contact={contact} onBack={() => setStarted(null)} onPaid={setRef} />
        </Elements>
      ) : (
        <form onSubmit={start} className="space-y-4">
          <div className="rounded-xl border border-crimson/30 bg-crimson/10 p-3 text-sm text-gray-200">
            {kind === 'deposit'
              ? <>Pay a <b className="text-white">{money}</b> deposit to book <b className="text-white">{item.title}</b>. The business confirms within 1–2 business days.</>
              : <>Buy <b className="text-white">{item.title}</b> for <b className="text-white">{money}</b>. The seller ships it to the address below.</>}
          </div>
          <ContactFields value={contact} onChange={setContact} />
          {kind === 'purchase' && (
            <div className="space-y-3">
              <div className="label-caps">Ship To</div>
              <input className="field" required placeholder="Address line 1 *" value={shipping.address} onChange={event => setShipping({ ...shipping, address: event.target.value })} aria-label="Address" />
              <div className="grid grid-cols-2 gap-3">
                <input className="field" required placeholder="City *" value={shipping.city} onChange={event => setShipping({ ...shipping, city: event.target.value })} aria-label="City" />
                <input className="field" placeholder="State" value={shipping.state} onChange={event => setShipping({ ...shipping, state: event.target.value })} aria-label="State" />
                <input className="field" placeholder="Postal code" value={shipping.zip} onChange={event => setShipping({ ...shipping, zip: event.target.value })} aria-label="Postal code" />
                <input className="field" placeholder="Country" value={shipping.country} onChange={event => setShipping({ ...shipping, country: event.target.value })} aria-label="Country" />
              </div>
            </div>
          )}
          {error && <p className="text-sm text-crimson-bright">{error}</p>}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-field bg-primary-gradient py-3 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Preparing secure checkout…</> : <><CreditCard className="h-4 w-4" /> Continue to Payment →</>}
          </button>
        </form>
      )}
    </Shell>
  );
}

function CheckoutForm({ item, kind, money, contact, onBack, onPaid }: {
  item: ModalItem; kind: 'deposit' | 'purchase'; money: string; contact: Contact; onBack: () => void; onPaid: (ref: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true); setError('');
    const result = await stripe.confirmPayment({
      elements, redirect: 'if_required',
      confirmParams: { return_url: window.location.href, receipt_email: contact.email },
    });
    if (result.error) { setError(result.error.message ?? 'Payment failed.'); setBusy(false); return; }
    try {
      const { ref } = await api<{ ref: string }>('/api/public/payments/confirm', { method: 'POST', body: { itemId: item.id, paymentIntentId: result.paymentIntent.id } });
      onPaid(ref);
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }

  return (
    <form onSubmit={pay} className="space-y-4">
      <p className="text-xs text-muted">💳 Secured by Stripe{kind === 'deposit' ? ' · Deposit may be refundable if booking is not confirmed.' : ''}</p>
      {kind === 'deposit' && (
        <div>
          <div className="label-caps mb-2">Billing Details</div>
          <AddressElement options={{ mode: 'billing', defaultValues: { name: contact.name } }} />
        </div>
      )}
      <PaymentElement />
      {error && <p className="text-sm text-crimson-bright">{error}</p>}
      <button type="submit" disabled={busy || !stripe} className="flex w-full items-center justify-center gap-2 rounded-field bg-primary-gradient py-3 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Processing…</> : <><CreditCard className="h-4 w-4" /> {kind === 'deposit' ? `Pay Deposit · ${money}` : `Pay ${money}`}</>}
      </button>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Back</button>
    </form>
  );
}
