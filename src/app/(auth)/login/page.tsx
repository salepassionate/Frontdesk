'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Home } from 'lucide-react';
import { AuthSplit } from '@/components/auth/AuthSplit';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { APP_NAME } from '@/constants';

// Business sign-in (docs/APP_SPEC.md B1).
export default function LoginPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      await api('/api/auth/login', { method: 'POST', body: { email: fields.get('email'), password: fields.get('password') } });
      router.replace('/dashboard');
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }

  return (
    <AuthSplit>
      <h2 className="text-2xl font-bold text-white">Welcome back</h2>
      <p className="mt-1 text-sm text-muted">Sign in to your {APP_NAME} account</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <Field label="Email address"><Input name="email" type="email" required autoComplete="email" disabled={busy} /></Field>
        <Field label="Password">
          <div className="relative">
            <Input name="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" disabled={busy} className="pr-10" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
        <Button type="submit" size="lg" loading={busy} className="w-full bg-gradient-to-r from-[#b91c1c] to-crimson-night">
          {!busy && <ArrowRight className="h-4 w-4" />} Sign In
        </Button>
      </form>
      <div className="mt-7 border-t border-ink-700 pt-5">
        <div className="label-caps mb-3">LOOKING FOR:</div>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/portal/login" className="flex items-center justify-center gap-2 rounded-field border border-blue-500/30 bg-blue-500/10 py-2.5 text-sm font-medium text-blue-400 hover:bg-blue-500/20">
            <Home className="h-4 w-4" /> Client Portal
          </Link>
          <Link href="/signup" className="flex items-center justify-center rounded-field border border-crimson/30 bg-crimson/10 py-2.5 text-sm font-medium text-crimson-bright hover:bg-crimson/20">
            Create Account
          </Link>
        </div>
      </div>
    </AuthSplit>
  );
}
