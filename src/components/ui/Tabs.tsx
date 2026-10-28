'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** Segmented tab bar; `value` is the active tab id. */
export function Tabs<T extends string>({ tabs, value, onChange, className }: {
  tabs: { id: T; label: React.ReactNode }[]; value: T; onChange: (id: T) => void; className?: string;
}) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  // Keep the active tab visible in a scrolling strip (deep links can select one that is
  // off-screen) — only when the active tab itself changes, never on an unrelated re-render
  // (a callback ref here would re-fire on every render and could scroll the whole page).
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [value]);

  // Edge fades tell the user there are more tabs to scroll to — without them a cut-off label
  // (e.g. "Knowledge Base" clipped to "Knowledge") looks like a bug, not a scrollable strip.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setOverflow({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => { el.removeEventListener('scroll', update); observer.disconnect(); };
  }, [tabs.length]);

  return (
    <div className={cn('relative', className)}>
      <div ref={scrollRef} role="tablist" className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-ink-700 bg-ink-850 p-1">
        {tabs.map(tab => (
          <button key={tab.id} type="button" role="tab" aria-selected={value === tab.id} onClick={() => onChange(tab.id)}
            ref={value === tab.id ? activeRef : undefined}
            className={cn('shrink-0 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition sm:px-4 sm:py-2',
              value === tab.id ? 'bg-brand/15 text-white ring-1 ring-brand/40' : 'text-gray-400 hover:text-gray-200')}>
            {tab.label}
          </button>
        ))}
      </div>
      {overflow.left && <div className="pointer-events-none absolute inset-y-0 left-0 w-8 rounded-l-xl bg-gradient-to-r from-ink-850 to-transparent" />}
      {overflow.right && <div className="pointer-events-none absolute inset-y-0 right-0 w-8 rounded-r-xl bg-gradient-to-l from-ink-850 to-transparent" />}
    </div>
  );
}
