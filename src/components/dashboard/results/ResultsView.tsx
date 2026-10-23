'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, Bot, Clock, Coins, Filter, Hand, Heart, LineChart as LineIcon, Megaphone, MessageSquare, Moon, Package, ShoppingBag, Star, TrendingUp,
} from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { KpiCard } from '@/components/ui/KpiCard';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import type { Headline, Results } from '@/lib/results';

// Results (src/lib/results.ts): what the AI salesperson achieved on Telegram in the
// last 7, 30 or 90 days. Every number comes from GET /api/results.

const PERIODS = [7, 30, 90] as const;

/** "14s", "2m 5s". */
export function duration(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return seconds % 60 ? `${minutes}m ${seconds % 60}s` : `${minutes}m`;
}
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const compact = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

/** The four headline numbers; the Overview shows a compact version for the last 30 days. */
export function headlineStats(headline: Headline) {
  const { sales, reply, closed } = headline;
  return [
    {
      key: 'sales', icon: ShoppingBag, tint: 'green' as const, label: 'Sales through the AI',
      value: formatPrice(sales.total, sales.currency), hint: sales.orders ? plural(sales.orders, 'approved order') : 'No approved orders yet',
    },
    {
      key: 'conversations', icon: MessageSquare, tint: 'blue' as const, label: 'Conversations',
      value: headline.conversations, hint: 'Buyers who wrote to your bot',
    },
    {
      key: 'reply', icon: Clock, tint: 'purple' as const, label: 'Typical reply time',
      value: reply.median_seconds === null ? '—' : duration(reply.median_seconds),
      hint: reply.within_minute_pct === null ? 'No answers yet' : `${reply.within_minute_pct}% answered within 1 minute`,
    },
    {
      key: 'closed', icon: Moon, tint: 'amber' as const, label: 'Answered while you were closed',
      value: closed.messages, hint: closed.messages ? `${plural(closed.messages, 'message')} from ${plural(closed.chats, 'buyer')}` : 'Outside your opening hours',
    },
  ];
}

export function ResultsView() {
  const toast = useToast();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [data, setData] = useState<Results | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Results>(`/api/results?days=${days}`)); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [days, toast]);
  useEffect(() => { void load(); }, [load]);

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <div>
        <h2 className="text-xl font-bold text-white">Results</h2>
        <p className="mt-1 text-sm text-muted">What your AI salesperson achieved on Telegram.</p>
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
  const { headline, funnel, team, satisfaction, campaigns, products, intents, usage } = data;
  const nothingYet = headline.conversations === 0 && headline.sales.orders === 0 && usage.replies === 0;

  if (nothingYet) {
    return (
      <div className="space-y-5">
        {header}
        <Card>
          <EmptyState icon={MessageSquare} tint="blue" title="No conversations yet — share your bot link to start"
            description={`Nothing in the last ${days} days. When buyers write to your Telegram bot, their chats, orders and your AI's reply times show up here.`}
            action={<Link href="/dashboard/settings" className="text-sm font-medium text-crimson-bright">Telegram settings →</Link>} />
        </Card>
      </div>
    );
  }

  const stages = [
    { label: 'Conversations', count: funnel.conversations, hint: 'Wrote to your bot' },
    { label: 'Interested', count: funnel.interested, hint: 'Comparing, gift, budget or ready to buy; started an order or shared a phone' },
    { label: 'Ordered', count: funnel.ordered, hint: 'Confirmed an order' },
    { label: 'Approved', count: funnel.approved, hint: 'You approved the order' },
  ];
  const topIntent = Math.max(1, ...intents.map(intent => intent.count));

  return (
    <div className="space-y-5">
      {header}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {headlineStats(headline).map(stat => (
          <KpiCard key={stat.key} icon={stat.icon} tint={stat.tint} value={stat.value} label={stat.label} hint={stat.hint} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="pb-5 xl:col-span-2">
          <CardHeader icon={Filter} tint="green" title="From chat to sale" subtitle={`Buyers who wrote in the last ${days} days`} />
          <div className="mt-4 grid gap-3 px-5 sm:grid-cols-4">
            {stages.map((stage, index) => (
              <div key={stage.label} className="rounded-xl border border-ink-700 bg-ink-850 p-4" title={stage.hint}>
                <div className="text-xs text-muted">{stage.label}</div>
                <div className="mt-1 text-2xl font-bold text-white">{stage.count}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-700">
                  <div className="h-full rounded-full bg-gradient-to-r from-crimson to-green-500"
                    style={{ width: funnel.conversations ? `${Math.round((stage.count / funnel.conversations) * 100)}%` : '0%' }} />
                </div>
                <div className="mt-2 text-xs text-gray-400">
                  {index === 0 ? '100%' : `${pct(stage.count, stages[index - 1].count)} of ${stages[index - 1].label.toLowerCase()}`}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="pb-5">
          <CardHeader icon={Hand} tint="orange" title="How often a person stepped in" subtitle="The AI handled the rest on its own" />
          <div className="mt-4 space-y-3 px-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-gray-300">Chats your team answered</span>
              <span className="text-sm font-bold text-white">{team.chats} of {team.conversations} <span className="font-normal text-muted">({pct(team.chats, team.conversations)})</span></span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-gray-300">&quot;Needs a person&quot; alerts</span>
              <span className="text-sm font-bold text-white">{team.alerts}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card className="pb-4">
        <CardHeader icon={LineIcon} title="Day by day" subtitle={`Last ${days} days · conversations & orders`} />
        <div className="mt-4 h-64 px-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.daily} margin={{ top: 5, right: 12, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="#1f1f26" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={16} />
              <YAxis allowDecimals={false} tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#131318', border: '1px solid #2a2a33', borderRadius: 10, fontSize: 12 }} labelStyle={{ color: '#fff' }} />
              <Area type="monotone" dataKey="orders" name="Orders" stroke="#22c55e" fill="#22c55e" fillOpacity={0.15} strokeWidth={2} />
              <Line type="monotone" dataKey="conversations" name="Conversations" stroke="#dc2626" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="pb-5">
          <CardHeader icon={Package} tint="red" title="Top products sold through the AI" subtitle="Approved orders, by revenue" />
          {products.length ? (
            <ul className="mt-3 divide-y divide-ink-700">
              {products.map(product => (
                <li key={product.title} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm text-white">{product.title}</span>
                  <span className="text-xs text-muted">{plural(product.quantity, 'sold')}</span>
                  <span className="w-28 text-right text-sm font-semibold text-white">{formatPrice(product.revenue, headline.sales.currency)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Package} title="No approved sales yet" description="Products appear here once you approve an order from Telegram." className="py-10" />}
        </Card>
        <Card className="pb-5">
          <CardHeader icon={Heart} tint="purple" title="What buyers want" subtitle="What the AI noticed in conversations" />
          {intents.length ? (
            <ul className="mt-4 space-y-3 px-5">
              {intents.map(intent => (
                <li key={intent.intent}>
                  <div className="flex justify-between text-sm"><span className="text-gray-300">{intent.label}</span><span className="font-semibold text-white">{intent.count}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700">
                    <div className="h-full rounded-full bg-purple-500" style={{ width: `${Math.round((intent.count / topIntent) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Heart} title="Nothing noticed yet" description="After a few messages the AI remembers whether a buyer is exploring, comparing or ready to buy." className="py-10" />}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="pb-5">
          <CardHeader icon={Star} tint="amber" title="Satisfaction" subtitle="Ratings buyers gave after an order" />
          <div className="mt-4 px-5">
            {satisfaction.reviews ? (
              <>
                <div className="text-3xl font-bold text-white">{satisfaction.rating?.toFixed(1)} <span className="text-base font-normal text-muted">/ 5</span></div>
                <div className="mt-1 text-xs text-muted">from {plural(satisfaction.reviews, 'rating')}</div>
              </>
            ) : <p className="text-sm text-muted">No ratings in this period yet.</p>}
          </div>
        </Card>
        <Card className="pb-5">
          <CardHeader icon={Megaphone} tint="blue" title="Campaign results" subtitle="Orders confirmed within 7 days of a message"
            action={<Link href="/dashboard/campaigns" className="flex items-center gap-1 text-xs font-medium text-crimson-bright">Campaigns <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          <div className="mt-4 grid grid-cols-2 gap-3 px-5">
            <div><div className="text-2xl font-bold text-white">{campaigns.sent}</div><div className="text-xs text-muted">Messages sent</div></div>
            <div><div className="text-2xl font-bold text-amber-400">{campaigns.orders}</div><div className="text-xs text-muted">Orders after a message</div></div>
          </div>
        </Card>
        <Card className="pb-5">
          <CardHeader icon={Bot} tint="teal" title="AI usage" subtitle={`Last ${days} days`} />
          <ul className="mt-3 space-y-1.5 px-5 text-sm">
            {([
              ['Replies to buyers', usage.replies],
              ['Model calls', usage.model_calls],
              ['Tokens in / out', `${compact(usage.input_tokens)} / ${compact(usage.output_tokens)}`],
              ['Memory updates', usage.memory_updates],
              ['Marketing messages', usage.marketing_sent],
            ] as const).map(([label, value]) => (
              <li key={label} className="flex justify-between"><span className="text-gray-300">{label}</span><span className="font-semibold text-white">{value}</span></li>
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-1.5 px-5 text-xs text-muted">
            <Coins className="h-3.5 w-3.5" />
            {usage.cost_usd === null ? 'Free tier' : `≈ ${formatPrice(usage.cost_usd, 'USD')} in model costs`}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Overview card for fragrance shops: the four headline numbers for the last 30 days. */
export function ResultsSummaryCard() {
  const [headline, setHeadline] = useState<Headline | null>(null);
  useEffect(() => {
    void api<{ headline: Headline }>('/api/results?days=30&summary=1')
      .then(loaded => setHeadline(loaded.headline))
      .catch(() => setHeadline(null));
  }, []);
  if (!headline) return null;
  return (
    <Card className="pb-5">
      <CardHeader icon={TrendingUp} tint="green" title="Your AI salesperson" subtitle="Last 30 days on Telegram"
        action={<Link href="/dashboard/results" className="flex items-center gap-1 text-xs font-medium text-crimson-bright">See results <ArrowRight className="h-3.5 w-3.5" /></Link>} />
      {headline.conversations === 0 && headline.sales.orders === 0 ? (
        <p className="mt-4 px-5 text-sm text-muted">No conversations yet — share your bot link to start.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 px-5 lg:grid-cols-4">
          {headlineStats(headline).map(stat => (
            <div key={stat.key} className="rounded-xl border border-ink-700 bg-ink-850 p-3">
              <div className="text-lg font-bold text-white">{stat.value}</div>
              <div className="text-xs text-muted">{stat.label}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
