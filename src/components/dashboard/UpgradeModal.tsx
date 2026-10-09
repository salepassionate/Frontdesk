'use client';

import { useState } from 'react';
import { AlertTriangle, Check, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import { PLANS, type PlanId } from '@/constants';

/**
 * "Upgrade Your Plan" modal (docs/APP_SPEC.md C19), step 1 (plan choice).
 * The Stripe payment step arrives with plans & billing in Phase 8.
 */
export function UpgradeModal({ currentPlan, alert, onClose }: { currentPlan: PlanId; alert?: string; onClose: () => void }) {
  const toast = useToast();
  const options = (Object.keys(PLANS) as PlanId[]);
  const [choice, setChoice] = useState<PlanId>(currentPlan === 'free' ? 'pro' : 'business');
  return (
    <Modal open onClose={onClose} title="Upgrade Your Plan" subtitle="Unlock more agents and bookings" size="md">
      {alert && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /> {alert}
        </div>
      )}
      <div className="space-y-3">
        {options.map(id => {
          const plan = PLANS[id];
          const current = id === currentPlan;
          return (
            <button key={id} type="button" disabled={current} onClick={() => setChoice(id)}
              className={cn('flex w-full items-center gap-4 rounded-xl border p-4 text-left transition disabled:cursor-default',
                choice === id && !current ? 'border-crimson bg-crimson/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500')}>
              <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border', choice === id && !current ? 'border-crimson bg-crimson' : 'border-ink-500')}>
                {choice === id && !current && <Check className="h-3 w-3 text-white" />}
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
      <Button size="lg" className="mt-5 w-full" onClick={() => toast.success('Plan payments arrive in Phase 8', 'Stripe checkout is built with Plans & Billing.')}>
        <CreditCard className="h-4 w-4" /> Upgrade to {PLANS[choice].name} — ${PLANS[choice].price}/mo
      </Button>
    </Modal>
  );
}
