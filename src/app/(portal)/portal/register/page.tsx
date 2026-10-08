'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { CenteredAuth } from '@/components/auth/CenteredAuth';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Create client account (docs/APP_SPEC.md B4). The video shows a "Check your
// email" step; email confirmation is added with the email phase, so for now the
// new client goes straight to their appointments.
export default function RegisterPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      await api('/api/auth/register', {
        method: 'POST',
        body: { fullName: fields.get('fullName'), email: fields.get('email'), password: fields.get('password') },
      });
      router.replace('/portal/appointments');
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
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
