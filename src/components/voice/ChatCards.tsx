'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Home, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatCard } from './useVoiceCall';

/**
 * Cards the AI shows in the conversation while it talks (AI Skills Phase B):
 * matching listings, a listing's photos, or a two-listing comparison.
 * Links open the public item page in a new tab (the widget may be framed).
 */
export function ChatCardView({ card, light }: { card: ChatCard; light?: boolean }) {
  const box = cn('overflow-hidden rounded-xl border', light ? 'border-gray-200 bg-white' : 'border-white/10 bg-white/5');
  const title = light ? 'text-gray-900' : 'text-white';
  const muted = light ? 'text-gray-500' : 'text-gray-400';

  if (card.type === 'properties') {
    return (
      <div className="w-full space-y-2">
        {card.items.map(item => (
          <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className={cn(box, 'flex gap-3 p-2 transition hover:opacity-90')}>
            <Thumb src={item.image} light={light} className="h-16 w-20" />
            <div className="min-w-0 flex-1 py-0.5">
              <div className={cn('truncate text-[13px] font-semibold', title)}>{item.title}</div>
              {item.location && <div className={cn('flex items-center gap-1 truncate text-[11px]', muted)}><MapPin className="h-3 w-3 shrink-0" />{item.location}</div>}
              <div className={cn('mt-0.5 truncate text-[11px]', muted)}>{item.facts.join(' · ')}</div>
              <div className="mt-0.5 flex items-center gap-2 text-[12px]">
                {item.price && <span className={cn('font-semibold', title)}>{item.price}</span>}
                {item.status === 'sold' && <span className="rounded-full bg-gray-500/20 px-1.5 text-[10px] text-gray-400">Sold out</span>}
              </div>
            </div>
          </a>
        ))}
      </div>
    );
  }

  if (card.type === 'photos') return <Gallery card={card} light={light} box={box} titleClass={title} />;

  return (
    <div className={cn(box, 'w-full')}>
      <div className="grid grid-cols-[72px_1fr_1fr] gap-px">
        <span />
        {card.items.map(item => (
          <a key={item.url} href={item.url} target="_blank" rel="noreferrer" className="p-1.5">
            <Thumb src={item.image} light={light} className="h-14 w-full" />
            <div className={cn('mt-1 line-clamp-2 text-[11px] font-semibold leading-tight', title)}>{item.title}</div>
          </a>
        ))}
        {card.rows.map(row => (
          <div key={row.label} className={cn('contents text-[11px]')}>
            <span className={cn('border-t px-2 py-1.5 font-medium', light ? 'border-gray-100 text-gray-500' : 'border-white/10 text-gray-400')}>{row.label}</span>
            {row.values.map((value, index) => (
              <span key={index} className={cn('border-t px-1.5 py-1.5', light ? 'border-gray-100 text-gray-800' : 'border-white/10 text-gray-100')}>{value}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Gallery({ card, light, box, titleClass }: {
  card: Extract<ChatCard, { type: 'photos' }>; light?: boolean; box: string; titleClass: string;
}) {
  const [index, setIndex] = useState(0);
  const count = card.images.length;
  const go = (step: number) => setIndex(current => (current + step + count) % count);
  return (
    <div className={cn(box, 'w-full')}>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- user uploads of any size */}
        <img src={card.images[index]} alt={`${card.title} photo ${index + 1} of ${count}`} className="h-44 w-full object-cover" />
        {count > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => go(1)} aria-label="Next photo" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"><ChevronRight className="h-4 w-4" /></button>
            <span className="absolute bottom-1.5 right-2 rounded-full bg-black/50 px-1.5 text-[10px] text-white">{index + 1}/{count}</span>
          </>
        )}
      </div>
      <a href={card.url} target="_blank" rel="noreferrer" className={cn('flex items-center justify-between px-2.5 py-2 text-[12px] font-semibold', titleClass)}>
        {card.title}<ExternalLink className={cn('h-3.5 w-3.5', light ? 'text-gray-400' : 'text-gray-500')} />
      </a>
    </div>
  );
}

function Thumb({ src, light, className }: { src: string; light?: boolean; className: string }) {
  if (!src) {
    return <span className={cn('flex shrink-0 items-center justify-center rounded-lg', light ? 'bg-gray-100 text-gray-400' : 'bg-white/5 text-gray-500', className)}><Home className="h-5 w-5" /></span>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- user uploads of any size
  return <img src={src} alt="" className={cn('shrink-0 rounded-lg object-cover', className)} />;
}
