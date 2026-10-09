'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Headset, LifeBuoy } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSkeleton } from '@/components/ui/Feedback';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { TicketThread, type SupportMessage } from '@/components/support/TicketThread';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

type Ticket = { id: string; business_name: string; client_name: string; client_email: string; subject: string; status: string; created_at: string };

const STATUSES: { id: string; label: string }[] = [
  { id: 'open', label: 'Open' }, { id: 'in_progress', label: 'In Progress' }, { id: 'resolved', label: 'Resolved' }, { id: 'closed', label: 'Closed' },
];
const TONE: Record<string, 'red' | 'amber' | 'green' | 'gray'> = { open: 'red', in_progress: 'amber', resolved: 'green', closed: 'gray' };

/** Dashboard Support (APP_SPEC C21): client tickets, replies (emailed), status. */
export function SupportView() {
  const toast = useToast();
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [thread, setThread] = useState<{ ticket: Ticket; messages: SupportMessage[] } | null>(null);

  const load = useCallback(async () => {
    try { setTickets((await api<{ tickets: Ticket[] }>('/api/support')).tickets); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  const loadThread = useCallback(async (id: string) => {
    try { setThread(await api(`/api/support/${id}`)); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (selected) void loadThread(selected); }, [selected, loadThread]);

  async function setStatus(status: string) {
    if (!thread) return;
    try {
      await api(`/api/support/${thread.ticket.id}`, { method: 'PATCH', body: { status } });
      await Promise.all([loadThread(thread.ticket.id), load()]);
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  if (!tickets) return <PageSkeleton />;
  const date = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });

  return (
    <Card className="flex h-[calc(100vh-140px)] min-h-[520px] flex-col">
      <CardHeader icon={LifeBuoy} title="Support Tickets" subtitle="Client support requests — reply to help them" className="pb-4" />
      <div className="grid min-h-0 flex-1 border-t border-ink-700 md:grid-cols-[320px_minmax(0,1fr)]">
        <ul className="overflow-y-auto border-r border-ink-700">
          {tickets.length === 0 && <li className="p-6 text-center text-sm text-muted">No support tickets yet</li>}
          {tickets.map(ticket => (
            <li key={ticket.id}>
              <button onClick={() => setSelected(ticket.id)} className={cn('w-full border-b border-ink-700/60 px-4 py-3 text-left hover:bg-ink-750/50', selected === ticket.id && 'bg-crimson/10')}>
                <div className="truncate text-sm font-medium text-white">{ticket.subject}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  <span className="truncate">{ticket.client_name || 'Client'}</span>
                  <StatusPill tone={TONE[ticket.status]}>{STATUSES.find(status => status.id === ticket.status)?.label}</StatusPill>
                  <span className="ml-auto">{date(ticket.created_at)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
        <section className="flex min-h-0 flex-col">
          {!thread ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <Headset className="h-10 w-10 text-gray-600" />
              <div className="mt-3 font-medium text-white">Select a ticket</div>
              <div className="text-sm text-muted">Choose a client request from the left</div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 border-b border-ink-700 p-4">
                <div className="min-w-[200px] flex-1">
                  <div className="truncate font-semibold text-white">{thread.ticket.subject}</div>
                  <div className="text-xs text-muted">{thread.ticket.client_name || thread.ticket.client_email} · {thread.ticket.business_name} · Opened {date(thread.ticket.created_at)}</div>
                </div>
                <div role="radiogroup" aria-label="Ticket status" className="inline-flex rounded-xl border border-ink-700 bg-ink-850 p-1">
                  {STATUSES.map(status => (
                    <button key={status.id} role="radio" aria-checked={thread.ticket.status === status.id} onClick={() => void setStatus(status.id)}
                      className={cn('rounded-lg px-3 py-1.5 text-xs font-medium', thread.ticket.status === status.id ? 'bg-crimson/15 text-white ring-1 ring-crimson/40' : 'text-gray-400 hover:text-white')}>
                      {status.label}
                    </button>
                  ))}
                </div>
              </div>
              <TicketThread me="staff" messages={thread.messages} closed={thread.ticket.status === 'closed'} placeholder="Type your reply... (Enter to send)"
                onSend={async body => {
                  await api(`/api/support/${thread.ticket.id}`, { method: 'POST', body: { body } });
                  toast.success('Reply sent', thread.ticket.client_email ? `Email sent to ${thread.ticket.client_email}` : undefined);
                  await loadThread(thread.ticket.id);
                  router.refresh();
                }} />
            </>
          )}
        </section>
      </div>
    </Card>
  );
}
