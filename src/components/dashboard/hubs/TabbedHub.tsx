'use client';

import { Suspense, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Tabs } from '@/components/ui/Tabs';

export type HubTab = { id: string; label: string; content: ReactNode };

/** A page of tabs; the active tab lives in ?tab= so links and refresh keep it. */
function HubInner({ tabs }: { tabs: HubTab[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get('tab');
  const active = tabs.find(tab => tab.id === requested) ?? tabs[0];

  const select = (id: string) => router.replace(`${pathname}?tab=${id}`, { scroll: false });

  return (
    <div className="space-y-4">
      <Tabs tabs={tabs.map(({ id, label }) => ({ id, label }))} value={active.id} onChange={select} />
      <div key={active.id}>{active.content}</div>
    </div>
  );
}

export function TabbedHub({ tabs }: { tabs: HubTab[] }) {
  return <Suspense><HubInner tabs={tabs} /></Suspense>;
}
