import { cn } from '@/lib/utils';

type Tone = 'brand' | 'green' | 'red' | 'orange' | 'purple' | 'blue' | 'amber' | 'indigo' | 'gray' | 'outline';

const tones: Record<Tone, string> = {
  brand: 'bg-brand/15 text-brand-bright',
  green: 'bg-green-500/15 text-green-400',
  red: 'bg-red-500/15 text-red-400',
  orange: 'bg-orange-500/15 text-orange-400',
  purple: 'bg-purple-500/15 text-purple-400',
  blue: 'bg-blue-500/15 text-blue-400',
  amber: 'bg-amber-500/15 text-amber-400',
  indigo: 'bg-indigo-500/15 text-indigo-400',
  gray: 'bg-gray-500/15 text-gray-400',
  outline: 'border border-white/40 text-white',
};

/** Default colours for statuses seen across the app. */
const statusTone: Record<string, Tone> = {
  confirmed: 'outline', completed: 'green', pending: 'orange', cancelled: 'red', canceled: 'red',
  active: 'green', inactive: 'gray', sold: 'purple', suspended: 'red', new: 'blue', contacted: 'orange',
  qualified: 'purple', converted: 'green', lost: 'red', open: 'blue', in_progress: 'orange', resolved: 'green',
  closed: 'gray', paid: 'green', unpaid: 'orange', cash: 'amber', replied: 'green', failed: 'red',
  positive: 'green', neutral: 'gray', negative: 'red',
};

export function StatusPill({ status, tone, dot = false, children, className }: {
  status?: string; tone?: Tone; dot?: boolean; children?: React.ReactNode; className?: string;
}) {
  const resolved = tone ?? statusTone[status ?? ''] ?? 'gray';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize', tones[resolved], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children ?? status?.replaceAll('_', ' ')}
    </span>
  );
}
