'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Search, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { IconTile, type Tint } from '@/components/ui/IconTile';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { PLATFORM_CURRENCY } from '@/constants';

// Shared building blocks for the admin panel pages (APP_SPEC G0–G12).

export function useAdmin<T>(resource: string) {
  const toast = useToast();
  const [data, setData] = useState<T | null>(null);
  const load = useCallback(async () => {
    try { setData(await api<T>(`/api/admin/${resource}`)); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [resource, toast]);
  useEffect(() => { void load(); }, [load]);
  return [data, load] as const;
}

export function AdminHeader({ icon, title, count, subtitle, action }: {
  icon: LucideIcon; title: string; count?: number; subtitle: string; action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <IconTile icon={icon} tint="brand" size="lg" />
      <div>
        <div className="flex items-center gap-2"><h1 className="text-xl font-bold text-white">{title}</h1>
          {count !== undefined && <span className="rounded-full bg-brand/15 px-2.5 text-xs font-semibold text-brand-bright">{count}</span>}</div>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, tint = 'brand', hint }: { label: string; value: ReactNode; tint?: Tint; hint?: string }) {
  const border: Record<Tint, string> = {
    brand: 'from-brand to-brand-dark', red: 'from-red-500 to-red-700', green: 'from-green-500 to-green-700', orange: 'from-orange-500 to-orange-700', purple: 'from-purple-500 to-purple-700',
    blue: 'from-blue-500 to-blue-700', amber: 'from-amber-500 to-amber-700', indigo: 'from-indigo-500 to-indigo-700', teal: 'from-teal-500 to-teal-700', gray: 'from-gray-500 to-gray-700',
  };
  return (
    <div className="relative overflow-hidden rounded-card border border-ink-700 bg-ink-800 p-5">
      <div className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', border[tint])} />
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-2 text-2xl font-bold text-white">{value}</div>
      {hint && <div className="mt-1 text-xs text-gray-500">{hint}</div>}
    </div>
  );
}

export function Pills<T extends string>({ options, value, onChange }: { options: { id: T; label: string; count?: number }[]; value: T; onChange: (id: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(option => (
        <button key={option.id} onClick={() => onChange(option.id)}
          className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
            value === option.id ? 'border-brand/50 bg-brand/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-white')}>
          {option.label}{option.count !== undefined && ` (${option.count})`}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="relative block w-full max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
      <input className="field pl-9" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

export type Column<T> = { label: string; render: (row: T) => ReactNode; className?: string };

export function DataTable<T extends object>({ rows, columns, empty, onRow, keyOf }: {
  rows: T[]; columns: Column<T>[]; empty: string; onRow?: (row: T) => void; keyOf?: (row: T, index: number) => string;
}) {
  return (
    <Card className="overflow-hidden">
      {rows.length === 0 ? <EmptyState icon={Search} title={empty} /> : (
        <Table>
          <thead><tr>{columns.map(column => <Th key={column.label} className={column.className}>{column.label}</Th>)}</tr></thead>
          <tbody>
            {rows.map((row, index) => (
              <Tr key={keyOf ? keyOf(row, index) : (row as { id?: string }).id ?? index} onClick={onRow ? () => onRow(row) : undefined} className={onRow ? 'cursor-pointer' : undefined}>
                {columns.map(column => <Td key={column.label} className={column.className}>{column.render(row)}</Td>)}
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

export function Loading() { return <PageSkeleton />; }

export const day = (value: string | null | undefined) => (value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
export const dateTime = (value: string | null | undefined) => (value ? new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
export const money = (amount: number, currency: string = PLATFORM_CURRENCY) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
export const duration = (seconds: number | null) => (seconds == null ? '—' : `${Math.floor(seconds / 60)}m ${seconds % 60}s`);
export const matches = (query: string, ...values: unknown[]) => !query.trim() || values.some(value => String(value ?? '').toLowerCase().includes(query.trim().toLowerCase()));
