'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { AddressElement, Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { ArrowLeft, CreditCard, Loader2 } from 'lucide-react';

/**
 * Stripe Payment Element for a PaymentIntent created on the business's own
 * Stripe account. Calls onPaid with the PaymentIntent id once the card is
 * charged; the caller then asks the server to verify and record it.
 */
export function StripeCheckout({ clientSecret, publishableKey, payLabel, note, billingName, receiptEmail, onPaid, onBack }: {
  clientSecret: string; publishableKey: string; payLabel: string; note?: string; billingName?: string;
  receiptEmail?: string; onPaid: (paymentIntentId: string) => Promise<void>; onBack?: () => void;
}) {
  const stripePromise = useMemo(() => loadStripe(publishableKey), [publishableKey]);
  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'night', variables: { colorPrimary: '#dc2626' } } }}>
      <CheckoutForm payLabel={payLabel} note={note} billingName={billingName} receiptEmail={receiptEmail} onPaid={onPaid} onBack={onBack} />
    </Elements>
  );
}

function CheckoutForm({ payLabel, note, billingName, receiptEmail, onPaid, onBack }: {
  payLabel: string; note?: string; billingName?: string; receiptEmail?: string;
  onPaid: (paymentIntentId: string) => Promise<void>; onBack?: () => void;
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
      confirmParams: { return_url: window.location.href, ...(receiptEmail ? { receipt_email: receiptEmail } : {}) },
    });
    if (result.error) { setError(result.error.message ?? 'Payment failed.'); setBusy(false); return; }
    try { await onPaid(result.paymentIntent.id); }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Payment could not be recorded.'); setBusy(false); }
  }

  return (
    <form onSubmit={pay} className="space-y-4">
      {note && <p className="text-xs text-muted">{note}</p>}
      <div>
        <div className="label-caps mb-2">Billing Details</div>
        <AddressElement options={{ mode: 'billing', defaultValues: { name: billingName ?? '' } }} />
      </div>
      <PaymentElement />
      {error && <p className="text-sm text-crimson-bright">{error}</p>}
      <button type="submit" disabled={busy || !stripe} className="flex w-full items-center justify-center gap-2 rounded-field bg-primary-gradient py-3 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Processing…</> : <><CreditCard className="h-4 w-4" /> {payLabel}</>}
      </button>
      {onBack && <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Back</button>}
    </form>
  );
}
