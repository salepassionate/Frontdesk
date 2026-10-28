'use client';

import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  ExternalLink,
  Home,
  MapPin,
  Maximize2,
  PhoneCall,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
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
  if (!card) return 0;
  if (card.type !== 'photos' && card.type !== 'presentation') return 0;
  const texts = card.type === 'photos' ? card.captions ?? []
    : (card.slides ?? []).map(slide => [slide.title, slide.subtitle, slide.text, ...(slide.facts ?? []),
      slide.kind === 'cta' ? 'leave your name phone number call back' : ''].join(' '));
  const count = card.type === 'photos' ? (card.images?.length ?? 0) : (card.slides?.length ?? 0);
  let spoken = '';
  for (const line of transcript.slice(index + 1)) {
    if (line.role === 'user') break;
    if (!line.card) spoken += ` ${line.text}`;
  }
  const sentences = spoken.split(new RegExp(`(?<=${SENTENCE_END.source})`)).map(part => part.trim()).filter(Boolean);
  const captions = texts.map(text => words(text));
  // Match words when the captions contain some text in the script being
  // spoken (mixed titles like "Ayat \u12a0\u12eb\u127549" still match English speech).
  const script = /[\u1200-\u137f]/.test(spoken) ? /[\u1200-\u137f]{2}/ : /[a-z]{3}/i;
  const byCaption = captions.some(caption => caption.size > 0) && texts.some(text => script.test(text));
  const last = count - 1;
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

export function ChatCardView({ card, light, progress = 0, onOpen, onApproveAction }: {
  card: ChatCard; light?: boolean; progress?: number; onOpen?: () => void;
  onApproveAction?: (actionId: string) => void;
}) {
  const box = cn('overflow-hidden rounded-xl border', light ? 'border-gray-200 bg-white' : 'border-white/10 bg-white/5');
  const title = light ? 'text-gray-900' : 'text-white';
  const muted = light ? 'text-gray-500' : 'text-gray-400';

  if (card.type === 'briefing') {
    return (
      <div className="w-full rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-4 space-y-3.5 shadow-2xl text-left">
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
            <span className="text-[10px] font-semibold tracking-wider uppercase text-zinc-400">
              Executive Morning Briefing
            </span>
          </div>
          <span className="text-[10px] text-zinc-500 font-mono">
            {new Date(card.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* Tile 1: Inquiries */}
          <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-2.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
              <PhoneCall className="h-3 w-3 text-cyan-400" />
              <span>Inquiries</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tracking-tight text-white">{card.stats.calls_count}</span>
              <span className="text-[10px] text-emerald-400 font-medium">({card.stats.booked_count} booked)</span>
            </div>
          </div>

          {/* Tile 2: Sentiment */}
          <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-2.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
              <Sparkles className="h-3 w-3 text-amber-400" />
              <span>Sentiment</span>
            </div>
            <div className="mt-1 text-sm font-semibold text-zinc-100 truncate">
              {card.stats.sentiment || 'Optimal'}
            </div>
          </div>

          {/* Tile 3: Collected Revenue */}
          <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-2.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
              <DollarSign className="h-3 w-3 text-emerald-400" />
              <span>Revenue</span>
            </div>
            <div className="mt-1 text-sm font-bold text-emerald-400">
              {card.stats.revenue.toLocaleString()} {card.currency}
            </div>
          </div>

          {/* Tile 4: Upcoming Bookings */}
          <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-2.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
              <Calendar className="h-3 w-3 text-purple-400" />
              <span>Upcoming</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tracking-tight text-white">{card.stats.upcoming_count}</span>
              <span className="text-[10px] text-zinc-500">scheduled</span>
            </div>
          </div>
        </div>

        {card.summary && (
          <p className="text-[11px] text-zinc-400 leading-relaxed border-t border-white/[0.06] pt-2.5">
            {card.summary}
          </p>
        )}
      </div>
    );
  }

  if (card.type === 'action_card') {
    const isApplied = card.status === 'applied';
    const isRejected = card.status === 'rejected';
    const isPending = !isApplied && !isRejected;

    return (
      <div
        className={cn(
          'w-full rounded-2xl border p-4 space-y-3 shadow-2xl transition-all duration-300 text-left backdrop-blur-xl',
          isApplied
            ? 'border-emerald-500/30 bg-emerald-950/20'
            : isRejected
              ? 'border-zinc-800 bg-zinc-950/50 opacity-60'
              : 'border-cyan-500/30 bg-white/[0.03] ring-1 ring-cyan-500/10',
        )}
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
          <div className="flex items-center gap-1.5">
            {isApplied ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Approved & Live
              </span>
            ) : isRejected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                <XCircle className="h-3 w-3" /> Cancelled
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                Action Proposed
              </span>
            )}
          </div>
          <span className="text-[10px] text-zinc-500 font-mono">Executive Action</span>
        </div>

        <div>
          <h4 className="text-[13px] font-semibold text-white tracking-tight">{card.title}</h4>
          <p className="mt-1 text-[11px] text-zinc-300 leading-relaxed">{card.description}</p>
        </div>

        {card.summaryLines && card.summaryLines.length > 0 && (
          <div className="rounded-xl border border-white/[0.06] bg-black/40 p-2.5 space-y-1">
            {card.summaryLines.map((line, idx) => (
              <div key={idx} className="flex items-center gap-2 text-[11px] text-zinc-200">
                <span className="text-cyan-400 font-bold">•</span>
                <span>{line}</span>
              </div>
            ))}
          </div>
        )}

        {isPending && (
          <div className="pt-2 flex items-center justify-between gap-2 border-t border-white/[0.06]">
            <span className="text-[10px] text-zinc-400">
              Say &ldquo;Jarvis, approve&rdquo; or click:
            </span>
            <button
              type="button"
              onClick={() => onApproveAction?.(card.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-black shadow-lg active:scale-95 transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Approve</span>
            </button>
          </div>
        )}

        {isApplied && (
          <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-400 border-t border-emerald-500/20">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Updated live in your database and active receptionist.</span>
          </div>
        )}
      </div>
    );
  }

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

  if (card.type === 'presentation') {
    const cover = card.slides.find(slide => slide.image)?.image ?? '';
    return (
      <button type="button" onClick={onOpen} className={cn(box, 'flex w-full items-center gap-3 p-2 text-left transition hover:opacity-90')}>
        <Thumb src={cover} light={light} className="h-14 w-20" />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[13px] font-semibold', title)}>{card.business_name}</span>
          <span className={cn('flex items-center gap-1 text-[11px]', muted)}><Play className="h-3 w-3" /> Presentation · {card.slides.length} slides</span>
        </span>
        <Maximize2 className={cn('h-4 w-4 shrink-0', muted)} />
      </button>
    );
  }

  if (card.type === 'photos') return <Gallery card={card} light={light} box={box} titleClass={title} progress={progress} onOpen={onOpen} />;

  if (card.type === 'compare') {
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

  return null;
}

function Gallery({ card, light, box, titleClass, progress, onOpen }: {
  card: Extract<ChatCard, { type: 'photos' }>; light?: boolean; box: string; titleClass: string; progress: number; onOpen?: () => void;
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
        {onOpen && <button onClick={onOpen} aria-label="Full screen" className="absolute right-1.5 top-1.5 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"><Maximize2 className="h-3.5 w-3.5" /></button>}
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
