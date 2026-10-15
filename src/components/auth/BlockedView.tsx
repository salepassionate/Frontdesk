'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Loader2, LogOut, Paperclip, ShieldAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { APP_NAME } from '@/constants';

type Doc = { url: string; name: string; size: number | null };
type Appeal = { id: string; message: string; documents: Doc[]; status: string; admin_response: string; reviewed_at: string | null; created_at: string };
type Data = { email: string; message: string; since: string | null; appeals: Appeal[] };

const LABEL: Record<string, string> = { pending: 'Pending review', approved: 'Approved', denied: 'Denied', info_requested: 'Information requested' };
const TONE: Record<string, 'amber' | 'green' | 'red' | 'blue'> = { pending: 'amber', approved: 'green', denied: 'red', info_requested: 'blue' };

/** The suspended account's view: why, past appeals, and a new appeal with documents. */
export function BlockedView() {
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<Data | null>(null);
  const [message, setMessage] = useState('');
  const [docs, setDocs] = useState<Doc[]>([]);
  const [busy, setBusy] = useState<'upload' | 'send' | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/appeals')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function attach(file: File | undefined) {
    if (!file) return;
    setBusy('upload');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/appeals/uploads', { method: 'POST', body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? 'Upload failed.');
      setDocs(current => [...current, result].slice(0, 5));
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); if (input.current) input.current.value = ''; }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy('send');
    try {
      await api('/api/appeals', { method: 'POST', body: { message, documents: docs } });
      toast.success('Appeal submitted', 'An admin will review it and email you.');
      setMessage(''); setDocs([]);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); }
  }

  async function signOut() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/');
  }

  const pending = data?.appeals.some(appeal => appeal.status === 'pending');

  return (
    <main className="flex min-h-screen items-start justify-center bg-ink-900 px-4 py-12">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-crimson/15 text-crimson-bright"><ShieldAlert className="h-7 w-7" /></span>
          <h1 className="mt-4 text-2xl font-bold text-white">Account Suspended</h1>
          <p className="mt-1 text-sm text-muted">{data?.email}{data?.since && ` · since ${new Date(data.since).toLocaleDateString('en-US', { dateStyle: 'medium' })}`}</p>
        </div>

        <section className="rounded-2xl border border-crimson/30 bg-crimson/5 p-5">
          <div className="label-caps mb-2">Message from the {APP_NAME} team</div>
          <p className="whitespace-pre-wrap text-sm text-gray-200">{data ? data.message || 'Your account has been suspended.' : 'Loading…'}</p>
          <p className="mt-3 text-xs text-muted">While suspended, your business, AI agents, catalog, widgets and website are offline.</p>
        </section>

        {data && data.appeals.length > 0 && (
          <section className="space-y-3">
            <div className="label-caps">Your appeals</div>
            {data.appeals.map(appeal => (
              <div key={appeal.id} className="rounded-2xl border border-ink-700 bg-ink-800 p-4">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill tone={TONE[appeal.status]}>{LABEL[appeal.status]}</StatusPill>
                  <span className="text-xs text-muted">{new Date(appeal.created_at).toLocaleDateString('en-US', { dateStyle: 'medium' })}</span>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-gray-300">{appeal.message}</p>
                {appeal.admin_response && <p className="mt-2 rounded-lg bg-ink-850 p-3 text-sm text-gray-200"><span className="label-caps mr-1">Admin:</span>{appeal.admin_response}</p>}
              </div>
            ))}
          </section>
        )}

        {data && !pending && (
          <form onSubmit={submit} className="space-y-3 rounded-2xl border border-ink-700 bg-ink-800 p-5">
            <div className="font-semibold text-white">Submit an appeal</div>
            <p className="text-sm text-muted">Explain why your account should be restored. You can attach up to 5 documents (images or PDF, 5 MB each).</p>
            <textarea className="field min-h-[130px]" required minLength={10} value={message} onChange={event => setMessage(event.target.value)} placeholder="Tell us what happened…" aria-label="Appeal message" />
            {docs.map((doc, index) => (
              <div key={doc.url} className="flex items-center gap-2 rounded-lg bg-ink-850 px-3 py-2 text-xs text-gray-300">
                <FileText className="h-4 w-4" /><span className="truncate">{doc.name}</span>
                <button type="button" onClick={() => setDocs(docs.filter((_, at) => at !== index))} aria-label={`Remove ${doc.name}`} className="ml-auto text-gray-500 hover:text-white"><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" disabled={busy !== null || docs.length >= 5} onClick={() => input.current?.click()}>
                {busy === 'upload' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />} Attach document
              </Button>
              <Button type="submit" loading={busy === 'send'} className="ml-auto">Submit Appeal</Button>
            </div>
            <input ref={input} type="file" accept="image/*,application/pdf" hidden onChange={event => void attach(event.target.files?.[0])} />
          </form>
        )}
        {pending && <p className="text-center text-sm text-amber-300">Your appeal is waiting for review — you&apos;ll get an email when an admin decides.</p>}

        <button onClick={() => void signOut()} className="mx-auto flex items-center gap-1.5 text-sm text-gray-400 hover:text-white"><LogOut className="h-4 w-4" /> Sign Out</button>
      </div>
    </main>
  );
}
