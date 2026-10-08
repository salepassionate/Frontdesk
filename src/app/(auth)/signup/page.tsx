'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AuthSplit } from '@/components/auth/AuthSplit';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { INDUSTRIES, type IndustryId } from '@/constants';

// Business sign-up — not shown in the video; designed from the narration
// (CLONE_SPEC §8.2): business name, email, password, confirm → pick industry.
export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [account, setAccount] = useState({ businessName: '', email: '', password: '' });
  const [industry, setIndustry] = useState<IndustryId>('other');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (fields.get('password') !== fields.get('confirm')) { setError('Passwords do not match.'); return; }
    setAccount({ businessName: String(fields.get('businessName')), email: String(fields.get('email')), password: String(fields.get('password')) });
    setError(''); setStep(2);
  }

  async function create() {
    setBusy(true); setError('');
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await api('/api/auth/signup', { method: 'POST', body: { ...account, industry, timezone } });
      router.replace('/dashboard');
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }

  return (
    <AuthSplit>
      <div className="label-caps text-crimson-bright">STEP {step} OF 2</div>
      <h2 className="mt-1 text-2xl font-bold text-white">{step === 1 ? 'Create your account' : 'What industry are you in?'}</h2>
      <p className="mt-1 text-sm text-muted">{step === 1 ? 'Start free — no card needed.' : 'We tailor services, FAQs and AI agents to your industry.'}</p>
      {step === 1 ? (
        <form onSubmit={next} className="mt-7 space-y-4">
          <Field label="Business name"><Input name="businessName" required minLength={2} maxLength={80} defaultValue={account.businessName} /></Field>
          <Field label="Email address"><Input name="email" type="email" required autoComplete="email" defaultValue={account.email} /></Field>
          <Field label="Password"><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <Field label="Confirm password"><Input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></Field>
          {error && <p role="alert" className="text-sm text-crimson-bright">{error}</p>}
          <Button type="submit" size="lg" className="w-full">Continue <ArrowRight className="h-4 w-4" /></Button>
        </form>
      ) : (
        <div className="mt-6">
          <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {INDUSTRIES.map(entry => (
              <button key={entry.id} type="button" onClick={() => setIndustry(entry.id)}
                className={cn('flex items-center gap-2 rounded-field border px-3 py-2.5 text-left text-sm transition',
                  industry === entry.id ? 'border-crimson bg-crimson/15 text-white' : 'border-ink-700 bg-ink-750 text-gray-300 hover:border-ink-500')}>
                <span>{entry.emoji}</span>{entry.label}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-crimson-bright">{error}</p>}
          <div className="mt-6 flex gap-3">
            <Button variant="secondary" size="lg" onClick={() => setStep(1)} disabled={busy}><ArrowLeft className="h-4 w-4" /> Back</Button>
            <Button size="lg" className="flex-1" loading={busy} onClick={() => void create()}>Create Account</Button>
          </div>
        </div>
      )}
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-medium text-crimson-bright">Sign in</Link></p>
    </AuthSplit>
  );
}
