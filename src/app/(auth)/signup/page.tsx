'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Globe } from 'lucide-react';
import { AuthSplit } from '@/components/auth/AuthSplit';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { TelegramButton } from '@/components/auth/TelegramButton';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { INDUSTRIES, type IndustryId } from '@/constants';
import { IndustryIcon } from '@/components/ui/IndustryIcon';

// Business sign-up — not shown in the video; designed from the narration
// (CLONE_SPEC §8.2): business name, email, password, confirm → pick industry.
// Optionally the business's own website: right after the account exists the
// website import starts and the owner lands on Import Website to review it.
export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [account, setAccount] = useState({ fullName: '', businessName: '', email: '', password: '' });
  const [industry, setIndustry] = useState<IndustryId>('other');
  const [website, setWebsite] = useState('');
  const [ownsWebsite, setOwnsWebsite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (fields.get('password') !== fields.get('confirm')) { setError('Passwords do not match.'); return; }
    setAccount({
      fullName: String(fields.get('fullName')), businessName: String(fields.get('businessName')),
      email: String(fields.get('email')), password: String(fields.get('password')),
    });
    setError(''); setStep(2);
  }

  async function create() {
    const url = website.trim();
    if (url && !ownsWebsite) { setError('Confirm that you own or manage this website, or leave it empty.'); return; }
    setBusy(true); setError('');
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await api('/api/auth/signup', { method: 'POST', body: { ...account, industry, timezone } });
    } catch (issue) { setError(errorMessage(issue)); setBusy(false); return; }
    // Perfume shops get the guided shop setup (/dashboard/setup) first.
    if (!url) { router.replace(industry === 'fragrance' ? '/dashboard/setup' : '/dashboard'); return; }
    // The account exists now; an import that cannot start (e.g. a mistyped
    // address) is retried from the Import page with the address filled in.
    try {
      await api('/api/site-import', { method: 'POST', body: { url, ownerConfirmed: true } });
      router.replace('/dashboard/import');
    } catch (issue) {
      router.replace(`/dashboard/import?url=${encodeURIComponent(url)}&error=${encodeURIComponent(errorMessage(issue))}`);
    }
  }

  return (
    <AuthSplit>
      <div className="label-caps text-brand-bright">STEP {step} OF 2</div>
      <h2 className="mt-1 text-2xl font-bold text-white">{step === 1 ? 'Create your account' : 'What industry are you in?'}</h2>
      <p className="mt-1 text-sm text-muted">{step === 1 ? 'Start free — no card needed.' : 'We tailor services, FAQs and AI agents to your industry.'}</p>
      {step === 1 ? (
        <div className="mt-7 space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <TelegramButton label="Telegram" />
            <GoogleButton label="Google" />
          </div>
          <div className="relative my-4 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-ink-700" /></div>
            <span className="relative bg-ink-850 px-2 text-[11px] uppercase tracking-wider text-muted">Or sign up with email</span>
          </div>
          <form onSubmit={next} className="space-y-4">
            <Field label="Your name"><Input name="fullName" required minLength={2} maxLength={80} autoComplete="name" defaultValue={account.fullName} /></Field>
            <Field label="Business name"><Input name="businessName" required minLength={2} maxLength={80} defaultValue={account.businessName} /></Field>
            <Field label="Email address"><Input name="email" type="email" required autoComplete="email" defaultValue={account.email} /></Field>
            <Field label="Password"><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
            <Field label="Confirm password"><Input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></Field>
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <Button type="submit" size="lg" className="w-full">Continue <ArrowRight className="h-4 w-4" /></Button>
          </form>
        </div>
      ) : (
        <div className="mt-6">
          <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {INDUSTRIES.map(entry => (
              <button key={entry.id} type="button" onClick={() => setIndustry(entry.id)}
                className={cn('flex items-center gap-2 rounded-field border px-3 py-2.5 text-left text-sm transition',
                  industry === entry.id ? 'border-brand bg-brand/15 text-white' : 'border-ink-700 bg-ink-750 text-gray-300 hover:border-ink-500')}>
                <IndustryIcon id={entry.id} className="h-4 w-4 shrink-0" />{entry.label}
              </button>
            ))}
          </div>
          <div className="mt-6 rounded-xl border border-ink-700 bg-ink-850 p-4">
            <Field label={<span className="flex items-center gap-1.5"><Globe className="h-4 w-4 text-brand-bright" /> Your website (optional)</span>}
              hint="We'll read it and set up your listings, photos, FAQs and AI for you — you review everything first.">
              <Input value={website} onChange={event => setWebsite(event.target.value)} placeholder="www.yourcompany.com" inputMode="url" autoComplete="url" />
            </Field>
            {website.trim() && (
              <label className="mt-3 flex items-start gap-2 text-sm text-gray-300">
                <input type="checkbox" checked={ownsWebsite} onChange={event => setOwnsWebsite(event.target.checked)} className="mt-1" />
                I own or manage this website and its content.
              </label>
            )}
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
          <div className="mt-6 flex gap-3">
            <Button variant="secondary" size="lg" onClick={() => setStep(1)} disabled={busy}><ArrowLeft className="h-4 w-4" /> Back</Button>
            <Button size="lg" className="flex-1" loading={busy} onClick={() => void create()}>{website.trim() ? 'Create Account & Import' : 'Create Account'}</Button>
          </div>
        </div>
      )}
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-medium text-brand-bright">Sign in</Link></p>
    </AuthSplit>
  );
}
