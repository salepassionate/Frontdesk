'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Check, CreditCard, Shield } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { StripeCheckout } from '@/components/payments/StripeCheckout';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { PLANS, type PlanId } from '@/constants';

/**
 * "Upgrade Your Plan" (APP_SPEC C19, Flow 16): step 1 choose a plan, step 2
 * pay on the platform Stripe account. Locally, without platform keys, the
 * test checkout (DEV_FREE_CHECKOUT=1) activates the plan for free.
 */
export function UpgradeModal({ currentPlan, alert, onClose, onUpgraded }: {
  currentPlan: PlanId; alert?: string; onClose: () => void; onUpgraded?: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const options = Object.keys(PLANS) as PlanId[];
  const [choice, setChoice] = useState<'pro' | 'business'>(currentPlan === 'pro' ? 'business' : 'pro');
  const [intent, setIntent] = useState<{ clientSecret: string; publishableKey: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function done(testCheckout = false) {
    toast.success(`Welcome to ${PLANS[choice].name}!`, testCheckout ? 'Activated with the local test checkout — no charge.' : 'Your new limits are active.');
    router.refresh();
    onUpgraded?.();
    onClose();
  }

  async function upgrade() {
    setBusy(true);
    try {
      const result = await api<{ activated: boolean; testCheckout?: boolean; clientSecret?: string; publishableKey?: string }>(
        '/api/subscription/upgrade', { method: 'POST', body: { plan: choice } },
      );
      if (result.activated) await done(result.testCheckout);
      else setIntent({ clientSecret: result.clientSecret!, publishableKey: result.publishableKey! });
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Upgrade Your Plan" subtitle="Unlock more agents and bookings" size="md">
      {intent ? (
        <div className="space-y-4">
          <p className="flex items-center gap-1.5 text-xs text-muted"><Shield className="h-3.5 w-3.5" /> Payments secured by Stripe · SSL encrypted</p>
          <StripeCheckout clientSecret={intent.clientSecret} publishableKey={intent.publishableKey} payLabel={`Pay $${PLANS[choice].price}/mo`}
            onPaid={async paymentIntentId => {
              await api('/api/subscription/confirm', { method: 'POST', body: { paymentIntentId } });
              await done();
            }} />
          <button type="button" onClick={() => setIntent(null)} className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to plans</button>
        </div>
      ) : (
        <>
          {alert && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /> {alert}
            </div>
          )}
          <div className="space-y-3">
            {options.map(id => {
              const plan = PLANS[id];
              const current = id === currentPlan;
              const selectable = id !== 'free' && !current;
              return (
                <button key={id} type="button" disabled={!selectable} onClick={() => selectable && setChoice(id as 'pro' | 'business')}
                  className={cn('flex w-full items-center gap-4 rounded-xl border p-4 text-left transition disabled:cursor-default',
                    choice === id && selectable ? 'border-crimson bg-crimson/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500')}>
                  <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border', choice === id && selectable ? 'border-crimson bg-crimson' : 'border-ink-500')}>
                    {choice === id && selectable && <Check className="h-3 w-3 text-white" />}
                  </span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">{plan.name}{current && <span className="rounded-full bg-ink-700 px-2 text-[10px] text-gray-300">Current</span>}</span>
                    <span className="text-xs text-muted">{plan.features.slice(0, 2).join(' · ')}</span>
                  </span>
                  <span className="text-sm font-bold text-white">{plan.price ? `$${plan.price}/mo` : 'Free'}</span>
                </button>
              );
            })}
          </div>
          <Button size="lg" className="mt-5 w-full" loading={busy} onClick={() => void upgrade()}>
            <CreditCard className="h-4 w-4" /> Upgrade to {PLANS[choice].name} — ${PLANS[choice].price}/mo
          </Button>
        </>
      )}
    </Modal>
  );
}
