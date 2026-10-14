'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Home, Loader2, MapPin, Phone, X } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { trafficSource } from '@/lib/traffic';
import { cardProgress } from './ChatCards';
import type { ChatCard, PresentationSlide, TranscriptLine } from './useVoiceCall';

/**
 * Full-screen presenter for the agent's presentation and photo-tour cards.
 * It opens by itself when such a card arrives, follows the narration
 * (cardProgress) until the viewer flips slides themselves, and closes with
 * ✕ / Esc (the chat goes on). Inside the embed iframe it asks the host page
 * to stretch the iframe over the whole window while open.
 */
export function Presenter({ transcript, lineId, onClose }: { transcript: TranscriptLine[]; lineId: string; onClose: () => void }) {
  const index = transcript.findIndex(line => line.id === lineId);
  const card = transcript[index]?.card;
  const progress = cardProgress(transcript, index);
  const [manual, setManual] = useState<number | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  // Once per opening: stretch the embed iframe and listen for Esc.
  useEffect(() => {
    const framed = window.parent !== window;
    if (framed) window.parent.postMessage({ type: 'callflow:fullscreen', on: true }, '*');
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (framed) window.parent.postMessage({ type: 'callflow:fullscreen', on: false }, '*');
    };
  }, []);

  if (!card || (card.type !== 'presentation' && card.type !== 'photos')) return null;
  const slides = toSlides(card);
  const count = slides.length;
  const current = Math.min(manual ?? progress, count - 1);
  const go = (step: number) => setManual((current + step + count) % count);
  const slide = slides[current];

  return (
    <div role="dialog" aria-modal="true" aria-label={card.type === 'presentation' ? `${card.business_name} presentation` : `${card.title} photos`}
      className="fixed inset-0 z-[2147483000] flex flex-col bg-black/95 text-white">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{card.type === 'presentation' ? card.business_name : card.title}</span>
        <span className="text-xs text-gray-400">{current + 1} / {count}</span>
        <button onClick={onClose} aria-label="Close presentation" className="rounded-full bg-white/10 p-2 hover:bg-white/20"><X className="h-5 w-5" /></button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4 md:px-16">
        {count > 1 && <button onClick={() => go(-1)} aria-label="Previous slide" className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-2 hover:bg-white/20 md:left-4"><ChevronLeft className="h-6 w-6" /></button>}
        <SlideView key={current} slide={slide} businessId={card.type === 'presentation' ? card.business_id : ''}
          interest={[...new Set(slides.filter(item => item.kind === 'listing').map(item => item.title))].join(', ')} />
        {count > 1 && <button onClick={() => go(1)} aria-label="Next slide" className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-2 hover:bg-white/20 md:right-4"><ChevronRight className="h-6 w-6" /></button>}
      </div>

      <div className="flex justify-center gap-1.5 pb-4">
        {slides.map((_, dot) => (
          <button key={dot} onClick={() => setManual(dot)} aria-label={`Slide ${dot + 1}`}
            className={cn('h-1.5 rounded-full transition-all', dot === current ? 'w-6 bg-white' : 'w-1.5 bg-white/40')} />
        ))}
      </div>
    </div>
  );
}

function toSlides(card: Extract<ChatCard, { type: 'presentation' | 'photos' }>): PresentationSlide[] {
  if (card.type === 'presentation') return card.slides;
  return card.images.map((image, at) => ({ kind: 'listing', title: card.title, text: card.captions?.[at] ?? '', image, url: card.url }));
}

function SlideView({ slide, businessId, interest }: { slide: PresentationSlide; businessId: string; interest: string }) {
  if (slide.kind === 'cta') return <LeadSlide slide={slide} businessId={businessId} interest={interest} />;
  if (!slide.image) {
    return (
      <div className="max-w-2xl text-center">
        <h2 className="font-display text-3xl md:text-5xl">{slide.title}</h2>
        {slide.text && <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-gray-200 md:text-lg">{slide.text}</p>}
      </div>
    );
  }
  return (
    <div className="flex h-full w-full max-w-6xl flex-col gap-4 md:flex-row md:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- the business's own uploads */}
      <img src={slide.image} alt={slide.text || slide.title} className="min-h-0 w-full flex-1 rounded-2xl object-contain md:h-full md:w-auto md:flex-[3]" />
      <div className="shrink-0 md:flex-[2]">
        <h2 className="text-2xl font-bold md:text-4xl">{slide.title}</h2>
        {slide.subtitle && <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-300"><MapPin className="h-4 w-4" />{slide.subtitle}</p>}
        {!!slide.facts?.length && <p className="mt-2 text-sm text-gray-300">{slide.facts.join(' · ')}</p>}
        {slide.price && <p className="mt-3 text-xl font-semibold">{slide.price}</p>}
        {slide.text && <p className="mt-3 text-sm leading-relaxed text-gray-200 md:text-base">{slide.text}</p>}
        {slide.url && <a href={slide.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm text-gray-300 underline-offset-4 hover:underline">View details <ExternalLink className="h-3.5 w-3.5" /></a>}
      </div>
    </div>
  );
}

function LeadSlide({ slide, businessId, interest }: { slide: PresentationSlide; businessId: string; interest: string }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try { await api('/api/public/leads', { method: 'POST', body: { businessId, name, phone, interest, trafficSource: trafficSource() } }); setDone(true); }
    catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-green-400" />
        <h2 className="mt-4 text-3xl font-bold">Thank you, {name.split(' ')[0]}!</h2>
        <p className="mt-2 text-gray-300">Our sales team will call you on {phone} soon.</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white/5 p-6 text-center md:p-8">
      <Home className="mx-auto h-10 w-10 text-gray-300" />
      <h2 className="mt-3 text-3xl font-bold">{slide.title}</h2>
      {slide.text && <p className="mt-2 text-gray-300">{slide.text}</p>}
      <input value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={120} placeholder="Your name" autoComplete="name"
        className="mt-6 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white placeholder:text-gray-400 outline-none focus:border-white/60" />
      <input value={phone} onChange={event => setPhone(event.target.value)} required maxLength={40} placeholder="Phone number" type="tel" autoComplete="tel"
        className="mt-3 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white placeholder:text-gray-400 outline-none focus:border-white/60" />
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={busy || !businessId} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 font-semibold text-black disabled:opacity-60">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Phone className="h-5 w-5" />} Call me back
      </button>
    </form>
  );
}
