import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'blue';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-primary-gradient text-white shadow-glow-sm hover:brightness-110',
  secondary: 'bg-ink-750 text-gray-200 border border-ink-600 hover:bg-ink-700',
  ghost: 'text-gray-300 hover:bg-ink-750 hover:text-white',
  danger: 'bg-crimson/15 text-crimson-bright border border-crimson/40 hover:bg-crimson/25',
  blue: 'bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 max-sm:h-10 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-sm gap-2',
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; size?: Size; loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, className, children, disabled, ...props }, ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-field font-semibold transition disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant], sizes[size], className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});
