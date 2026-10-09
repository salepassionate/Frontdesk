'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronRight, MessageSquare, Search } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatDuration, formatInZone, timeAgo } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';

type Call = {
  id: string; caller_name: string; caller_phone: string; caller_email: string; source: string; status: string;
  sentiment: string | null; booked: boolean; duration_seconds: number | null; started_at: string; agent_name: string | null;
};
type Message = { id: string; role: 'user' | 'assistant'; content: string };

const STATUSES = ['active', 'completed', 'in_progress', 'failed'];

/** Call Log (APP_SPEC C8): every voice call and form booking, with transcripts. */
export function CallLogView() {
  const toast = useToast();
  const [calls, setCalls] = useState<Call[] | null>(null);
  const [timezone, setTimezone] = useState('UTC');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<Call | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ conversations: Call[]; timezone: string }>('/api/conversations');
      setCalls(data.conversations);
      setTimezone(data.timezone);
    }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!calls) return <PageSkeleton />;

  const q = search.trim().toLowerCase();
  const visible = calls.filter(call => (!status || call.status === status)
    && (!q || `${call.caller_name} ${call.caller_phone} ${call.caller_email}`.toLowerCase().includes(q)));

  return (
    <Card className="pb-2">
      <CardHeader icon={MessageSquare} title="Call Log" subtitle={`${calls.length} total calls · click any row to view transcript`} />
      <div className="flex flex-col gap-3 px-5 pt-4 sm:flex-row">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, phone or email..." className="pl-9" />
        </label>
        <Select value={status} onChange={event => setStatus(event.target.value)} className="sm:w-44" aria-label="Status filter">
          <option value="">All Statuses</option>
          {STATUSES.map(option => <option key={option} value={option}>{option[0].toUpperCase() + option.slice(1).replace('_', ' ')}</option>)}
        </Select>
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={MessageSquare} title={calls.length ? 'No calls match your filters' : 'No calls yet'}
          description={calls.length ? 'Try adjusting your search or filter.' : 'Calls with your AI agent and widget bookings appear here.'} />
      ) : (
        <Table className="mt-4">
          <thead>
            <tr><Th>Client</Th><Th>Status</Th><Th>Duration</Th><Th>Sentiment</Th><Th>Booking</Th><Th>Started</Th><Th /></tr>
          </thead>
          <tbody>
            {visible.map(call => (
              <Tr key={call.id} onClick={() => setOpen(call)} className="cursor-pointer">
                <Td>
                  <div className="font-medium text-white">{call.caller_name || 'Unknown'}</div>
                  <div className="text-xs text-muted">{call.caller_phone || '—'}</div>
                </Td>
                <Td><StatusPill status={call.status} dot /></Td>
                <Td>{formatDuration(call.duration_seconds)}</Td>
                <Td>{call.sentiment ? <StatusPill status={call.sentiment} dot /> : '—'}</Td>
                <Td>{call.booked ? <span className="inline-flex items-center gap-1 text-xs font-medium text-green-400"><Check className="h-3.5 w-3.5" /> Booked</span> : '—'}</Td>
                <Td className="whitespace-nowrap text-xs">{timeAgo(call.started_at)}</Td>
                <Td className="w-8"><ChevronRight className="h-4 w-4 text-gray-500" /></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {open && <CallDetails call={open} timezone={timezone} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function CallDetails({ call, timezone, onClose }: { call: Call; timezone: string; onClose: () => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<{ messages: Message[] }>(`/api/conversations/${call.id}`).then(data => setMessages(data.messages)).catch(issue => setError(errorMessage(issue)));
  }, [call.id]);

  const started = formatInZone(call.started_at, timezone, { dateStyle: 'medium', timeStyle: 'short' });
  const caller = call.caller_name || 'Unknown caller';
  const known = Boolean(call.caller_name || call.caller_phone || call.caller_email);

  return (
    <Modal open onClose={onClose} size="lg" title="Call Details"
      subtitle={`${started} · ${caller} · ${call.duration_seconds != null ? formatDuration(call.duration_seconds) : 'Duration unknown'}`}>
      {known && (
        <div className="mb-5 grid grid-cols-2 gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4 sm:grid-cols-4">
          {[['Caller', call.caller_name], ['Phone', call.caller_phone], ['Email', call.caller_email], ['Sentiment', call.sentiment ?? '']].map(([label, value]) => (
            <div key={label}>
              <div className="text-[11px] uppercase tracking-wide text-gray-500">{label}</div>
              <div className={`mt-0.5 truncate text-sm text-gray-100 ${label === 'Sentiment' ? 'capitalize' : ''}`} title={value}>{value || '—'}</div>
            </div>
          ))}
        </div>
      )}
      <h3 className="label-caps mb-3">Transcript</h3>
      {error ? <p className="text-sm text-crimson-bright">{error}</p>
        : !messages ? <p className="text-sm text-muted">Loading transcript...</p>
          : messages.length === 0 ? <p className="text-sm text-muted">No transcript available for this call</p>
            : (
              <div className="space-y-3">
                {messages.map(message => message.role === 'assistant' ? (
                  <div key={message.id} className="flex items-end gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-crimson text-[10px] font-bold text-white">AI</span>
                    <div className="max-w-[80%] rounded-2xl rounded-bl-sm bg-crimson-night/70 px-3.5 py-2 text-sm text-gray-100">{message.content}</div>
                  </div>
                ) : (
                  <div key={message.id} className="flex items-end justify-end gap-2">
                    <div className="max-w-[80%] px-1 py-2 text-right text-sm text-gray-200">{message.content}</div>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-700 text-[10px] font-bold text-gray-300">C</span>
                  </div>
                ))}
              </div>
            )}
      {call.agent_name && <p className="mt-5 text-xs text-muted">Answered by {call.agent_name}</p>}
    </Modal>
  );
}
