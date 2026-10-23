'use client';

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CalendarDays, Clock, DollarSign, PieChart as PieIcon, ShoppingBag, UserPlus, Users } from 'lucide-react';
import {
  Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { KpiCard } from '@/components/ui/KpiCard';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import type { Analytics } from '@/lib/analytics';

// Analytics (src/lib/analytics.ts): how the business is moving over the last 7, 30 or 90
// days. Every number comes from GET /api/analytics.

const PERIODS = [7, 30, 90] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const OUTCOME_COLOURS: Record<string, string> = { Accepted: '#22c55e', Waiting: '#f59e0b', Rejected: '#dc2626', Cancelled: '#6b7280' };
const AXIS = { fill: '#6b7280', fontSize: 11 };
const TOOLTIP = { contentStyle: { background: '#131318', border: '1px solid #2a2a33', borderRadius: 10, fontSize: 12 }, labelStyle: { color: '#fff' } };

const label = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const compact = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
const hourName = (hour: number) => `${hour % 12 || 12}${hour < 12 ? 'a' : 'p'}`;

/** "+12% vs the first half" / "−5% …", or nothing when there is nothing to compare. */
function trend(change: number | null) {
  if (change === null) return undefined;
  return <span className={change >= 0 ? 'text-green-400' : 'text-red-400'}>{change >= 0 ? '▲' : '▼'} {Math.abs(change)}% vs the first half</span>;
}

export function AnalyticsView() {
  const toast = useToast();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [data, setData] = useState<Analytics | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Analytics>(`/api/analytics?days=${days}`)); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [days, toast]);
  useEffect(() => { void load(); }, [load]);

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <div>
        <h2 className="text-xl font-bold text-white">Analytics</h2>
        <p className="mt-1 text-sm text-muted">How your business is moving, day by day.</p>
      </div>
      <div className="ml-auto flex gap-1.5" role="group" aria-label="Period">
        {PERIODS.map(option => (
          <button key={option} type="button" onClick={() => setDays(option)} aria-pressed={days === option}
            className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
              days === option ? 'border-crimson/50 bg-crimson/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-white')}>
            {option} days
          </button>
        ))}
      </div>
    </div>
  );

  if (!data || data.days !== days) return <div className="space-y-5">{header}<PageSkeleton /></div>;
  const { series, totals, change, outcomes, weekdays, hours, products, currency } = data;
  const nothingYet = Object.values(totals).every(value => value === 0);
  if (nothingYet) {
    return (
      <div className="space-y-5">
        {header}
        <Card><EmptyState icon={BarChart3} tint="blue" title="Nothing to chart yet"
          description={`No chats, orders, customers or bookings in the last ${days} days. Trends appear here as soon as there is activity.`} /></Card>
      </div>
    );
  }

  const chartData = series.map(day => ({ ...day, name: label(day.day) }));
  const outcomeTotal = outcomes.reduce((sum, row) => sum + row.count, 0);
  const busiestDay = [...weekdays].sort((a, b) => b.messages - a.messages)[0];
  const busiestHour = [...hours].sort((a, b) => b.messages - a.messages)[0];
  const hasChats = totals.chats > 0;

  return (
    <div className="space-y-5">
      {header}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={DollarSign} tint="green" value={formatPrice(totals.revenue, currency)} label="Revenue" hint={trend(change.revenue)} />
        <KpiCard icon={ShoppingBag} tint="blue" value={totals.orders} label="Accepted orders" hint={trend(change.orders)} />
        <KpiCard icon={UserPlus} tint="purple" value={totals.customers} label="New customers" hint={trend(change.customers)} />
        <KpiCard icon={Users} tint="amber" value={totals.chats} label="Buyer conversations (daily sum)" hint={trend(change.chats)} />
      </div>

      <Card className="pb-4">
        <CardHeader icon={DollarSign} tint="green" title="Revenue" subtitle={`Last ${days} days`} />
        <div className="mt-4 h-64 px-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 5, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#1f1f26" vertical={false} />
              <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} minTickGap={16} />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={compact} width={48} />
              <Tooltip {...TOOLTIP} formatter={(value: number) => formatPrice(value, currency)} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#22c55e" fill="#22c55e" fillOpacity={0.15} strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="pb-4">
          <CardHeader icon={UserPlus} tint="purple" title="Customers, leads and bookings" subtitle="New each day" />
          <div className="mt-4 h-56 px-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 5, right: 12, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="#1f1f26" vertical={false} />
                <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} minTickGap={16} />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip {...TOOLTIP} />
                <Line type="monotone" dataKey="customers" name="New customers" stroke="#a855f7" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="leads" name="Leads" stroke="#f59e0b" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="bookings" name="Bookings" stroke="#3b82f6" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-4 px-5 pt-2 text-xs text-muted">
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-purple-500" />New customers {totals.customers}</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />Leads {totals.leads}</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-500" />Bookings {totals.bookings}</span>
          </div>
        </Card>

        <Card className="pb-5">
          <CardHeader icon={PieIcon} tint="blue" title="Order outcomes" subtitle="Orders buyers confirmed" />
          {outcomeTotal ? (
            <div className="mt-2 flex flex-wrap items-center gap-4 px-5">
              <div className="h-48 w-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={outcomes} dataKey="count" nameKey="outcome" innerRadius={48} outerRadius={80} paddingAngle={2} stroke="none">
                      {outcomes.map(row => <Cell key={row.outcome} fill={OUTCOME_COLOURS[row.outcome] ?? '#6b7280'} />)}
                    </Pie>
                    <Tooltip {...TOOLTIP} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 text-sm">
                {outcomes.map(row => (
                  <li key={row.outcome} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: OUTCOME_COLOURS[row.outcome] ?? '#6b7280' }} />
                    <span className="text-white">{row.outcome}</span>
                    <span className="text-muted">{row.count} · {Math.round((row.count / outcomeTotal) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <EmptyState icon={ShoppingBag} title="No confirmed orders in this period" description="Outcomes appear once buyers confirm orders." className="py-10" />}
        </Card>
      </div>

      {hasChats && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card className="pb-4">
            <CardHeader icon={CalendarDays} tint="amber" title="Busiest days"
              subtitle={busiestDay?.messages ? `Buyers write most on ${WEEKDAYS[busiestDay.dow]}` : 'Buyer messages by weekday'} />
            <div className="mt-4 h-52 px-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekdays.map(row => ({ name: WEEKDAYS[row.dow], messages: row.messages }))} margin={{ top: 5, right: 12, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke="#1f1f26" vertical={false} />
                  <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                  <Tooltip {...TOOLTIP} cursor={{ fill: '#1f1f26' }} />
                  <Bar dataKey="messages" name="Messages" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="pb-4">
            <CardHeader icon={Clock} tint="teal" title="Busiest hours"
              subtitle={busiestHour?.messages ? `Peak around ${hourName(busiestHour.hour)} (your time zone)` : 'Buyer messages by hour'} />
            <div className="mt-4 h-52 px-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hours.map(row => ({ name: hourName(row.hour), messages: row.messages }))} margin={{ top: 5, right: 12, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke="#1f1f26" vertical={false} />
                  <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} interval={2} />
                  <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                  <Tooltip {...TOOLTIP} cursor={{ fill: '#1f1f26' }} />
                  <Bar dataKey="messages" name="Messages" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {products.length > 0 && (
        <Card className="pb-5">
          <CardHeader icon={ShoppingBag} tint="red" title="Best sellers" subtitle="Accepted orders, by units" />
          <ul className="mt-3 divide-y divide-ink-700">
            {products.map(product => (
              <li key={product.title} className="flex items-center gap-3 px-5 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm text-white">{product.title}</span>
                <span className="text-xs text-muted">{product.quantity} sold</span>
                <span className="w-28 text-right text-sm font-semibold text-white">{formatPrice(product.revenue, currency)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
