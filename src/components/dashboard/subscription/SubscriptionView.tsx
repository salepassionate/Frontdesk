'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot, CalendarDays, Check, CreditCard, Globe, Info, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { UpgradeModal } from '@/components/dashboard/UpgradeModal';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { PlanState } from '@/lib/plans';
import { PLANS, WEBSITE_BUILDER_PRICE, type PlanId, formatPlanPrice } from '@/constants';

type Data = {
  state: PlanState;
  website: { subscription_status: string; subscription_period_end: string | null; is_published: boolean; slug: string } | null;
  checkout: 'chapa' | 'dev' | 'none';
};

const date = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });

function Usage({ icon: Icon, label, used, max, onUpgrade, noun }: {
  icon: typeof Bot; label: string; used: number; max: number | null; onUpgrade: () => void; noun: string;
}) {
  const ratio = max ? Math.min(1, used / max) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 text-gray-200"><Icon className="h-4 w-4 text-crimson-bright" /> {label}</span>
        <span className="font-semibold text-white">{used} / {max ?? '∞'}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-700">
        <div className={cn('h-full rounded-full', ratio >= 1 ? 'bg-crimson' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-green-500')} style={{ width: `${max ? ratio * 100 : 4}%` }} />
      </div>
      {max !== null && used >= max && (
        <div className="mt-1.5 text-xs text-crimson-bright">{noun} limit reached · <button onClick={onUpgrade} className="underline">Upgrade</button></div>
      )}
    </div>
  );
}

/** Plan & Billing (APP_SPEC C19). */
export function SubscriptionView() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/subscription')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function cancel() {
    try { await api('/api/subscription/cancel', { method: 'POST' }); toast.success('Plan canceled', 'It stays active until the end of the paid period.'); setConfirmCancel(false); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  if (!data) return <PageSkeleton />;
  const { state } = data;
  const plan = PLANS[state.plan];
  const near = (used: number, max: number | null) => max !== null && used / max >= 0.8;
  const approaching = near(state.agents, state.limits.agents) || near(state.bookings, state.limits.bookings);
  const site = data.website;
  const siteActive = site?.subscription_status === 'active' && site.subscription_period_end && new Date(site.subscription_period_end) > new Date();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div><h2 className="text-lg font-semibold text-white">Subscription &amp; Plans</h2><p className="text-sm text-muted">Manage your plan and usage</p></div>
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
      </div>

      {approaching && (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-amber-500/30 bg-amber-500/10 p-4">
          <Info className="h-5 w-5 text-amber-400" />
          <div className="flex-1"><div className="font-semibold text-amber-200">Approaching limits</div>
            <div className="text-sm text-amber-100/80">You&apos;re using most of your {plan.name} plan allowance. Upgrade to avoid interruptions.</div></div>
          {state.plan !== 'business' && <Button size="sm" onClick={() => setUpgrade(true)}><CreditCard className="h-3.5 w-3.5" /> View upgrade options</Button>}
        </div>
      )}

      <Card className="p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-crimson/15 text-crimson-bright"><Sparkles className="h-5 w-5" /></span>
          <div className="flex-1">
            <div className="flex items-center gap-2 text-lg font-semibold text-white">{plan.name} Plan
              <span className={cn('rounded-full px-2 text-[11px]', state.status === 'canceled' ? 'bg-amber-500/15 text-amber-300' : 'bg-green-500/15 text-green-400')}>{state.status === 'canceled' ? 'Canceled' : 'Active'}</span>
            </div>
            <div className="text-sm text-muted">
              {state.plan === 'free' ? 'Free forever'
                : state.status === 'canceled' ? `${formatPlanPrice(plan.price)}/month · Ends ${date(state.periodEnd!)} — then Free`
                  : `${formatPlanPrice(plan.price)}/month · Renews ${date(state.periodEnd!)}`}
            </div>
          </div>
          <div className="flex gap-2">
            {state.plan !== 'business' && <Button size="sm" onClick={() => setUpgrade(true)}><Sparkles className="h-3.5 w-3.5" /> Upgrade</Button>}
            {state.plan !== 'free' && state.status === 'active' && <Button size="sm" variant="ghost" onClick={() => setConfirmCancel(true)}>Cancel plan</Button>}
          </div>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <Usage icon={Bot} label="AI Agents" used={state.agents} max={state.limits.agents} onUpgrade={() => setUpgrade(true)} noun="Agent" />
          <Usage icon={CalendarDays} label={state.plan === 'free' ? 'Bookings (total)' : 'Bookings this period'} used={state.bookings} max={state.limits.bookings} onUpgrade={() => setUpgrade(true)} noun="Booking" />
        </div>
        {data.checkout === 'dev' && <p className="mt-4 text-xs text-amber-300/80">Local test checkout is on (DEV_FREE_CHECKOUT=1): upgrades activate without payment.</p>}
      </Card>

      <div>
        <div className="label-caps mb-3">All Plans</div>
        <div className="grid gap-4 md:grid-cols-3">
          {(Object.keys(PLANS) as PlanId[]).map(id => {
            const option = PLANS[id];
            const current = id === state.plan;
            return (
              <Card key={id} className={cn('relative flex flex-col p-5', current && 'border-crimson/60')}>
                {current && <span className="absolute right-4 top-4 rounded-full bg-crimson/15 px-2 text-[11px] text-crimson-bright">Current</span>}
                <div className="text-sm font-semibold text-white">{option.name}</div>
                <div className="mt-2 text-3xl font-bold text-white">{option.price ? formatPlanPrice(option.price) : 'Free'}{option.price > 0 && <span className="text-sm font-normal text-muted">/month</span>}</div>
                <ul className="mt-4 flex-1 space-y-2">{option.features.map(feature => <li key={feature} className="flex items-center gap-2 text-sm text-gray-300"><Check className="h-4 w-4 text-green-400" />{feature}</li>)}</ul>
                {!current && id !== 'free' && (
                  <Button className={cn('mt-5 w-full', id === 'business' && 'bg-none bg-purple-600 hover:bg-purple-500')} onClick={() => setUpgrade(true)}>Upgrade</Button>
                )}
              </Card>
            );
          })}
        </div>
      </div>

      <Card className="flex flex-wrap items-center gap-4 p-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400"><Globe className="h-5 w-5" /></span>
        <div className="flex-1">
          <div className="font-semibold text-white">Website Builder add-on · {formatPlanPrice(WEBSITE_BUILDER_PRICE)}/month</div>
          <div className="text-sm text-muted">
            {siteActive ? `Active until ${date(site!.subscription_period_end!)} · ${site!.is_published ? `live at /sites/${site!.slug}` : 'not published'}` : 'Design for free; pay when you publish your website.'}
          </div>
        </div>
        <Link href="/dashboard/website" className="text-sm font-medium text-crimson-bright hover:underline">Open Website Builder →</Link>
      </Card>

      {upgrade && <UpgradeModal currentPlan={state.plan} onClose={() => setUpgrade(false)} onUpgraded={() => void load()} />}
      <Modal open={confirmCancel} onClose={() => setConfirmCancel(false)} size="sm" title="Cancel your plan?"
        subtitle={state.periodEnd ? `${plan.name} stays active until ${date(state.periodEnd)}, then you move to Free.` : ''}
        footer={<><Button variant="ghost" onClick={() => setConfirmCancel(false)}>Keep plan</Button><Button variant="danger" onClick={() => void cancel()}>Cancel plan</Button></>}>
        <p className="text-sm text-gray-400">On Free you can keep 1 agent and 5 bookings in total; extra agents stay but new ones can&apos;t be added.</p>
      </Modal>
    </div>
  );
}
