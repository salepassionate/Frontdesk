'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Home, Lock, Mail } from 'lucide-react';
import { CenteredAuth } from '@/components/auth/CenteredAuth';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Client Portal sign-in (docs/APP_SPEC.md B3). Honors ?redirect=.
function PortalLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState(false);
  // ?error=link comes back from an invalid or expired confirmation link.
  const [error, setError] = useState(() => (params.get('error') === 'link' ? 'That confirmation link is invalid or has expired. Enter your email to get a new confirmation link.' : ''));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      await api('/api/auth/login', { method: 'POST', body: { email: fields.get('email'), password: fields.get('password') } });
      const target = params.get('redirect');
      router.replace(target?.startsWith('/') && !target.startsWith('//') ? target : '/portal/appointments');
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email Address">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input name="email" type="email" required autoComplete="email" disabled={busy} className="pl-10" placeholder="you@example.com"
              value={email} onChange={event => setEmail(event.target.value)} />
          </div>
        </Field>
        <Field label="Password"><PasswordInput name="password" required autoComplete="current-password" disabled={busy} icon={Lock} /></Field>
        {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
        {/confirm|confirmation/i.test(error) && email && (
          <button type="button" disabled={resent} className="text-sm text-crimson-bright hover:underline disabled:text-muted disabled:no-underline"
            onClick={() => void api('/api/auth/resend-verification', { method: 'POST', body: { email } }).then(() => setResent(true))}>
            {resent ? 'If this email has an account, a new link is on its way.' : 'Resend confirmation link'}
          </button>
        )}
        <Button type="submit" size="lg" loading={busy} className="w-full">Sign In</Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">New here? <Link href="/portal/register" className="font-medium text-crimson-bright">Create a client account</Link></p>
      <div className="my-5 flex items-center gap-3 text-[11px] text-muted"><span className="h-px flex-1 bg-ink-700" />OR<span className="h-px flex-1 bg-ink-700" /></div>
      <Link href="/login" className="flex items-center justify-center gap-2 rounded-field border border-ink-600 py-2.5 text-sm text-gray-300 hover:border-ink-500 hover:text-white">
        <Lock className="h-4 w-4" /> Agent / Dashboard Login
      </Link>
    </>
  );
}

export default function PortalLoginPage() {
  return (
    <CenteredAuth icon={Home} title="Client Portal" subtitle="Sign in to manage your appointments">
      <Suspense><PortalLoginForm /></Suspense>
    </CenteredAuth>
  );
}
