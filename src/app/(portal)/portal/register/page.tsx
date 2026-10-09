'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { CenteredAuth } from '@/components/auth/CenteredAuth';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Create client account (docs/APP_SPEC.md B4), then "Check your email": the
// confirmation link signs the client in and opens their appointments.
export default function RegisterPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [resent, setResent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      const { email } = await api<{ email: string }>('/api/auth/register', {
        method: 'POST',
        body: { fullName: fields.get('fullName'), email: fields.get('email'), password: fields.get('password') },
      });
      setSentTo(email);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (sentTo) {
    return (
      <CenteredAuth icon={CheckCircle2} title="Check your email" subtitle="One more step to open your client dashboard">
        <p className="text-center text-sm text-gray-300">
          We sent a confirmation link to <b className="text-white">{sentTo}</b>. Click the link to activate your account and access your client dashboard.
        </p>
        <div className="mt-5 rounded-xl border border-ink-700 bg-ink-850 p-4">
          <div className="label-caps mb-3">What to expect</div>
          <ol className="space-y-2 text-sm text-gray-300">
            {['Check your inbox (and spam folder)', 'Click the "Confirm your email" link', "You'll be taken directly to your appointments dashboard"].map((step, index) => (
              <li key={step} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-crimson/20 text-xs font-bold text-crimson-bright">{index + 1}</span>{step}
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-5 flex items-center justify-between text-sm">
          <Link href="/portal/login" className="font-medium text-crimson-bright">Back to login</Link>
          <button type="button" disabled={resent} className="text-muted hover:text-white disabled:opacity-60"
            onClick={() => void api('/api/auth/resend-verification', { method: 'POST', body: { email: sentTo } }).then(() => setResent(true))}>
            {resent ? 'Link sent again' : 'Resend link'}
          </button>
        </div>
      </CenteredAuth>
    );
  }

  return (
    <CenteredAuth icon={UserPlus} title="Create your account" subtitle="Access your appointments & bookings">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full Name"><Input name="fullName" required minLength={2} maxLength={80} placeholder="Jane Smith" disabled={busy} /></Field>
        <Field label="Email Address"><Input name="email" type="email" required autoComplete="email" placeholder="you@example.com" disabled={busy} /></Field>
        <Field label="Password" hint="At least 8 characters."><PasswordInput name="password" required minLength={8} autoComplete="new-password" disabled={busy} /></Field>
        {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
        <Button type="submit" size="lg" loading={busy} className="w-full">Create Account</Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">Already have an account? <Link href="/portal/login" className="font-medium text-crimson-bright">Sign in</Link></p>
    </CenteredAuth>
  );
}
