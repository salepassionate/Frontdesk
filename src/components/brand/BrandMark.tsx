'use client';

import { BRAND, getActiveTheme } from '@/config/brand';
import { cn } from '@/lib/utils';

export function BrandLogoIcon({
  symbol = BRAND.symbol,
  className = '',
}: {
  symbol?: string;
  className?: string;
}) {
  const theme = getActiveTheme();
  return (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-glow-sm border border-white/20 transition-all',
        `bg-gradient-to-br ${theme.gradientFrom} ${theme.gradientTo}`,
        className
      )}
    >
      <span className="font-black text-sm tracking-tighter">{symbol}</span>
    </span>
  );
}

export function BrandMark({
  name,
  logo,
  caption,
  className = '',
}: {
  name?: string;
  logo?: string;
  caption?: string;
  className?: string;
}) {
  const branded = Boolean(name || logo);
  const displayCaption = caption || (branded ? `POWERED BY ${BRAND.name.toUpperCase()}` : BRAND.tagline.toUpperCase());

  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-ink-800 object-contain" />
      ) : (
        <BrandLogoIcon />
      )}
      <div className="min-w-0 leading-tight">
        {name ? (
          <div className="truncate text-[15px] font-bold text-white">{name}</div>
        ) : (
          <div className="flex items-center gap-1.5 text-[16px] font-extrabold tracking-tight text-white">
            <span>{BRAND.name.toUpperCase()}</span>
            {BRAND.amharicName && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                {BRAND.amharicName}
              </span>
            )}
          </div>
        )}
        <div className="text-[10px] font-medium tracking-[0.14em] text-gray-400 truncate">
          {displayCaption}
        </div>
      </div>
    </div>
  );
}
