'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Month calendar; past days and the business's closed weekdays are disabled. */
export function Calendar({ value, onChange, closedDays = [], light = false }: {
  value: string | null; onChange: (date: string) => void; closedDays?: number[]; light?: boolean;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const first = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const canGoBack = month > new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" disabled={!canGoBack} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          aria-label="Previous month" className={cn('rounded-lg p-1.5 disabled:opacity-30', light ? 'hover:bg-gray-100' : 'hover:bg-ink-700')}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold">{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}</span>
        <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          aria-label="Next month" className={cn('rounded-lg p-1.5', light ? 'hover:bg-gray-100' : 'hover:bg-ink-700')}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {WEEKDAYS.map(day => <span key={day} className="py-1">{day}</span>)}
        {Array.from({ length: first }, (_, index) => <span key={`pad-${index}`} />)}
        {Array.from({ length: days }, (_, index) => {
          const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
          const iso = isoDate(date);
          const disabled = date < today || closedDays.includes(date.getDay());
          const selected = value === iso;
          return (
            <button key={iso} type="button" disabled={disabled} onClick={() => onChange(iso)}
              className={cn('rounded-lg py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-25',
                selected ? 'bg-crimson text-white' : light ? 'text-gray-800 hover:bg-red-50' : 'text-gray-200 hover:bg-ink-700')}>
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
