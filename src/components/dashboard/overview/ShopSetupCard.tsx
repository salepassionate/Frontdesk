'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Circle, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { IconTile } from '@/components/ui/IconTile';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { checklistItems, type SetupState } from '@/components/dashboard/setup/checklist';
import { api } from '@/lib/api';

/** Overview: "Finish setting up your shop" for perfume shops until the setup wizard is finished or skipped. */
export function ShopSetupCard() {
  const { business } = useDashboard();
  const fragrance = business?.industry_id === 'fragrance';
  const [state, setState] = useState<SetupState | null>(null);

  useEffect(() => {
    if (!fragrance) return;
    api<SetupState>('/api/setup').then(setState).catch(() => setState(null)); // the card is optional; Overview still works
  }, [fragrance]);

  if (!fragrance || !state || state.completed_at) return null;
  const items = checklistItems(state.checklist);
  const done = items.filter(item => item.done).length;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-4">
        <IconTile icon={Sparkles} size="lg" />
        <div className="min-w-[200px] flex-1">
          <div className="text-sm font-semibold text-white">Finish setting up your shop</div>
          <div className="mt-0.5 text-xs text-muted">{done} of {items.length} done — your AI salesperson sells better with everything in place.</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-700">
            <div className="h-full rounded-full bg-crimson transition-all" style={{ width: `${Math.round((done / items.length) * 100)}%` }} />
          </div>
        </div>
        <Link href="/dashboard/setup" className="inline-flex h-10 items-center gap-2 rounded-field bg-primary-gradient px-4 text-sm font-semibold text-white hover:brightness-110">
          Continue setup <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <ul className="mt-4 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
        {items.map(item => (
          <li key={item.label} className="flex items-center gap-2 text-xs">
            {item.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-green-400" /> : <Circle className="h-4 w-4 shrink-0 text-gray-600" />}
            {item.done ? <span className="text-gray-400">{item.label}</span> : <Link href={item.href} className="text-gray-200 hover:underline">{item.label}</Link>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
