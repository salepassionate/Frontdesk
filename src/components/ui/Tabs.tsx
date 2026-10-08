'use client';

import { cn } from '@/lib/utils';

/** Segmented tab bar; `value` is the active tab id. */
export function Tabs<T extends string>({ tabs, value, onChange, className }: {
  tabs: { id: T; label: React.ReactNode }[]; value: T; onChange: (id: T) => void; className?: string;
}) {
  return (
    <div role="tablist" className={cn('inline-flex gap-1 rounded-xl border border-ink-700 bg-ink-850 p-1', className)}>
      {tabs.map(tab => (
        <button key={tab.id} type="button" role="tab" aria-selected={value === tab.id} onClick={() => onChange(tab.id)}
          className={cn('rounded-lg px-4 py-2 text-sm font-medium transition',
            value === tab.id ? 'bg-crimson/15 text-white ring-1 ring-crimson/40' : 'text-gray-400 hover:text-gray-200')}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}
