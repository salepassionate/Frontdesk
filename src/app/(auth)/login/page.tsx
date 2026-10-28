'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, Home } from 'lucide-react';
import { AuthSplit } from '@/components/auth/AuthSplit';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { TelegramButton } from '@/components/auth/TelegramButton';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { BRAND } from '@/constants';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const resetSuccess = searchParams.get('reset');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(urlError || '');

  useEffect(() => {
    if (urlError) setError(urlError);
  }, [urlError]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      await api('/api/auth/login', { method: 'POST', body: { email: fields.get('email'), password: fields.get('password') } });
      router.replace('/dashboard');
    } catch (issue) {
      setError(errorMessage(issue));
      setBusy(false);
    }
  }

  return (
    <div className="mt-7 space-y-4">
      {resetSuccess && (
        <div className="flex items-center gap-2 rounded-card border border-green-500/30 bg-green-500/10 p-3 text-xs text-green-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-green-400" />
          <span>Password reset successful. Please sign in with your new password.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <TelegramButton label="Telegram" />
        <GoogleButton label="Google" />
      </div>

      <div className="relative my-4 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-ink-700" />
        </div>
        <span className="relative bg-ink-850 px-2 text-[11px] uppercase tracking-wider text-muted">
          Or sign in with email
        </span>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <Field label="Email address">
          <Input name="email" type="email" required autoComplete="email" disabled={busy} placeholder="you@company.com" />
        </Field>
        <Field
          label={
            <div className="flex items-center justify-between">
              <span>Password</span>
              <Link href="/forgot-password" className="text-xs text-muted hover:text-crimson-bright">
                Forgot password?
              </Link>
            </div>
          }
        >
          <PasswordInput name="password" required autoComplete="current-password" disabled={busy} />
        </Field>
        {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
        <Button type="submit" size="lg" loading={busy} className="w-full bg-gradient-to-r from-emerald-600 to-emerald-800 hover:from-emerald-500 hover:to-emerald-700 shadow-glow-sm">
          {!busy && <ArrowRight className="h-4 w-4" />} Sign In
        </Button>
      </form>
    </div>
  );
}

// Business sign-in (docs/APP_SPEC.md B1).
export default function LoginPage() {
  return (
    <AuthSplit>
      <h2 className="text-2xl font-bold text-white">Welcome back</h2>
      <p className="mt-1 text-sm text-muted">Sign in to your {BRAND.name} ({BRAND.amharicName}) account</p>
      <Suspense fallback={<div className="py-6 text-sm text-muted">Loading sign-in form...</div>}>
        <LoginForm />
      </Suspense>
      <div className="mt-7 border-t border-ink-700 pt-5">
        <div className="label-caps mb-3">LOOKING FOR:</div>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/portal/login" className="flex items-center justify-center gap-2 rounded-field border border-blue-500/30 bg-blue-500/10 py-2.5 text-sm font-medium text-blue-400 hover:bg-blue-500/20">
            <Home className="h-4 w-4" /> Client Portal
          </Link>
          <Link href="/signup" className="flex items-center justify-center rounded-field border border-emerald-500/30 bg-emerald-500/10 py-2.5 text-sm font-medium text-emerald-400 hover:bg-emerald-500/20">
            Create Account
          </Link>
        </div>
      </div>
    </AuthSplit>
  );
}
