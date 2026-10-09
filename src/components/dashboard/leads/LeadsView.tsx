'use client';

import { useCallback, useEffect, useState } from 'react';
import { Mail, Phone, Search, Trash2, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { IconTile } from '@/components/ui/IconTile';
import { Input, Select } from '@/components/ui/Field';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { cn, initials } from '@/lib/utils';

type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'lost';
type Lead = {
  id: string; name: string; email: string; phone: string; interest: string; notes: string; status: LeadStatus; created_at: string;
};

const FILTERS: { id: LeadStatus | 'all'; label: string; tone: string }[] = [
  { id: 'all', label: 'All', tone: 'text-white' },
  { id: 'new', label: 'New', tone: 'text-blue-400' },
  { id: 'contacted', label: 'Contacted', tone: 'text-orange-400' },
  { id: 'qualified', label: 'Qualified', tone: 'text-purple-400' },
  { id: 'converted', label: 'Converted', tone: 'text-green-400' },
  { id: 'lost', label: 'Lost', tone: 'text-crimson-bright' },
];

/**
 * Leads (APP_SPEC C9). The video only shows the header, filters and empty
 * states; the lead cards with a status select are our design.
 */
export function LeadsView() {
  const toast = useToast();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [filter, setFilter] = useState<LeadStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try { setLeads((await api<{ leads: Lead[] }>('/api/leads')).leads); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function setStatus(lead: Lead, status: LeadStatus) {
    setLeads(list => list?.map(item => (item.id === lead.id ? { ...item, status } : item)) ?? null);
    try { await api(`/api/leads/${lead.id}`, { method: 'PATCH', body: { status } }); toast.success(`Lead marked ${status}`); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  async function remove(lead: Lead) {
    setLeads(list => list?.filter(item => item.id !== lead.id) ?? null);
    try { await api(`/api/leads/${lead.id}`, { method: 'DELETE' }); toast.success('Lead deleted'); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  if (!leads) return <PageSkeleton />;

  const q = search.trim().toLowerCase();
  const visible = leads.filter(lead => (filter === 'all' || lead.status === filter)
    && (!q || `${lead.name} ${lead.email} ${lead.phone} ${lead.interest}`.toLowerCase().includes(q)));
  const count = (id: LeadStatus | 'all') => (id === 'all' ? leads.length : leads.filter(lead => lead.status === id).length);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <IconTile icon={UserPlus} tint="red" size="lg" />
        <div>
          <h2 className="text-lg font-semibold text-white">Leads</h2>
          <p className="text-sm text-muted">AI-captured leads from call conversations</p>
        </div>
        <span className="ml-auto rounded-full border border-ink-600 px-3 py-1 text-xs text-gray-300">{leads.length} total</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map(item => (
          <button key={item.id} onClick={() => setFilter(item.id)}
            className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
              filter === item.id ? 'border-crimson/50 bg-crimson/15 text-white' : `border-ink-700 bg-ink-800 hover:border-ink-600 ${item.tone}`)}>
            {item.label} ({count(item.id)})
          </button>
        ))}
      </div>

      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, email, phone, or interest..." className="pl-9" />
      </label>

      {visible.length === 0 ? (
        <Card>
          {leads.length === 0
            ? <EmptyState icon={UserPlus} title="No leads yet" description="Leads are captured automatically when the AI collects caller info during conversations." />
            : <EmptyState icon={Search} title="No leads match your filters" description="Try adjusting your search or filter." />}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map(lead => (
            <Card key={lead.id} className="group p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-crimson to-crimson-deeper text-xs font-bold text-white">{initials(lead.name || '?')}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">{lead.name || 'Unknown caller'}</span>
                    <StatusPill status={lead.status} />
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                    {lead.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{lead.phone}</span>}
                    {lead.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{lead.email}</span>}
                  </div>
                </div>
                <button onClick={() => void remove(lead)} aria-label={`Delete lead ${lead.name}`}
                  className="rounded-lg p-1.5 text-gray-500 opacity-0 transition hover:bg-crimson/10 hover:text-crimson-bright group-hover:opacity-100 focus:opacity-100">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {lead.interest && <p className="mt-3 text-sm text-gray-200"><span className="text-gray-500">Interest: </span>{lead.interest}</p>}
              {lead.notes && lead.notes !== lead.interest && <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-gray-400">{lead.notes}</p>}
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-xs text-gray-500">{timeAgo(lead.created_at)}</span>
                <Select value={lead.status} onChange={event => void setStatus(lead, event.target.value as LeadStatus)}
                  className="h-8 w-36 px-2 text-xs" aria-label="Lead status">
                  {FILTERS.slice(1).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </Select>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
