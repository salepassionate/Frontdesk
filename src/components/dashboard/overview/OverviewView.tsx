'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, Bot, Box, Building2, Calendar, ChevronRight, Clock, Code2, FileText, LineChart as LineIcon,
  MessageSquare, Mic, Package, Phone, RefreshCw, TrendingUp, Users, Zap,
} from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { IconTile, type Tint } from '@/components/ui/IconTile';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { cn, formatServicePrice, greeting, initials } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { APP_NAME } from '@/constants';
import { useDashboard } from '../DashboardContext';
import { ResultsSummaryCard } from '../results/ResultsView';
import { ShopSetupCard } from './ShopSetupCard';

// Dashboard Overview (docs/APP_SPEC.md C1): setup-required state, then the KPI dashboard.

type Overview = {
  business: { name: string; currency: string };
  setup: { details: boolean; missing: string[]; catalog: boolean; agent: boolean; widget: boolean };
  kpis: { catalogItems: number; conversations: number; bookings: number; conversionRate: number; avgDurationSeconds: number };
  today: { calls: number; week: number; callbacks: number; activeAgents: number; availableItems: number };
  trend: { label: string; calls: number; bookings: number }[];
  catalog: { total: number; active: number; items: { id: string; title: string; price: number; price_type: string; image: string | null; is_featured: boolean; status: string }[] };
  recentBookings: { id: string; customer_name: string; customer_phone: string; budget: string; scheduled_at: string; status: string }[];
  agents: { active: number; total: number; list: { id: string; name: string; is_active: boolean }[] };
};

export function OverviewView() {
  const toast = useToast();
  const { business } = useDashboard();
  const [data, setData] = useState<Overview | null>(null);
  const [noBusiness, setNoBusiness] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api<Overview>('/api/dashboard/overview')); }
    catch (issue) {
      if (issue instanceof ApiError && issue.status === 404) setNoBusiness(true);
      else toast.error(errorMessage(issue));
    }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (noBusiness) {
    return (
      <Card>
        <EmptyState icon={Building2} tint="red" title="No business on this account yet"
          description="This account is a client account. Business setup from the client portal arrives in a later phase."
          action={<Link href="/portal/appointments" className="text-sm font-medium text-crimson-bright">Open Client Portal →</Link>} />
      </Card>
    );
  }
  if (!data) return <PageSkeleton />;
  if (!data.setup.details) return <SetupRequired data={data} />;

  const { kpis, today } = data;
  const duration = `${Math.floor(kpis.avgDurationSeconds / 60)}:${String(kpis.avgDurationSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-5">
      <ShopSetupCard />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconTile icon={Building2} size="lg" />
          <div>
            <div className="text-lg font-bold text-white">{greeting()}</div>
            <div className="text-sm text-muted">{data.business.name}</div>
          </div>
          <span className={cn('ml-2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wider',
            data.agents.active ? 'border-green-500/40 text-green-400' : 'border-ink-600 text-gray-400')}>
            <span className={cn('h-1.5 w-1.5 rounded-full', data.agents.active ? 'bg-green-400' : 'bg-gray-500')} />
            {data.agents.active ? `${data.agents.active} AGENT${data.agents.active === 1 ? '' : 'S'} LIVE` : 'NO AGENTS ACTIVE'}
          </span>
        </div>
        <button onClick={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
          className="inline-flex items-center gap-2 rounded-field border border-ink-700 px-3 py-1.5 text-xs text-gray-300 hover:bg-ink-800">
          <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
        </button>
      </div>

      {business?.industry_id === 'fragrance' && business.role !== 'sales' && <ResultsSummaryCard />}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard icon={Box} tint="red" value={kpis.catalogItems} label="Catalog Items" />
        <KpiCard icon={MessageSquare} tint="green" value={kpis.conversations} label="Total Conversations" />
        <KpiCard icon={Calendar} tint="orange" value={kpis.bookings} label="Bookings" />
        <KpiCard icon={TrendingUp} tint="red" gradient="from-crimson to-green-500" value={`${kpis.conversionRate}%`} label="Conversion Rate" />
        <KpiCard icon={Clock} tint="purple" value={duration} label="Avg. Call Duration" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="pb-4 xl:col-span-2">
          <CardHeader icon={LineIcon} title="Conversation Trend" subtitle="Last 14 days · calls & bookings" />
          <div className="mt-4 h-64 px-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.trend} margin={{ top: 5, right: 12, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="#1f1f26" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#131318', border: '1px solid #2a2a33', borderRadius: 10, fontSize: 12 }} labelStyle={{ color: '#fff' }} />
                <Area type="monotone" dataKey="bookings" name="Bookings" stroke="#f97316" fill="#f97316" fillOpacity={0.15} strokeWidth={2} />
                <Line type="monotone" dataKey="calls" name="Calls" stroke="#10b981" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="pb-3">
          <CardHeader icon={Zap} title="Today's Activity" />
          <ul className="mt-3">
            {([
              ["Today's Calls", today.calls, Phone, 'red'],
              ['This Week', today.week, Calendar, 'purple'],
              ['Callbacks Requested', today.callbacks, Users, 'orange'],
              ['Active Agents', today.activeAgents, Bot, 'red'],
              ['Available Items', today.availableItems, Package, 'red'],
            ] as const).map(([label, value, icon, tint]) => (
              <li key={label} className="flex items-center gap-3 px-5 py-2.5">
                <IconTile icon={icon} tint={tint as Tint} size="sm" />
                <span className="flex-1 text-sm text-gray-300">{label}</span>
                <span className="text-sm font-bold text-white">{value}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="pb-5">
        <CardHeader icon={Package} title="Catalog Items" subtitle={`${data.catalog.total} total · ${data.catalog.active} active`}
          action={<Link href="/dashboard/catalog" className="flex items-center gap-1 text-xs font-medium text-crimson-bright">Manage <ArrowRight className="h-3.5 w-3.5" /></Link>} />
        {data.catalog.items.length ? (
          <div className="mt-4 flex gap-4 overflow-x-auto px-5 pb-1">
            {data.catalog.items.map(item => (
              <Link key={item.id} href={`/dashboard/catalog/${item.id}`} className="w-48 shrink-0 overflow-hidden rounded-xl border border-ink-700 bg-ink-850 transition hover:border-ink-500">
                <div className="relative h-28 bg-ink-750">
                  {item.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={item.image} alt="" className="h-full w-full object-cover" />
                    : <div className="flex h-full items-center justify-center text-gray-600"><Box className="h-8 w-8" /></div>}
                  <div className="absolute left-2 top-2 flex gap-1">
                    {item.is_featured && <span className="rounded-full bg-amber-500 px-2 text-[10px] font-semibold text-black">Featured</span>}
                    {item.status === 'active' && <span className="rounded-full bg-crimson px-2 text-[10px] font-semibold text-white">Active</span>}
                  </div>
                </div>
                <div className="p-3">
                  <div className="truncate text-sm font-medium text-white">{item.title}</div>
                  <div className="text-xs font-semibold text-crimson-bright">{formatServicePrice(item.price_type, item.price, null, data.business.currency)}</div>
                </div>
              </Link>
            ))}
          </div>
        ) : <EmptyState icon={Box} title="No catalog items yet" className="py-10" />}
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="pb-3">
          <CardHeader icon={Calendar} tint="orange" title="Recent Bookings"
            action={<Link href="/dashboard/appointments" className="flex items-center gap-1 text-xs font-medium text-crimson-bright">View All <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          {data.recentBookings.length ? (
            <ul className="mt-3 divide-y divide-ink-700">
              {data.recentBookings.map(booking => (
                <li key={booking.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-crimson/15 text-xs font-bold text-crimson-bright">{initials(booking.customer_name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-white">{booking.customer_name}</div>
                    <div className="truncate text-xs text-muted">{booking.customer_phone}{booking.budget && ` · Budget: ${booking.budget}`}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-400">{new Date(booking.scheduled_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</div>
                    <StatusPill status={booking.status} dot className="mt-1" />
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Calendar} title="No bookings yet" className="py-10" />}
        </Card>
        <Card className="pb-3">
          <CardHeader icon={Bot} title="AI Agents" subtitle={`${data.agents.active} of ${data.agents.total} active`}
            action={<Link href="/dashboard/agents" className="flex items-center gap-1 text-xs font-medium text-crimson-bright">Manage <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          {data.agents.list.length ? (
            <ul className="mt-3 space-y-2 px-5">
              {data.agents.list.map(agent => (
                <li key={agent.id}>
                  <Link href="/dashboard/agents" className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-3 hover:border-ink-500">
                    <IconTile icon={Bot} size="sm" />
                    <div className="flex-1">
                      <div className="text-sm font-medium text-white">{agent.name}</div>
                      <div className={cn('text-xs', agent.is_active ? 'text-green-400' : 'text-muted')}>{agent.is_active ? 'Live · Answering calls' : 'Inactive'}</div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-500" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Bot} title="No agents yet" className="py-10" />}
        </Card>
      </div>
    </div>
  );
}

const STEPS = [
  { key: 'details', tint: 'green', icon: Building2, title: 'Complete Your Business Details', link: 'Go to Settings', href: '/dashboard/settings' },
  { key: 'catalog', tint: 'red', icon: Box, title: 'Add Your Catalog Items', link: 'Add Catalog Items', href: '/dashboard/catalog',
    text: 'Upload your available catalog items with photos, pricing, and features. The AI uses this data to answer client enquiries accurately.' },
  { key: 'agent', tint: 'purple', icon: Mic, title: 'Create an AI Voice Agent', link: 'Create Agent', href: '/dashboard/agents',
    text: 'Choose a voice, personality, and greeting. Assign it to a specific catalog item or set it up as your general receptionist.' },
  { key: 'widget', tint: 'orange', icon: Code2, title: 'Embed on Your Website', link: 'Get Embed Code', href: '/dashboard/widget',
    text: 'Copy one script tag and paste it on your site. Clients can call your AI instantly, 24/7.' },
] as const;

const BENEFITS = [
  { icon: Package, title: 'Live Catalog Items', text: 'AI answers questions from your real catalog' },
  { icon: Calendar, title: 'Auto Bookings', text: 'Clients schedule while they talk' },
  { icon: FileText, title: 'Full Transcripts', text: 'Every call logged & searchable' },
  { icon: TrendingUp, title: 'Live Analytics', text: 'Tracks calls, leads & conversions' },
];

/** Shops sell through a Telegram salesperson: no voice agent or website widget to set up. */
const SHOP_INDUSTRIES = ['fragrance', 'retail'];
const SHOP_STEPS = STEPS.filter(step => step.key !== 'widget').map(step => step.key === 'agent'
  ? { ...step, title: 'Set Up Your AI Salesperson', link: 'Open AI Assistant', href: '/dashboard/assistant',
      text: 'Choose its name, greeting and AI model. It answers buyers on Telegram, shows your products and takes orders for you to approve.' }
  : step);

function SetupRequired({ data }: { data: Overview }) {
  const { business } = useDashboard();
  const shop = SHOP_INDUSTRIES.includes(business?.industry_id ?? '');
  const steps = shop ? SHOP_STEPS : STEPS;
  const missing = data.setup.missing.join(', ');
  const done = steps.filter(step => data.setup[step.key]).length;
  return (
    <div className="space-y-6">
      <ShopSetupCard />
      <div className="relative overflow-hidden rounded-card border border-ink-700 bg-ink-800 p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gradient-to-br from-green-500/20 to-crimson/25 blur-3xl" />
        <div className="relative">
          <IconTile icon={Building2} tint="green" size="lg" />
          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-green-500/40 bg-green-500/10 px-2.5 py-1 text-[11px] font-bold tracking-wider text-green-400">
            <span className="h-1.5 w-1.5 rounded-full bg-green-400" /> SETUP REQUIRED
          </span>
          <h2 className="mt-3 text-2xl font-bold text-white">Welcome to {APP_NAME}</h2>
          <p className="mt-2 max-w-2xl text-sm text-gray-400">
            Your business details are missing. Start by adding your {missing} in Settings — {shop
              ? 'then you’re a few steps away from an AI salesperson that answers your buyers on Telegram 24/7 and takes their orders.'
              : 'then you’re a few steps away from an AI receptionist that answers calls 24/7 and books appointments automatically.'}
          </p>
          <Link href="/dashboard/settings" className="mt-5 inline-flex items-center gap-2 rounded-field bg-primary-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-glow-sm">
            <ArrowRight className="h-4 w-4" /> Complete Business Details
          </Link>
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Complete these steps to go live</h3>
          <span className="text-xs text-muted">{done} / {steps.length} complete</span>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <Card key={step.key} className={cn('relative p-5', data.setup[step.key] && 'border-green-500/40')}>
              <span className="absolute right-4 top-2 font-display text-5xl text-white/[0.05]">{String(index + 1).padStart(2, '0')}</span>
              <IconTile icon={step.icon} tint={step.tint} />
              <div className="mt-4 text-[10px] font-semibold tracking-[0.18em] text-muted">STEP {String(index + 1).padStart(2, '0')}</div>
              <div className="mt-1 text-sm font-semibold text-white">{step.title}</div>
              <p className="mt-2 text-xs leading-relaxed text-gray-400">
                {'text' in step ? step.text : `Your business details are missing: ${missing}. Add them in Settings so the AI and your customers have the right contact information.`}
              </p>
              <Link href={step.href} className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-crimson-bright">{step.link} <ChevronRight className="h-3.5 w-3.5" /></Link>
            </Card>
          ))}
        </div>
      </div>
      <div>
        <div className="label-caps">WHAT YOU GET AFTER SETUP</div>
        <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {BENEFITS.map(({ icon, title, text }) => (
            <Card key={title} className="flex items-center gap-3 p-4">
              <IconTile icon={icon} />
              <div><div className="text-sm font-semibold text-white">{title}</div><div className="text-xs text-muted">{text}</div></div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
