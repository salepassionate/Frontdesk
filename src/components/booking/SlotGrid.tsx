'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatSlotTime, type Slot } from './useSlots';

/** 3-column grid of 30-minute slot chips ("Loading slots..." while fetching). */
export function SlotGrid({ slots, loading, value, onChange, light = false, columns = 3 }: {
  slots: Slot[] | null; loading: boolean; value: Slot | null; onChange: (slot: Slot) => void; light?: boolean; columns?: number;
}) {
  if (loading) return <div className="flex items-center gap-2 py-6 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading slots...</div>;
  if (!slots) return null;
  if (!slots.length) return <p className="py-6 text-sm text-muted">No open times on this day. Try another date.</p>;
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {slots.map(slot => (
        <button key={slot.start} type="button" onClick={() => onChange(slot)}
          className={cn('rounded-lg border px-2 py-2 text-xs font-medium transition',
            value?.start === slot.start ? 'border-crimson bg-crimson text-white'
              : light ? 'border-gray-200 text-gray-700 hover:border-crimson/50' : 'border-ink-600 text-gray-300 hover:border-crimson/50')}>
          {formatSlotTime(slot.time)}
        </button>
      ))}
    </div>
  );
}
