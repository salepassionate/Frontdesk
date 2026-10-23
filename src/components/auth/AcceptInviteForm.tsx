'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

/** Name + password for a new staff account; signs in and opens the dashboard. */
export function AcceptInviteForm({ token, email, fullName }: { token: string; email: string; fullName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (fields.get('password') !== fields.get('confirm')) { setError('Passwords do not match.'); return; }
    setError(''); setBusy(true);
    try {
      await api('/api/invites/accept', { method: 'POST', body: { token, full_name: fields.get('full_name'), password: fields.get('password') } });
      router.replace('/dashboard');
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email address"><Input value={email} readOnly disabled /></Field>
      <Field label="Full name"><Input name="full_name" defaultValue={fullName} required minLength={2} maxLength={120} autoComplete="name" disabled={busy} /></Field>
      <Field label="Password" hint="At least 8 characters.">
        <PasswordInput name="password" required minLength={8} maxLength={128} autoComplete="new-password" disabled={busy} />
      </Field>
      <Field label="Confirm password"><PasswordInput name="confirm" required minLength={8} maxLength={128} autoComplete="new-password" disabled={busy} /></Field>
      {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
      <Button type="submit" size="lg" loading={busy} className="w-full">{!busy && <ArrowRight className="h-4 w-4" />} Join the team</Button>
      <p className="text-center text-xs text-muted">Already have an account? <Link href="/login" className="text-crimson-bright hover:underline">Sign in</Link></p>
    </form>
  );
}
