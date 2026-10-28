'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** Segmented tab bar; `value` is the active tab id. */
export function Tabs<T extends string>({ tabs, value, onChange, className }: {
  tabs: { id: T; label: React.ReactNode }[]; value: T; onChange: (id: T) => void; className?: string;
}) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  // Keep the active tab visible in a scrolling strip (deep links can select one that is
  // off-screen) — only when the active tab itself changes, never on an unrelated re-render
  // (a callback ref here would re-fire on every render and could scroll the whole page).
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [value]);

  return (
    <div role="tablist" className={cn('flex max-w-full gap-1 overflow-x-auto rounded-xl border border-ink-700 bg-ink-850 p-1', className)}>
      {tabs.map(tab => (
        <button key={tab.id} type="button" role="tab" aria-selected={value === tab.id} onClick={() => onChange(tab.id)}
          ref={value === tab.id ? activeRef : undefined}
          className={cn('shrink-0 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition sm:px-4 sm:py-2',
            value === tab.id ? 'bg-crimson/15 text-white ring-1 ring-crimson/40' : 'text-gray-400 hover:text-gray-200')}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}
