import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconTile, type Tint } from './IconTile';

const topBorder: Record<Tint, string> = {
  brand: 'from-brand to-brand-dark', red: 'from-red-500 to-red-700', green: 'from-green-500 to-green-700', orange: 'from-orange-500 to-orange-700',
  purple: 'from-purple-500 to-purple-700', blue: 'from-blue-500 to-blue-700', amber: 'from-amber-500 to-amber-700',
  indigo: 'from-indigo-500 to-indigo-700', teal: 'from-teal-500 to-teal-700', gray: 'from-gray-500 to-gray-700',
};

/** Metric card: 3px coloured top border, icon tile, big number, grey label. */
export function KpiCard({ icon, tint = 'brand', value, label, hint, gradient, className }: {
  icon: LucideIcon; tint?: Tint; value: React.ReactNode; label: string; hint?: React.ReactNode;
  gradient?: string; className?: string;
}) {
  return (
    <div className={cn('relative overflow-hidden rounded-card border border-ink-700 bg-ink-800 p-4 sm:p-5', className)}>
      <div className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', gradient ?? topBorder[tint])} />
      <IconTile icon={icon} tint={tint} />
      <div className="mt-3 text-2xl font-bold sm:mt-4 sm:text-3xl tracking-tight text-white">{value}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
      {hint && <div className="mt-2 text-xs text-gray-400">{hint}</div>}
    </div>
  );
}
