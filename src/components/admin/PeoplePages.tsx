'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Building2, ExternalLink, LayoutDashboard, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { initials } from '@/lib/utils';
import { AdminHeader, DataTable, Loading, Pills, SearchBox, Stat, dateTime, day, duration, matches, money, useAdmin } from './AdminKit';

type Overview = {
  stats: { users: number; businesses: number; monthlyRevenue: number; activeSubscriptions: number; callsToday: number; appointmentsToday: number };
  recentBusinesses: { id: string; name: string; email: string; city: string; state: string; created_at: string }[];
  recentSubscriptions: { id: string; name: string; plan: string; kind: string; status: string; amount: number; created_at: string }[];
  updatedAt: string;
};

/** G1 Platform Overview, refreshing every 30 s. */
export function AdminDashboard() {
  const [data, load] = useAdmin<Overview>('overview');
  useEffect(() => { const timer = setInterval(() => void load(), 30_000); return () => clearInterval(timer); }, [load]);
  if (!data) return <Loading />;
  const s = data.stats;
  return (
    <div>
      <AdminHeader icon={LayoutDashboard} title="Platform Overview" subtitle="Real-time stats across all businesses"
        action={<div className="flex items-center gap-3 text-xs text-muted">Last updated: {new Date(data.updatedAt).toLocaleTimeString()}<Button size="sm" variant="secondary" onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button></div>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="Total Users" value={s.users} tint="red" hint="↗ Live" />
        <Stat label="Total Businesses" value={s.businesses} tint="blue" hint="↗ Live" />
        <Stat label="Est. Monthly Revenue" value={money(s.monthlyRevenue)} tint="green" hint="From active paid plans" />
        <Stat label="Active Subscriptions" value={s.activeSubscriptions} tint="purple" hint="↗ Live" />
        <Stat label="Calls Today" value={s.callsToday} tint="orange" hint="Conversations started today" />
        <Stat label="Appointments Today" value={s.appointmentsToday} tint="amber" hint="Bookings created today" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="font-semibold text-white">Recent Businesses</div><div className="text-xs text-muted">Latest 5 signups</div>
          <ul className="mt-4 space-y-3">
            {data.recentBusinesses.map(business => (
              <li key={business.id}><Link href={`/admin/businesses/${business.id}`} className="flex items-center gap-3 hover:opacity-80">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-700 text-xs font-bold text-white">{initials(business.name)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm text-white">{business.name}</span>
                  <span className="block truncate text-xs text-muted">{[business.email, [business.city, business.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</span></span>
                <span className="text-xs text-gray-500">{day(business.created_at)}</span>
              </Link></li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <div className="font-semibold text-white">Recent Subscriptions</div><div className="text-xs text-muted">Latest 5 plan activations</div>
          <ul className="mt-4 space-y-3">
            {data.recentSubscriptions.length === 0 && <li className="text-sm text-muted">No paid activations yet.</li>}
            {data.recentSubscriptions.map(sub => (
              <li key={sub.id} className="flex items-center gap-3">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm text-white">{sub.name}</span>
                  <span className="block text-xs text-muted">{sub.status === 'active' ? 'Active' : 'Canceled'} · {day(sub.created_at)}</span></span>
                <StatusPill tone={sub.plan === 'business' ? 'purple' : sub.plan === 'website' ? 'blue' : 'red'}>{sub.plan === 'website' ? 'Website' : sub.plan}</StatusPill>
                <span className="w-20 text-right text-sm text-white">{sub.amount ? `${money(sub.amount)}/mo` : 'Free'}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

type UserRow = {
  id: string; email: string; full_name: string; status: string; created_at: string; last_sign_in_at: string | null;
  business_id: string | null; business_name: string | null; plan: string | null; is_client: boolean; is_admin: boolean;
};
type UserFilter = 'all' | 'active' | 'suspended' | 'agents' | 'clients';

/** G2 Users. */
export function AdminUsers() {
  const router = useRouter();
  const [data] = useAdmin<{ users: UserRow[] }>('users');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [search, setSearch] = useState('');
  if (!data) return <Loading />;
  const test: Record<UserFilter, (user: UserRow) => boolean> = {
    all: () => true, active: user => user.status === 'active', suspended: user => user.status === 'suspended',
    agents: user => Boolean(user.business_id), clients: user => !user.business_id,
  };
  const rows = data.users.filter(user => test[filter](user) && matches(search, user.email));
  return (
    <div className="space-y-4">
      <AdminHeader icon={Users} title="Users" count={data.users.length} subtitle="All registered accounts" />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search by email..." />
        <Pills value={filter} onChange={setFilter} options={(['all', 'active', 'suspended', 'agents', 'clients'] as UserFilter[]).map(id => ({ id, label: id[0].toUpperCase() + id.slice(1), count: data.users.filter(test[id]).length }))} />
      </div>
      <DataTable rows={rows} empty="No users match" onRow={user => router.push(`/admin/users/${user.id}`)} columns={[
        { label: 'Email', render: user => <span className="text-white">{user.email}{user.is_admin && <ShieldCheck className="ml-1.5 inline h-3.5 w-3.5 text-crimson-bright" />}</span> },
        { label: 'Joined', render: user => day(user.created_at) },
        { label: 'Last Sign In', render: user => dateTime(user.last_sign_in_at) },
        { label: 'Role', render: user => <span className="text-[11px] font-bold uppercase tracking-wide">{user.business_id ? 'Agent' : 'Client'}</span> },
        { label: 'Business', render: user => user.business_name ?? '—' },
        { label: 'Status', render: user => <StatusPill status={user.status} dot /> },
        { label: 'Actions', render: user => <Link href={`/admin/users/${user.id}`} className="inline-flex items-center gap-1 text-crimson-bright"><ExternalLink className="h-3.5 w-3.5" /> View</Link> },
      ]} />
    </div>
  );
}

type UserDetail = {
  user: { id: string; email: string; full_name: string; status: string; email_verified: boolean; created_at: string; last_sign_in_at: string | null };
  business: { id: string; name: string; email: string; phone: string; city: string; state: string; plan: string; is_active: boolean } | null;
  stats: { calls: number; avg_duration: number; booked: number; revenue: number; positive: number } | null;
  calls: { id: string; status: string; duration_seconds: number | null; sentiment: string | null; booked: boolean; started_at: string }[];
  appointments: { id: string; customer_name: string; scheduled_at: string; status: string; amount_paid: number }[];
  block: { user_message: string; internal_reason: string; created_at: string } | null;
};

/** G2 user detail with suspension (post-suspension view is our design). */
export function AdminUserDetail({ id }: { id: string }) {
  const toast = useToast();
  const [data, load] = useAdmin<UserDetail>(`users/${id}`);
  const [form, setForm] = useState<{ internalReason: string; userMessage: string; sendEmail: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try { await api(`/api/admin/users/${id}`, { method: 'POST', body }); toast.success(success); setForm(null); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (!data) return <Loading />;
  const { user, business, stats } = data;
  const suspended = user.status === 'suspended';
  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => <div className="flex justify-between gap-3 py-1.5 text-sm"><span className="text-muted">{label}</span><span className="text-right text-gray-100">{value}</span></div>;

  return (
    <div className="space-y-5">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm text-crimson-bright"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-white">{user.email}</h1>
        {business && <StatusPill tone={business.plan === 'business' ? 'purple' : business.plan === 'pro' ? 'red' : 'gray'}>{business.plan}</StatusPill>}
        <StatusPill status={user.status} dot />
      </div>
      <div className="font-mono text-xs text-gray-500">{user.id}</div>
      {stats && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Stat label="Total Calls" value={stats.calls} />
          <Stat label="Avg Duration" value={duration(stats.avg_duration)} tint="blue" />
          <Stat label="Appts Booked" value={stats.booked} tint="orange" />
          <Stat label="Revenue" value={money(stats.revenue)} tint="green" />
          <Stat label="Positive Calls" value={stats.calls ? `${Math.round((stats.positive / stats.calls) * 100)}%` : '—'} tint="purple" />
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5"><div className="mb-2 font-semibold text-white">Account</div>
          <Row label="Email" value={user.email} /><Row label="Verified" value={user.email_verified ? 'Yes' : 'No'} />
          <Row label="Joined" value={day(user.created_at)} /><Row label="Last Sign In" value={dateTime(user.last_sign_in_at)} /><Row label="Status" value={<StatusPill status={user.status} />} />
        </Card>
        <Card className="p-5"><div className="mb-2 flex items-center justify-between font-semibold text-white">Business
          {business && <Link href={`/admin/businesses/${business.id}`} className="text-xs font-normal text-crimson-bright">Open →</Link>}</div>
          {business ? <>
            <Row label="Name" value={business.name} /><Row label="Email" value={business.email || '—'} /><Row label="Phone" value={business.phone || '—'} />
            <Row label="Location" value={[business.city, business.state].filter(Boolean).join(', ') || '—'} /><Row label="Active" value={business.is_active ? 'Yes' : 'No'} />
          </> : <p className="text-sm text-muted">Client account — no business.</p>}
        </Card>
      </div>

      <Card className="border-crimson/30 p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="font-semibold text-white">Account Suspension</div>
          {!suspended && <Button size="sm" variant={form ? 'ghost' : 'danger'} onClick={() => setForm(form ? null : { internalReason: '', userMessage: '', sendEmail: true })}>
            <AlertTriangle className="h-3.5 w-3.5" /> {form ? 'Cancel' : 'Suspend Account'}</Button>}
        </div>
        {suspended ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-300">Suspended since {day(data.block?.created_at)}. The business, AI agents, catalog, widgets and website are offline.</p>
            {data.block && <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-lg bg-ink-850 p-3"><div className="label-caps mb-1">Internal reason</div>{data.block.internal_reason}</div>
              <div className="rounded-lg bg-ink-850 p-3"><div className="label-caps mb-1">Message shown to user</div>{data.block.user_message}</div>
            </div>}
            <Button loading={busy} onClick={() => void act({ action: 'unsuspend' }, 'Account restored')}>Unsuspend Account</Button>
          </div>
        ) : form ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-400">This will immediately ban the user, disable their business, AI agents, catalog items, and embedded widgets. They will be redirected to the suspended page.</p>
            <label className="block"><span className="label-caps">Internal reason (admin only) *</span>
              <textarea className="field mt-1.5 min-h-[70px]" value={form.internalReason} onChange={event => setForm({ ...form, internalReason: event.target.value })} placeholder="Why is this account being suspended? (only admins see this)" /></label>
            <label className="block"><span className="label-caps">Message shown to user *</span>
              <textarea className="field mt-1.5 min-h-[70px]" value={form.userMessage} onChange={event => setForm({ ...form, userMessage: event.target.value })} placeholder="This message will be shown to the user on the blocked page and in their email..." /></label>
            <label className="flex items-center gap-2 text-sm text-gray-300"><input type="checkbox" checked={form.sendEmail} onChange={event => setForm({ ...form, sendEmail: event.target.checked })} className="accent-[#dc2626]" /> Send suspension email to user</label>
            <Button variant="danger" loading={busy} disabled={!form.internalReason.trim() || !form.userMessage.trim()} onClick={() => void act({ action: 'suspend', ...form }, 'Account suspended')}>Confirm Suspension</Button>
          </div>
        ) : <p className="text-sm text-muted">The account is active.</p>}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <div><div className="mb-2 font-semibold text-white">Recent Calls ({data.calls.length})</div>
          <DataTable rows={data.calls} empty="No call logs" columns={[
            { label: 'Status', render: call => <StatusPill status={call.status} /> }, { label: 'Duration', render: call => duration(call.duration_seconds) },
            { label: 'Sentiment', render: call => call.sentiment ?? '—' }, { label: 'Appt?', render: call => (call.booked ? '✓' : '—') }, { label: 'Date', render: call => day(call.started_at) },
          ]} /></div>
        <div><div className="mb-2 font-semibold text-white">Recent Appointments ({data.appointments.length})</div>
          <DataTable rows={data.appointments} empty="No appointments" columns={[
            { label: 'Customer', render: appt => appt.customer_name }, { label: 'Scheduled', render: appt => dateTime(appt.scheduled_at) },
            { label: 'Status', render: appt => <StatusPill status={appt.status} /> }, { label: 'Amount', render: appt => money(appt.amount_paid) },
          ]} /></div>
      </div>
    </div>
  );
}

type BusinessRow = { id: string; name: string; slug: string; email: string; phone: string; city: string; state: string; plan: string; is_active: boolean; created_at: string; owner_email: string;
  /** AI usage (db/usage.sql); only in the businesses list. */
  ai_replies_30d?: number; ai_tokens_30d?: number };

/** G3 Businesses. */
export function AdminBusinesses() {
  const router = useRouter();
  const [data] = useAdmin<{ businesses: BusinessRow[] }>('businesses');
  const [search, setSearch] = useState('');
  if (!data) return <Loading />;
  const rows = data.businesses.filter(business => matches(search, business.name, business.email, business.owner_email));
  return (
    <div className="space-y-4">
      <AdminHeader icon={Building2} title="Businesses" count={data.businesses.length} subtitle="All registered businesses" />
      <SearchBox value={search} onChange={setSearch} placeholder="Search by name or email..." />
      <DataTable rows={rows} empty="No businesses match" onRow={business => router.push(`/admin/businesses/${business.id}`)} columns={[
        { label: 'Name', render: business => <span className="text-white">{business.name}</span> },
        { label: 'Email / Phone', render: business => <span className="text-xs">{business.email || business.owner_email}<br />{business.phone}</span> },
        { label: 'City / State', render: business => [business.city, business.state].filter(Boolean).join(', ') || '—' },
        { label: 'Plan', render: business => <StatusPill tone={business.plan === 'business' ? 'purple' : business.plan === 'pro' ? 'red' : 'gray'}>{business.plan}</StatusPill> },
        { label: 'Status', render: business => (business.is_active ? <span className="text-green-400">✓ Active</span> : <span className="text-crimson-bright">Inactive</span>) },
        { label: 'AI usage (30 days)', render: business => (business.ai_replies_30d
          ? <span className="text-xs">{business.ai_replies_30d} replies<br />{new Intl.NumberFormat('en-US', { notation: 'compact' }).format(business.ai_tokens_30d ?? 0)} tokens</span>
          : <span className="text-muted">—</span>) },
        { label: 'Created', render: business => day(business.created_at) },
        { label: 'Actions', render: business => <Link href={`/admin/businesses/${business.id}`} className="text-crimson-bright">View</Link> },
      ]} />
    </div>
  );
}

type BusinessDetail = {
  business: BusinessRow & { address: string; website: string; timezone: string; owner_id: string; owner_status: string };
  subscription: { plan: string; status: string; period_start: string; period_end: string } | null;
  agents: { id: string; name: string; voice: string; language: string; is_active: boolean }[];
  calls: { id: string; caller_name: string; status: string; duration_seconds: number | null; booked: boolean; started_at: string }[];
};

/** G3 business detail with Deactivate / Activate. */
export function AdminBusinessDetail({ id }: { id: string }) {
  const toast = useToast();
  const [data, load] = useAdmin<BusinessDetail>(`businesses/${id}`);
  const [busy, setBusy] = useState(false);
  if (!data) return <Loading />;
  const { business: b } = data;
  async function toggle() {
    setBusy(true);
    try { await api(`/api/admin/businesses/${id}`, { method: 'POST', body: { action: b.is_active ? 'deactivate' : 'activate' } }); toast.success(b.is_active ? 'Business deactivated' : 'Business activated'); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => <div className="flex justify-between gap-3 py-1.5 text-sm"><span className="text-muted">{label}</span><span className="text-right text-gray-100">{value || '—'}</span></div>;
  return (
    <div className="space-y-5">
      <Link href="/admin/businesses" className="inline-flex items-center gap-1 text-sm text-crimson-bright"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-white">{b.name}</h1><span className="text-sm text-muted">/{b.slug}</span>
        <StatusPill tone={b.plan === 'business' ? 'purple' : b.plan === 'pro' ? 'red' : 'gray'}>{b.plan}</StatusPill>
        <StatusPill status={b.is_active ? 'active' : 'inactive'} dot />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5"><div className="mb-2 font-semibold text-white">Business Info</div>
          <Row label="Owner" value={<Link href={`/admin/users/${b.owner_id}`} className="text-crimson-bright">{b.owner_email}</Link>} />
          <Row label="Email" value={b.email} /><Row label="Phone" value={b.phone} /><Row label="Location" value={[b.address, b.city, b.state].filter(Boolean).join(', ')} />
          <Row label="Website" value={b.website} /><Row label="Timezone" value={b.timezone} /><Row label="Created" value={day(b.created_at)} />
          <Button className="mt-4" variant={b.is_active ? 'danger' : 'primary'} loading={busy} disabled={b.owner_status === 'suspended'} onClick={() => void toggle()}>
            {b.is_active ? 'Deactivate Business' : 'Activate Business'}</Button>
          {b.owner_status === 'suspended' && <p className="mt-2 text-xs text-muted">The owner is suspended — unsuspend the user to bring the business back.</p>}
        </Card>
        <Card className="p-5"><div className="mb-2 font-semibold text-white">Subscription</div>
          <Row label="Plan" value={b.plan} /><Row label="Status" value={data.subscription?.status ?? (b.plan === 'free' ? 'Free' : '—')} />
          <Row label="Period Start" value={day(data.subscription?.period_start)} /><Row label="Period End" value={day(data.subscription?.period_end)} />
        </Card>
      </div>
      <div><div className="mb-2 font-semibold text-white">AI Agents ({data.agents.length})</div>
        <DataTable rows={data.agents} empty="No agents" columns={[
          { label: 'Name', render: agent => agent.name }, { label: 'Voice · Language', render: agent => `${agent.voice} · ${agent.language}` },
          { label: 'Status', render: agent => <StatusPill status={agent.is_active ? 'active' : 'inactive'} /> },
        ]} /></div>
      <div><div className="mb-2 font-semibold text-white">Recent Calls ({data.calls.length})</div>
        <DataTable rows={data.calls} empty="No call logs" columns={[
          { label: 'Caller', render: call => call.caller_name || 'Unknown' }, { label: 'Status', render: call => <StatusPill status={call.status} /> },
          { label: 'Duration', render: call => duration(call.duration_seconds) }, { label: 'Appt', render: call => (call.booked ? '✓' : '—') }, { label: 'Date', render: call => day(call.started_at) },
        ]} /></div>
    </div>
  );
}
