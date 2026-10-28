'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { AuthSplit } from '@/components/auth/AuthSplit';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { APP_NAME } from '@/constants';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthSplit>
      <h2 className="text-2xl font-bold text-white">Reset your password</h2>
      <p className="mt-1 text-sm text-muted">
        {sent
          ? 'Check your inbox for a password reset link'
          : `Enter your email to receive a password reset link for ${APP_NAME}`}
      </p>

      {sent ? (
        <div className="mt-7 space-y-4">
          <div className="flex items-start gap-3 rounded-card border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
            <div>
              <p className="font-semibold text-white">Reset link sent</p>
              <p className="mt-1 text-xs text-green-200/80">
                If an account exists for <span className="font-mono text-white">{email}</span>, you will receive an email shortly with instructions.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-2 rounded-field border border-ink-600 bg-ink-800 py-2.5 text-sm font-medium text-white transition hover:bg-ink-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-7 space-y-4">
          <Field label="Email address">
            <Input
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
              autoComplete="email"
              placeholder="you@yourcompany.com"
              disabled={busy}
            />
          </Field>
          {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
          <Button type="submit" size="lg" loading={busy} className="w-full">
            {!busy && <ArrowRight className="h-4 w-4" />} Send Reset Link
          </Button>
          <div className="pt-2 text-center">
            <Link href="/login" className="text-xs text-muted hover:text-white">
              Remember your password? Sign in
            </Link>
          </div>
        </form>
      )}
    </AuthSplit>
  );
}
