'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bot, Calendar, CreditCard, MessageSquare, Package, Sparkles, Star } from 'lucide-react';
import { StatusPill } from '@/components/ui/StatusPill';
import { formatServicePrice } from '@/lib/utils';
import { PLANS } from '@/constants';
import { AdminHeader, DataTable, Loading, Pills, SearchBox, Stat, day, duration, matches, money, useAdmin } from './AdminKit';

const planTone = (plan: string) => (plan === 'business' ? 'purple' : plan === 'pro' ? 'red' : 'gray') as 'purple' | 'red' | 'gray';

type Sub = { business_id: string; name: string; email: string; plan: string; status: string | null; period_start: string | null; period_end: string | null; amount: number | null; created_at: string };
type SubFilter = 'all' | 'active' | 'canceled' | 'free';
type Site = { slug: string; subscription_status: string; subscription_period_end: string | null; is_published: boolean; name: string };

/** G4 Subscriptions (+ website builder subscriptions, which the video doesn't place). */
export function AdminSubscriptions() {
  const [data] = useAdmin<{ subscriptions: Sub[]; websites: Site[] }>('subscriptions');
  const [filter, setFilter] = useState<SubFilter>('all');
  if (!data) return <Loading />;
  const active = (sub: Sub) => sub.plan !== 'free' && sub.status === 'active';
  const test: Record<SubFilter, (sub: Sub) => boolean> = {
    all: () => true, active, canceled: sub => sub.plan !== 'free' && sub.status === 'canceled', free: sub => sub.plan === 'free',
  };
  const mrr = data.subscriptions.filter(sub => sub.plan !== 'free').reduce((sum, sub) => sum + (PLANS[sub.plan as 'pro' | 'business']?.price ?? 0), 0);
  return (
    <div className="space-y-4">
      <AdminHeader icon={Sparkles} title="Subscriptions" subtitle="Plan overview across all businesses" />
      <div className="grid grid-cols-3 gap-4">
        <Stat label="Active Subscriptions" value={data.subscriptions.filter(active).length} tint="purple" />
        <Stat label="Total MRR" value={money(mrr)} tint="green" />
        <Stat label="Free Tier Users" value={data.subscriptions.filter(test.free).length} tint="gray" />
      </div>
      <Pills value={filter} onChange={setFilter} options={(['all', 'active', 'canceled', 'free'] as SubFilter[]).map(id => ({ id, label: id[0].toUpperCase() + id.slice(1), count: data.subscriptions.filter(test[id]).length }))} />
      <DataTable rows={data.subscriptions.filter(test[filter])} keyOf={sub => sub.business_id} empty="No subscriptions" columns={[
        { label: 'Business', render: sub => <Link href={`/admin/businesses/${sub.business_id}`} className="text-white hover:underline">{sub.name}</Link> },
        { label: 'Email', render: sub => sub.email },
        { label: 'Plan', render: sub => <StatusPill tone={planTone(sub.plan)}>{sub.plan}</StatusPill> },
        { label: 'Status', render: sub => (sub.plan === 'free' ? 'Free' : <StatusPill status={sub.status === 'canceled' ? 'cancelled' : 'active'}>{sub.status}</StatusPill>) },
        { label: 'Period', render: sub => (sub.plan === 'free' ? '→ —' : `${day(sub.period_start)} → ${day(sub.period_end)}`) },
        { label: 'MRR', render: sub => (sub.plan === 'free' ? '$0' : money(PLANS[sub.plan as 'pro' | 'business'].price)) },
        { label: 'Created', render: sub => day(sub.created_at) },
      ]} />
      {data.websites.length > 0 && (
        <>
          <div className="pt-2 font-semibold text-white">Website Builder subscriptions</div>
          <DataTable<Site> rows={data.websites} keyOf={site => site.slug} empty="None" columns={[
            { label: 'Business', render: site => site.name }, { label: 'Site', render: site => <a href={`/sites/${site.slug}`} target="_blank" rel="noreferrer" className="text-crimson-bright">/sites/{site.slug}</a> },
            { label: 'Status', render: site => site.subscription_status }, { label: 'Paid until', render: site => day(site.subscription_period_end) },
            { label: 'Published', render: site => (site.is_published ? 'Yes' : 'No') },
          ]} />
        </>
      )}
    </div>
  );
}

type Payment = { id: string; kind: string; amount: number; currency: string; status: string; stripe_payment_intent_id: string; payer_email: string; description: string; created_at: string; business_name: string | null };

/** G5 Payments (not shown in the video — our design: every recorded payment). */
export function AdminPayments() {
  const [data] = useAdmin<{ payments: Payment[] }>('payments');
  const [kind, setKind] = useState('all');
  if (!data) return <Loading />;
  const kinds = ['all', ...new Set(data.payments.map(payment => payment.kind))];
  const platform = data.payments.filter(payment => payment.kind === 'plan' || payment.kind === 'website').reduce((sum, payment) => sum + payment.amount, 0);
  const tenant = data.payments.filter(payment => payment.kind !== 'plan' && payment.kind !== 'website').reduce((sum, payment) => sum + payment.amount, 0);
  return (
    <div className="space-y-4">
      <AdminHeader icon={CreditCard} title="Payments" count={data.payments.length} subtitle="Platform charges and payments businesses received" />
      <div className="grid grid-cols-3 gap-4">
        <Stat label="Platform revenue (plans & websites)" value={money(platform)} tint="green" />
        <Stat label="Paid to businesses (deposits, orders, appointments, cash)" value={money(tenant)} tint="blue" />
        <Stat label="Payments recorded" value={data.payments.length} tint="purple" />
      </div>
      <Pills value={kind} onChange={setKind} options={kinds.map(id => ({ id, label: id === 'all' ? 'All' : id[0].toUpperCase() + id.slice(1) }))} />
      <DataTable rows={data.payments.filter(payment => kind === 'all' || payment.kind === kind)} empty="No payments" columns={[
        { label: 'Date', render: payment => day(payment.created_at) }, { label: 'Business', render: payment => payment.business_name ?? '—' },
        { label: 'Type', render: payment => <StatusPill tone="blue">{payment.kind}</StatusPill> }, { label: 'Description', render: payment => payment.description },
        { label: 'Amount', render: payment => money(payment.amount, payment.currency) }, { label: 'Payer', render: payment => payment.payer_email || '—' },
        { label: 'Stripe ref', render: payment => <span className="font-mono text-[11px]">{payment.stripe_payment_intent_id || '—'}</span> },
      ]} />
    </div>
  );
}

type Agent = { id: string; name: string; voice: string; language: string; is_active: boolean; created_at: string; business_name: string };

/** G6 AI Agents. */
export function AdminAgents() {
  const [data] = useAdmin<{ agents: Agent[] }>('agents');
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <AdminHeader icon={Bot} title="AI Agents" count={data.agents.length} subtitle="Manage all AI voice agents across businesses" />
      <div className="grid grid-cols-2 gap-4"><Stat label="Total Agents" value={data.agents.length} /><Stat label="Active" value={data.agents.filter(agent => agent.is_active).length} tint="green" /></div>
      <DataTable rows={data.agents} empty="No agents" columns={[
        { label: 'Agent Name', render: agent => <span className="text-white">{agent.name}</span> }, { label: 'Business', render: agent => agent.business_name },
        { label: 'Voice', render: agent => <span className="rounded bg-ink-700 px-1.5 py-0.5 font-mono text-[11px]">{agent.voice}</span> },
        { label: 'Language', render: agent => agent.language }, { label: 'Status', render: agent => <StatusPill status={agent.is_active ? 'active' : 'inactive'} dot /> },
        { label: 'Max Duration', render: () => '600s' }, { label: 'Created', render: agent => day(agent.created_at) },
      ]} />
    </div>
  );
}

type Call = { id: string; caller_name: string; caller_phone: string; status: string; sentiment: string | null; booked: boolean; duration_seconds: number | null; started_at: string; business_name: string; agent_name: string | null };
type CallFilter = 'all' | 'completed' | 'in_progress' | 'failed';

/** G7 Call Logs. */
export function AdminCalls() {
  const [data] = useAdmin<{ calls: Call[] }>('calls');
  const [filter, setFilter] = useState<CallFilter>('all');
  if (!data) return <Loading />;
  const today = new Date().toDateString();
  const timed = data.calls.filter(call => call.duration_seconds != null);
  const test: Record<CallFilter, (call: Call) => boolean> = {
    all: () => true, completed: call => call.status === 'completed', in_progress: call => call.status === 'in_progress' || call.status === 'active', failed: call => call.status === 'failed',
  };
  return (
    <div className="space-y-4">
      <AdminHeader icon={MessageSquare} title="Call Logs" count={data.calls.length} subtitle="All conversations across the platform" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total Calls" value={data.calls.length} /><Stat label="Today's Calls" value={data.calls.filter(call => new Date(call.started_at).toDateString() === today).length} tint="blue" />
        <Stat label="Avg Duration" value={duration(timed.length ? Math.round(timed.reduce((sum, call) => sum + (call.duration_seconds ?? 0), 0) / timed.length) : null)} tint="purple" />
        <Stat label="Appointments Booked" value={data.calls.filter(call => call.booked).length} tint="green" />
      </div>
      <Pills value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'completed', label: 'Completed' }, { id: 'in_progress', label: 'In Progress' }, { id: 'failed', label: 'Failed' }].map(option => ({ ...option, id: option.id as CallFilter, count: data.calls.filter(test[option.id as CallFilter]).length }))} />
      <DataTable rows={data.calls.filter(test[filter])} empty="No calls" columns={[
        { label: 'Caller', render: call => <span className="text-white">{call.caller_name || 'Unknown'}</span> }, { label: 'Business', render: call => call.business_name },
        { label: 'Agent', render: call => call.agent_name ?? '—' }, { label: 'Duration', render: call => duration(call.duration_seconds) },
        { label: 'Status', render: call => <StatusPill status={call.status} /> }, { label: 'Sentiment', render: call => (call.sentiment ? <StatusPill status={call.sentiment} /> : '—') },
        { label: 'Appt Booked', render: call => (call.booked ? '✓' : '—') }, { label: 'Created', render: call => day(call.started_at) },
      ]} />
    </div>
  );
}

type Appointment = { id: string; customer_name: string; customer_email: string; scheduled_at: string; status: string; payment_status: string; amount_paid: number; created_at: string; business_name: string; currency: string };
type ApptFilter = 'all' | 'upcoming' | 'completed' | 'cancelled';

/** G8 Appointments. */
export function AdminAppointments() {
  const [data] = useAdmin<{ appointments: Appointment[] }>('appointments');
  const [filter, setFilter] = useState<ApptFilter>('all');
  if (!data) return <Loading />;
  const now = Date.now();
  const today = new Date().toDateString();
  const test: Record<ApptFilter, (appt: Appointment) => boolean> = {
    all: () => true, upcoming: appt => new Date(appt.scheduled_at).getTime() > now && appt.status !== 'cancelled',
    completed: appt => appt.status === 'completed', cancelled: appt => appt.status === 'cancelled',
  };
  return (
    <div className="space-y-4">
      <AdminHeader icon={Calendar} title="Appointments" count={data.appointments.length} subtitle="All scheduled appointments across the platform" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total Appointments" value={data.appointments.length} /><Stat label="Today" value={data.appointments.filter(appt => new Date(appt.scheduled_at).toDateString() === today).length} tint="blue" />
        <Stat label="Upcoming" value={data.appointments.filter(test.upcoming).length} tint="orange" />
        <Stat label="Revenue Collected" value={money(data.appointments.reduce((sum, appt) => sum + appt.amount_paid, 0))} tint="green" />
      </div>
      <Pills value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'completed', label: 'Completed' }, { id: 'cancelled', label: 'Canceled' }].map(option => ({ ...option, id: option.id as ApptFilter, count: data.appointments.filter(test[option.id as ApptFilter]).length }))} />
      <DataTable rows={data.appointments.filter(test[filter])} empty="No appointments" columns={[
        { label: 'Customer', render: appt => <span className="text-white">{appt.customer_name}</span> }, { label: 'Email', render: appt => appt.customer_email || '—' },
        { label: 'Business', render: appt => appt.business_name }, { label: 'Scheduled At', render: appt => new Date(appt.scheduled_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) },
        { label: 'Status', render: appt => <StatusPill status={appt.status} /> },
        { label: 'Payment', render: appt => (appt.payment_status === 'unpaid' ? 'Unpaid' : appt.payment_status === 'cash' ? 'Cash' : 'Paid') },
        { label: 'Amount Paid', render: appt => money(appt.amount_paid, appt.currency) }, { label: 'Created', render: appt => day(appt.created_at) },
      ]} />
    </div>
  );
}

type Item = { id: string; title: string; city: string; state: string; price: number; price_type: string; item_type: string; status: string; is_featured: boolean; storefront_enabled: boolean; created_at: string; business_name: string; currency: string };

/** G9 Catalog. */
export function AdminCatalog() {
  const [data] = useAdmin<{ items: Item[] }>('catalog');
  const [search, setSearch] = useState('');
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <AdminHeader icon={Package} title="Catalog" count={data.items.length} subtitle="All catalog items across the platform" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total Items" value={data.items.length} /><Stat label="Active" value={data.items.filter(item => item.status === 'active').length} tint="green" />
        <Stat label="Featured" value={data.items.filter(item => item.is_featured).length} tint="amber" /><Stat label="Marketplace Enabled" value={data.items.filter(item => item.storefront_enabled).length} tint="purple" />
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search by title or city..." />
      <DataTable rows={data.items.filter(item => matches(search, item.title, item.city))} empty="No items" columns={[
        { label: 'Title', render: item => <a href={`/catalog/${item.id}`} target="_blank" rel="noreferrer" className="text-white hover:underline">{item.title}</a> },
        { label: 'Business', render: item => item.business_name }, { label: 'City / State', render: item => [item.city, item.state].filter(Boolean).join(', ') || '—' },
        { label: 'Price', render: item => formatServicePrice(item.price_type, item.price, null, item.currency) }, { label: 'Type', render: item => item.item_type },
        { label: 'Status', render: item => <StatusPill status={item.status} /> }, { label: 'Featured', render: item => (item.is_featured ? <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> : '—') },
        { label: 'Marketplace', render: item => (item.storefront_enabled ? 'Yes' : 'No') }, { label: 'Created', render: item => day(item.created_at) },
      ]} />
    </div>
  );
}
