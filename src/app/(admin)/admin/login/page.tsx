'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { CenteredAuth } from '@/components/auth/CenteredAuth';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Admin sign-in — only seen in the video's browser history, so designed to match
// the other sign-in pages. Access requires the email to be listed in ADMIN_EMAILS.
export default function AdminLoginPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      await api('/api/auth/login', { method: 'POST', body: { email: fields.get('email'), password: fields.get('password') } });
      const me = await api<{ isAdmin: boolean }>('/api/auth/me');
      if (!me.isAdmin) {
        await api('/api/auth/logout', { method: 'POST' });
        throw new Error('This account does not have admin access.');
      }
      router.replace('/admin/dashboard');
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }

  return (
    <CenteredAuth icon={ShieldCheck} title="Admin Panel" subtitle="Platform control — authorized staff only">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email Address"><Input name="email" type="email" required autoComplete="email" disabled={busy} /></Field>
        <Field label="Password"><PasswordInput name="password" required autoComplete="current-password" disabled={busy} /></Field>
        {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
        <Button type="submit" size="lg" loading={busy} className="w-full">Sign In</Button>
      </form>
    </CenteredAuth>
  );
}
