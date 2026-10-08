import type { LucideIcon } from 'lucide-react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconTile, type Tint } from './IconTile';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-card bg-ink-800', className)} />;
}

/** Dashboard loading state: 4 small cards + 1 big (APP_SPEC §1.3). */
export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32" />)}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-7 w-7 animate-spin text-crimson', className)} />;
}

export function EmptyState({ icon, tint = 'gray', title, description, action, className }: {
  icon: LucideIcon; tint?: Tint; title: string; description?: string; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-16 text-center', className)}>
      <IconTile icon={icon} tint={tint} size="lg" />
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action}
    </div>
  );
}
