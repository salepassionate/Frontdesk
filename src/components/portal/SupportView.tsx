'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, Headset, Loader2, Plus } from 'lucide-react';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { TicketThread, type SupportMessage } from '@/components/support/TicketThread';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { PortalHeader, PortalLoading } from './PortalHeader';

type Ticket = { id: string; business_id: string; business_name: string; subject: string; status: string; created_at: string };

/**
 * Portal Support (APP_SPEC F5). The client picks which business the request
 * is for when they have dealt with more than one (a gap in the video).
 */
export function SupportView() {
  const toast = useToast();
  const [data, setData] = useState<{ tickets: Ticket[]; businesses: { id: string; name: string }[] } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [thread, setThread] = useState<{ ticket: Ticket; messages: SupportMessage[] } | null>(null);
  const [creating, setCreating] = useState(false);
  const [subject, setSubject] = useState('');
  const [businessId, setBusinessId] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api('/api/portal/support')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  const loadThread = useCallback(async (id: string) => {
    try { setThread(await api(`/api/portal/support/${id}`)); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (selected) void loadThread(selected); else setThread(null); }, [selected, loadThread]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>('/api/portal/support', { method: 'POST', body: { subject, businessId: businessId || data?.businesses[0]?.id } });
      setSubject(''); setCreating(false);
      await load();
      setSelected(id);
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (!data) return <PortalLoading title="Support" />;
  const date = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className="max-w-5xl">
      <PortalHeader title="Support" subtitle="Get help from the business" onRefresh={() => { void load(); if (selected) void loadThread(selected); }} />
      <div className="grid h-[calc(100vh-200px)] min-h-[480px] overflow-hidden rounded-2xl border border-ink-700 bg-ink-800 md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={cn('flex flex-col border-r border-ink-700', selected && 'hidden md:flex')}>
          <div className="flex items-center justify-between border-b border-ink-700 p-4">
            <span className="font-semibold text-white">My Tickets</span>
            <button onClick={() => setCreating(true)} className="inline-flex items-center gap-1 rounded-lg bg-crimson/15 px-2.5 py-1 text-xs font-semibold text-crimson-bright"><Plus className="h-3.5 w-3.5" /> New</button>
          </div>
          {creating && (
            <form onSubmit={create} className="space-y-2 border-b border-ink-700 p-4">
              <div className="text-sm font-medium text-white">New Support Request</div>
              {data.businesses.length > 1 && (
                <select className="field" value={businessId} onChange={event => setBusinessId(event.target.value)} required aria-label="Business">
                  <option value="">Which business?</option>
                  {data.businesses.map(business => <option key={business.id} value={business.id}>{business.name}</option>)}
                </select>
              )}
              {data.businesses.length === 0 && <p className="text-xs text-orange-300">Book or contact a business first, then you can ask it for help here.</p>}
              <input className="field" value={subject} onChange={event => setSubject(event.target.value)} placeholder="Describe your issue briefly" required minLength={3} autoFocus />
              <div className="flex gap-2">
                <button type="submit" disabled={busy || data.businesses.length === 0} className="inline-flex items-center gap-1 rounded-field bg-primary-gradient px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
                  {busy ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Creating…</> : 'Create'}
                </button>
                <button type="button" onClick={() => setCreating(false)} className="rounded-field px-3 py-1.5 text-sm text-gray-400">Cancel</button>
              </div>
            </form>
          )}
          <ul className="flex-1 overflow-y-auto">
            {data.tickets.length === 0 && <li className="p-6 text-center text-sm text-muted">No tickets yet</li>}
            {data.tickets.map(ticket => (
              <li key={ticket.id}>
                <button onClick={() => setSelected(ticket.id)} className={cn('w-full border-b border-ink-700/60 px-4 py-3 text-left hover:bg-ink-750/50', selected === ticket.id && 'bg-crimson/10')}>
                  <div className="truncate text-sm font-medium text-white">{ticket.subject}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted"><StatusPill status={ticket.status} /> {date(ticket.created_at)}</div>
                  {data.businesses.length > 1 && <div className="mt-0.5 truncate text-[11px] text-gray-500">{ticket.business_name}</div>}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className={cn('flex min-h-0 flex-col', !selected && 'hidden md:flex')}>
          {!thread ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <Headset className="h-10 w-10 text-gray-600" />
              <div className="mt-3 font-medium text-white">Select a ticket</div>
              <div className="text-sm text-muted">or create a new support request</div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-ink-700 p-4">
                <button onClick={() => setSelected(null)} aria-label="Back to tickets" className="rounded-lg p-1 text-gray-400 hover:text-white"><ChevronLeft className="h-5 w-5" /></button>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-white">{thread.ticket.subject}</div>
                  <div className="text-xs text-muted">{thread.ticket.business_name} · Opened {date(thread.ticket.created_at)}</div>
                </div>
                <StatusPill status={thread.ticket.status} />
              </div>
              <TicketThread me="client" messages={thread.messages} closed={thread.ticket.status === 'closed'} placeholder="Type your message... (Enter to send)"
                onSend={async (body, attachment) => {
                  await api(`/api/portal/support/${thread.ticket.id}`, { method: 'POST', body: { body, attachment } });
                  await loadThread(thread.ticket.id);
                }} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
