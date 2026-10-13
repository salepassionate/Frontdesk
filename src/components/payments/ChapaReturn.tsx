'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

type Result = { status: 'paid' | 'pending' | 'failed'; kind: 'deposit' | 'purchase' | 'appointment' | 'plan' | 'website'; returnPath: string; txRef: string };

const PAID: Record<Result['kind'], { title: string; body: string; action: string }> = {
  deposit: { title: 'Booking Confirmed!', body: 'Deposit paid. Check your email for details. The business will be in touch within 1–2 business days.', action: 'View My Bookings' },
  purchase: { title: 'Order Confirmed!', body: 'Payment received. Check your email for your order details and tracking updates.', action: 'View My Purchases' },
  appointment: { title: 'Payment Received!', body: 'Thank you — the business has been notified and a receipt is on its way.', action: 'View My Appointments' },
  plan: { title: 'Plan Activated!', body: 'Your new plan and limits are active for the next 30 days.', action: 'Back to Plan & Billing' },
  website: { title: 'Website Published!', body: 'Your website subscription is active and the site is live.', action: 'Back to Website Builder' },
};

// Chapa can take a few seconds to mark a payment successful.
const RETRIES = 5;
const RETRY_MS = 3000;

/** Verifies the returning Chapa payment with the server and shows the outcome. */
export function ChapaReturn({ txRef }: { txRef: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function check(attempt: number) {
      try {
        const next = await api<Result>('/api/payments/chapa/verify', { method: 'POST', body: { txRef } });
        if (cancelled) return;
        if (next.status === 'pending' && attempt < RETRIES) { setTimeout(() => void check(attempt + 1), RETRY_MS); return; }
        setResult(next);
      } catch (issue) { if (!cancelled) setError(errorMessage(issue)); }
    }
    void check(1);
    return () => { cancelled = true; };
  }, [txRef]);

  const card = 'flex w-full max-w-md flex-col items-center rounded-2xl border border-ink-700 bg-ink-800 p-8 text-center shadow-2xl';
  if (error) {
    return (
      <div className={card}>
        <AlertTriangle className="h-14 w-14 text-amber-400" />
        <h1 className="mt-3 text-xl font-bold text-white">We couldn&apos;t check this payment</h1>
        <p className="mt-1 text-sm text-gray-300">{error}</p>
        <Link href="/" className="mt-6 rounded-field bg-ink-700 px-6 py-2.5 text-sm font-medium text-white">Home</Link>
      </div>
    );
  }
  if (!result) {
    return (
      <div className={card}>
        <Loader2 className="h-12 w-12 animate-spin text-crimson-bright" />
        <h1 className="mt-3 text-xl font-bold text-white">Confirming your payment…</h1>
        <p className="mt-1 text-sm text-muted">Checking with Chapa. This takes a few seconds.</p>
      </div>
    );
  }
  const paid = result.status === 'paid';
  const copy = PAID[result.kind];
  return (
    <div className={card}>
      {paid ? <CheckCircle2 className="h-14 w-14 text-green-400" /> : <AlertTriangle className="h-14 w-14 text-amber-400" />}
      <h1 className="mt-3 text-xl font-bold text-white">{paid ? copy.title : 'Payment not completed'}</h1>
      <p className="mt-1 text-sm text-gray-300">
        {paid ? copy.body : result.status === 'failed' ? 'Chapa declined or cancelled this payment. Nothing was charged.'
          : 'Chapa has not confirmed this payment. If you paid, refresh this page in a minute; otherwise go back and try again.'}
      </p>
      <div className="mt-2 font-mono text-xs text-gray-500">Ref: {result.txRef}</div>
      <Link href={result.returnPath} className="mt-6 rounded-field bg-primary-gradient px-6 py-2.5 text-sm font-semibold text-white">{paid ? copy.action : 'Go back'}</Link>
    </div>
  );
}
