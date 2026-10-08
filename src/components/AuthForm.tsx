'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, AudioLines, LockKeyhole } from 'lucide-react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

export default function AuthForm({ mode }: { mode: 'login' | 'signup' | 'recovery' }) {
  const router = useRouter();
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // Local accounts have no outgoing email, so password resets are not available yet.
  const resetUnavailable = forgot || mode === 'recovery';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setMessage(''); setBusy(true);
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    try {
      await api(mode === 'signup' ? '/api/auth/signup' : '/api/auth/login', { method: 'POST', body: { email, password } });
      router.replace('/dashboard');
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  const title = forgot ? 'Reset your password' : mode === 'signup' ? 'Create your workspace' : mode === 'recovery' ? 'Choose a new password' : 'Welcome back';
  return <main className="auth-page">
    <Link href="/" className="brand"><span className="brand-icon"><AudioLines size={23} /></span>frontdesk<span className="brand-dot">.</span></Link>
    <section className="auth-form">
      <span className="auth-symbol"><LockKeyhole size={24} /></span>
      <h1>{title}</h1>
      <p className="muted">Your business, in good order.</p>
      {resetUnavailable && <div className="notice">Password reset by email is not available in the local version yet.</div>}
      {!resetUnavailable && <form onSubmit={submit}>
        <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="you@business.com" /></label>
        <label>Password<input type="password" name="password" required minLength={mode === 'login' ? 1 : 12} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        {mode === 'signup' && <p className="field-note">At least 12 characters.</p>}
        {error && <p className="error-message" role="alert">{error}</p>}
        {message && <p className="success-message" role="status">{message}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}<ArrowRight size={16} /></button>
      </form>}
      {mode === 'login' && <button className="text-button" onClick={() => { setForgot(!forgot); setError(''); setMessage(''); }}>{forgot ? 'Back to sign in' : 'Forgot password?'}</button>}
      <div className="auth-footer">{mode === 'signup' ? 'Already have an account? ' : 'New to Frontdesk? '}<Link href={mode === 'signup' ? '/login' : '/signup'}>{mode === 'signup' ? 'Sign in' : 'Create account'}</Link></div>
    </section>
    <Link className="back-link" href="/demo"><ArrowLeft size={15} /> Open demo workspace</Link>
  </main>;
}