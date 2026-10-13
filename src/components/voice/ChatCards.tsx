'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Home, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatCard, TranscriptLine } from './useVoiceCall';

const SENTENCE_END = /[.!?\u1362]+(?=\s|$)/;
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);

/**
 * Which photo of a narrated tour (the card at `index`) the agent is talking
 * about. Agent transcripts arrive in step with its audio, so the gallery
 * follows the speech: a sentence that shares two or more words with a
 * photo's caption shows that photo; "another view" (said for photos without
 * a caption) moves one on. Without captions, or when the agent speaks in
 * another script than the captions (Amharic speech, English captions), it
 * moves one photo per finished sentence instead. Other cards ignore this.
 */
export function cardProgress(transcript: TranscriptLine[], index: number) {
  const card = transcript[index]?.card;
  if (card?.type !== 'photos') return 0;
  let spoken = '';
  for (const line of transcript.slice(index + 1)) {
    if (line.role === 'user') break;
    if (!line.card) spoken += ` ${line.text}`;
  }
  const sentences = spoken.split(new RegExp(`(?<=${SENTENCE_END.source})`)).map(part => part.trim()).filter(Boolean);
  const captions = (card.captions ?? []).map(caption => words(caption));
  const ethiopic = /[\u1200-\u137f]/;
  const byCaption = captions.some(caption => caption.size > 0)
    && ethiopic.test(spoken) === ethiopic.test((card.captions ?? []).join(' '));
  const last = card.images.length - 1;
  if (!byCaption) return Math.min(sentences.filter(sentence => SENTENCE_END.test(sentence.slice(-1))).length, last);
  let current = 0;
  for (const sentence of sentences) {
    const said = words(sentence);
    let best = -1;
    let bestScore = 1;
    captions.forEach((caption, photo) => {
      const score = [...caption].filter(word => said.has(word)).length;
      if (score > bestScore) { best = photo; bestScore = score; }
    });
    if (best >= 0) current = best;
    else if (/another view/i.test(sentence)) current = Math.min(current + 1, last);
  }
  return current;
}

export function ChatCardView({ card, light, progress = 0 }: { card: ChatCard; light?: boolean; progress?: number }) {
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

  if (card.type === 'photos') return <Gallery card={card} light={light} box={box} titleClass={title} progress={progress} />;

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

function Gallery({ card, light, box, titleClass, progress }: {
  card: Extract<ChatCard, { type: 'photos' }>; light?: boolean; box: string; titleClass: string; progress: number;
}) {
  // Follows the agent's narration until the viewer flips photos themselves.
  const [manual, setManual] = useState<number | null>(null);
  const count = card.images.length;
  const index = manual ?? Math.min(progress, count - 1);
  const go = (step: number) => setManual((index + step + count) % count);
  const caption = card.captions?.[index];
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
      {caption && <p className={cn('px-2.5 pt-2 text-[12px] leading-snug', light ? 'text-gray-700' : 'text-gray-200')}>{caption}</p>}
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
