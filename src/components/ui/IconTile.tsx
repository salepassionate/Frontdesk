import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Tint = 'brand' | 'green' | 'orange' | 'purple' | 'blue' | 'amber' | 'indigo' | 'teal' | 'gray' | 'red';

export const tintClasses: Record<Tint, string> = {
  brand: 'bg-brand/15 text-brand-bright',
  red: 'bg-red-500/15 text-red-400',
  green: 'bg-green-500/15 text-green-400',
  orange: 'bg-orange-500/15 text-orange-400',
  purple: 'bg-purple-500/15 text-purple-400',
  blue: 'bg-blue-500/15 text-blue-400',
  amber: 'bg-amber-500/15 text-amber-400',
  indigo: 'bg-indigo-500/15 text-indigo-400',
  teal: 'bg-teal-500/15 text-teal-400',
  gray: 'bg-gray-500/15 text-gray-400',
};

/** Small rounded square with a tinted background, used beside titles and in KPI cards. */
export function IconTile({ icon: Icon, tint = 'brand', size = 'md', className }: {
  icon: LucideIcon; tint?: Tint; size?: 'sm' | 'md' | 'lg'; className?: string;
}) {
  const box = size === 'sm' ? 'h-7 w-7 rounded-md' : size === 'lg' ? 'h-11 w-11 rounded-xl' : 'h-9 w-9 rounded-lg';
  const glyph = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center', box, tintClasses[tint], className)}>
      <Icon className={glyph} />
    </span>
  );
}
