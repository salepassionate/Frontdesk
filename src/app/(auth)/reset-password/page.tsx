'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { AuthSplit } from '@/components/auth/AuthSplit';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
      setTimeout(() => router.replace('/dashboard'), 1500);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-crimson-bright">Missing or invalid password reset link.</p>
        <Link href="/forgot-password" className="text-xs text-muted hover:text-white">
          Request a new password reset link →
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-card border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-green-400" />
          <span>Password reset successfully! Redirecting to your dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="New Password">
        <PasswordInput
          name="password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
          disabled={busy}
        />
      </Field>
      <Field label="Confirm New Password">
        <PasswordInput
          name="confirm"
          value={confirm}
          onChange={event => setConfirm(event.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
          disabled={busy}
        />
      </Field>
      {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
      <Button type="submit" size="lg" loading={busy} className="w-full">
        {!busy && <ArrowRight className="h-4 w-4" />} Set New Password
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthSplit>
      <div className="flex items-center gap-2 text-crimson-bright">
        <KeyRound className="h-5 w-5" />
        <span className="label-caps">Security</span>
      </div>
      <h2 className="mt-1 text-2xl font-bold text-white">Create new password</h2>
      <p className="mt-1 text-sm text-muted">Choose a secure password with at least 8 characters.</p>
      <div className="mt-7">
        <Suspense fallback={<div className="py-6 text-sm text-muted">Loading...</div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </AuthSplit>
  );
}
