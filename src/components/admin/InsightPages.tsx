'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CheckCircle2, FileText, Scale, Settings, ShieldCheck, TrendingUp, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { AdminHeader, Loading, Pills, SearchBox, day, matches, useAdmin } from './AdminKit';
import { SystemAiSettings } from './SystemAiSettings';

type Analytics = {
  signups: { label: string; value: number }[]; callVolume: { label: string; value: number }[];
  plans: { plan: string; count: number }[]; top: { name: string; count: number }[];
  sentiment: { sentiment: string; count: number }[]; totals: { businesses: number; calls: number };
};

function Trend({ title, data, color, total }: { title: string; data: { label: string; value: number }[]; color: string; total: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between"><div><div className="font-semibold text-white">{title}</div><div className="text-xs text-muted">Last 30 days</div></div>
        <span className="flex items-center gap-1 text-xs text-green-400"><TrendingUp className="h-3.5 w-3.5" /> {total}</span></div>
      <div className="mt-4 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <XAxis dataKey="label" tick={{ fill: '#6b7280', fontSize: 10 }} interval={6} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fill: '#6b7280', fontSize: 10 }} width={24} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#16161b', border: '1px solid #2a2a33', borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/** G10 Analytics. */
export function AdminAnalytics() {
  const [data] = useAdmin<Analytics>('analytics');
  if (!data) return <Loading />;
  const totalPlans = data.plans.reduce((sum, row) => sum + row.count, 0) || 1;
  const sentiment = (name: string) => data.sentiment.find(row => row.sentiment === name)?.count ?? 0;
  return (
    <div className="space-y-5">
      <AdminHeader icon={BarChart3} title="Analytics" subtitle="Platform-wide trends and insights" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Trend title="New Signups" data={data.signups} color="#dc2626" total={`Total ${data.totals.businesses} businesses`} />
        <Trend title="Call Volume" data={data.callVolume} color="#3b82f6" total={`Total ${data.totals.calls} calls`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5"><div className="font-semibold text-white">Plan Distribution</div><div className="text-xs text-muted">Subscriptions by plan tier</div>
          <div className="mt-4 space-y-3">{['free', 'pro', 'business'].map(plan => {
            const count = data.plans.find(row => row.plan === plan)?.count ?? 0;
            return (<div key={plan}><div className="flex justify-between text-sm capitalize text-gray-300"><span>{plan}</span><span>{count}</span></div>
              <div className="mt-1 h-2 rounded-full bg-ink-700"><div className="h-full rounded-full bg-crimson" style={{ width: `${(count / totalPlans) * 100}%` }} /></div></div>);
          })}</div>
        </Card>
        <Card className="p-5"><div className="font-semibold text-white">Top 5 Businesses</div><div className="text-xs text-muted">By appointment count</div>
          <ol className="mt-4 space-y-2">{data.top.map((row, index) => (
            <li key={row.name} className="flex items-center gap-3 text-sm"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-700 text-xs text-gray-300">{index + 1}</span>
              <span className="flex-1 truncate text-gray-200">{row.name}</span><span className="font-semibold text-white">{row.count}</span></li>
          ))}</ol>
        </Card>
        <Card className="p-5"><div className="font-semibold text-white">Call Sentiment</div><div className="text-xs text-muted">Overall breakdown across all conversations</div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[['Positive', 'positive', 'text-green-400'], ['Neutral', 'neutral', 'text-gray-300'], ['Negative', 'negative', 'text-crimson-bright']].map(([label, key, tone]) => (
              <div key={key} className="rounded-xl bg-ink-850 p-3"><div className={`text-2xl font-bold ${tone}`}>{sentiment(key)}</div><div className="text-xs text-muted">{label}</div></div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

type Appeal = {
  id: string; message: string; documents: { url: string; name: string }[]; status: string; admin_response: string; reviewed_at: string | null;
  created_at: string; user_id: string; email: string; user_message: string | null; internal_reason: string | null;
};
type AppealFilter = 'pending' | 'all' | 'approved' | 'denied' | 'info_requested';

/** G11 Appeals — row detail and decisions are our design. */
export function AdminAppeals() {
  const toast = useToast();
  const [data, load] = useAdmin<{ appeals: Appeal[] }>('appeals');
  const [filter, setFilter] = useState<AppealFilter>('pending');
  const [search, setSearch] = useState('');
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function decide(appeal: Appeal, decision: 'approved' | 'denied' | 'info_requested') {
    setBusy(appeal.id);
    try {
      await api(`/api/admin/appeals/${appeal.id}`, { method: 'POST', body: { decision, response: responses[appeal.id] ?? '' } });
      toast.success(decision === 'approved' ? 'Appeal approved — account restored' : decision === 'denied' ? 'Appeal denied' : 'Information requested', `Email sent to ${appeal.email}`);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); }
  }

  if (!data) return <Loading />;
  const rows = data.appeals.filter(appeal => (filter === 'all' || appeal.status === filter) && matches(search, appeal.email));
  const labels: Record<AppealFilter, string> = { pending: 'Pending', all: 'All', approved: 'Approved', denied: 'Denied', info_requested: 'Info Requested' };
  return (
    <div className="space-y-4">
      <AdminHeader icon={Scale} title="Appeals" count={data.appeals.filter(appeal => appeal.status === 'pending').length} subtitle="Account suspension appeal inbox" />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search by email..." />
        <Pills value={filter} onChange={setFilter} options={(Object.keys(labels) as AppealFilter[]).map(id => ({ id, label: labels[id], count: id === 'all' ? data.appeals.length : data.appeals.filter(appeal => appeal.status === id).length }))} />
      </div>
      {rows.length === 0 ? <Card><EmptyState icon={CheckCircle2} tint="green" title={filter === 'pending' ? 'No pending appeals — inbox clear.' : 'No appeals here'} /></Card> : rows.map(appeal => (
        <Card key={appeal.id} className="space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/admin/users/${appeal.user_id}`} className="font-semibold text-white hover:underline">{appeal.email}</Link>
            <StatusPill tone={appeal.status === 'approved' ? 'green' : appeal.status === 'denied' ? 'red' : appeal.status === 'pending' ? 'amber' : 'blue'}>{labels[appeal.status as AppealFilter]}</StatusPill>
            <span className="ml-auto text-xs text-muted">{day(appeal.created_at)}</span>
          </div>
          {(appeal.internal_reason || appeal.user_message) && (
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-ink-850 p-3"><div className="label-caps mb-1">Internal reason</div>{appeal.internal_reason ?? '—'}</div>
              <div className="rounded-lg bg-ink-850 p-3"><div className="label-caps mb-1">Message shown to user</div>{appeal.user_message ?? '—'}</div>
            </div>
          )}
          <div className="rounded-lg border border-ink-700 p-3"><div className="label-caps mb-1">Appeal</div><p className="whitespace-pre-wrap text-sm text-gray-200">{appeal.message}</p>
            {appeal.documents.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{appeal.documents.map(doc => (
              <a key={doc.url} href={doc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-ink-750 px-2 py-1 text-xs text-gray-300 hover:text-white"><FileText className="h-3.5 w-3.5" />{doc.name}</a>
            ))}</div>}
          </div>
          {appeal.admin_response && <p className="text-sm text-gray-300"><span className="label-caps mr-1">Response:</span>{appeal.admin_response}</p>}
          {(appeal.status === 'pending' || appeal.status === 'info_requested') && (
            <div className="space-y-2">
              <textarea className="field min-h-[64px]" placeholder="Response to the user (required to deny or request info; optional note when approving)"
                value={responses[appeal.id] ?? ''} onChange={event => setResponses({ ...responses, [appeal.id]: event.target.value })} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" loading={busy === appeal.id} onClick={() => void decide(appeal, 'approved')}><CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; restore</Button>
                <Button size="sm" variant="secondary" disabled={busy === appeal.id} onClick={() => void decide(appeal, 'info_requested')}>Request info</Button>
                <Button size="sm" variant="danger" disabled={busy === appeal.id} onClick={() => void decide(appeal, 'denied')}><XCircle className="h-3.5 w-3.5" /> Deny</Button>
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

type System = { node: string; mode: string; services: { name: string; variable: string; configured: boolean; note: string }[]; admins: string[] };

/** G12 System Settings. */
export function AdminSystem() {
  const [data] = useAdmin<System>('system');
  if (!data) return <Loading />;
  return (
    <div className="space-y-5">
      <AdminHeader icon={Settings} title="System Settings" subtitle="Runtime environment, services, and admin configuration" />
      <Card className="p-5"><div className="mb-3 font-semibold text-white">Environment Info</div>
        <div className="flex flex-wrap gap-6 text-sm"><div><span className="text-muted">Node.js Version </span><span className="rounded bg-ink-700 px-2 py-0.5 font-mono text-xs">{data.node}</span></div>
          <div><span className="text-muted">Environment Mode </span><span className="rounded bg-ink-700 px-2 py-0.5 font-mono text-xs uppercase">{data.mode}</span></div></div>
      </Card>
      <Card className="p-5"><div className="mb-3 font-semibold text-white">Services Status</div>
        <ul className="divide-y divide-ink-700">{data.services.map(service => (
          <li key={service.name} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="flex-1 text-gray-200">{service.name} <code className="ml-1 text-xs text-gray-500">{service.variable}</code>{service.note && <span className="ml-2 text-xs text-amber-300">{service.note}</span>}</span>
            {service.configured ? <span className="text-green-400">✓ Configured</span> : <span className="text-crimson-bright">Not configured</span>}
          </li>
        ))}</ul>
      </Card>
      <SystemAiSettings />
      <Card className="p-5"><div className="mb-1 font-semibold text-white">Admin Email Management</div>
        <p className="text-sm text-muted">To add or remove admins, update the <code className="text-gray-300">ADMIN_EMAILS</code> variable in your <code className="text-gray-300">.env.development.local</code> file (comma-separated).</p>
        <ul className="mt-3 space-y-2">{data.admins.map(email => (
          <li key={email} className="flex items-center gap-2 text-sm text-gray-200"><ShieldCheck className="h-4 w-4 text-crimson-bright" />{email}<span className="rounded-full bg-crimson/15 px-2 text-[10px] font-bold text-crimson-bright">SUPER ADMIN</span></li>
        ))}</ul>
      </Card>
    </div>
  );
}
