import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { IconTile, type Tint } from './IconTile';
import type { LucideIcon } from 'lucide-react';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-ink-700 bg-ink-800', className)} {...props} />;
}

/** Card heading row: optional icon tile, title, subtitle and right-side action. */
export function CardHeader({ icon, tint = 'brand', title, subtitle, action, className }: {
  icon?: LucideIcon; tint?: Tint; title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-5 pt-5', className)}>
      <div className="flex items-center gap-3">
        {icon && <IconTile icon={icon} tint={tint} />}
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
