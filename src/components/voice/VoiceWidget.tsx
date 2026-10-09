'use client';

import { useEffect, useRef, useState } from 'react';
import { Bot, CheckCircle2, Mic, Phone, Star, User, X } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { APP_NAME, type IndustryTerms } from '@/constants';
import { BookingWizard, type WizardService } from './BookingWizard';
import { ConfirmDetailsForm, formatSlot } from './ConfirmDetailsForm';
import { useVoiceCall, type VoiceCallSource } from './useVoiceCall';

type WidgetData = {
  business: { id: string; name: string; currency: string };
  terms: IndustryTerms;
  agent: { id: string; name: string; greeting: string } | null;
  services: WizardService[];
  closedDays: number[];
};

/**
 * Floating dark voice widget for websites, storefronts and the demo
 * (docs/APP_SPEC.md E1): launcher, "Call AI" / "Book" tabs, live transcript,
 * confirm-booking form and the 4-step booking wizard.
 */
export function VoiceWidget({ businessId, agentId, greeting, source = 'widget', openSignal }: {
  businessId: string; agentId?: string | null; greeting?: string; source?: VoiceCallSource; openSignal?: number;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'call' | 'book'>('call');
  const [data, setData] = useState<WidgetData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const call = useVoiceCall({ businessId, agentId: agentId ?? data?.agent?.id, source });
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (openSignal) setOpen(true); }, [openSignal]);
  useEffect(() => {
    if (!open || data) return;
    const params = new URLSearchParams({ businessId });
    if (agentId) params.set('agentId', agentId);
    api<WidgetData>(`/api/public/widget?${params}`).then(setData).catch(issue => setLoadError(errorMessage(issue)));
  }, [open, data, businessId, agentId]);
  useEffect(() => { if (call.pendingConfirm) { setTab('book'); setOpen(true); } }, [call.pendingConfirm]);
  useEffect(() => { transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight }); }, [call.transcript]);

  const live = call.status === 'live';
  const term = data?.terms.appointment ?? 'Appointment';
  const statusText = call.status === 'connecting' ? 'Connecting...' : live
    ? (call.agentState === 'speaking' ? 'AI Speaking' : call.agentState === 'thinking' ? 'Thinking...' : 'Listening...')
    : data?.agent?.name ?? 'AI Receptionist';

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3 font-sans">
      {open && (
        <div className="flex h-[480px] w-[350px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111216] shadow-2xl">
          <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-crimson/20 text-crimson-bright"><Mic className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{data?.business.name ?? '…'}</div>
              <div className="flex items-center gap-1.5 text-[11px] text-crimson-bright"><span className="h-1.5 w-1.5 rounded-full bg-crimson-bright" />{statusText}</div>
            </div>
            {live && call.agentState === 'speaking' && (
              <span className="flex h-4 items-end gap-0.5" aria-hidden>
                {[0, 1, 2, 3].map(bar => <span key={bar} className="w-0.5 animate-pulse rounded bg-crimson-bright" style={{ height: `${40 + bar * 15}%`, animationDelay: `${bar * 120}ms` }} />)}
              </span>
            )}
            <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:text-white"><X className="h-4 w-4" /></button>
          </div>
          <div className="flex border-b border-white/10 text-xs">
            {([['call', '📞 Call AI'], ['book', '📅 Book']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)}
                className={cn('flex-1 py-2.5 font-medium transition', tab === id ? 'border-b-2 border-crimson text-white' : 'text-gray-500 hover:text-gray-300')}>{label}</button>
            ))}
          </div>

          <div className="flex-1 overflow-hidden">
            {loadError ? <p className="p-5 text-sm text-crimson-bright">{loadError}</p> : tab === 'call' ? (
              <div className="flex h-full flex-col">
                <div ref={transcriptRef} className="flex-1 space-y-2 overflow-y-auto p-4">
                  {confirmed && (
                    <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 p-2.5 text-xs text-green-300">
                      <CheckCircle2 className="h-4 w-4" /> {term} confirmed for {confirmed}
                    </div>
                  )}
                  {call.transcript.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <div className="text-xs text-gray-500">Conversation will appear here</div>
                      <p className="mt-3 max-w-[260px] text-sm text-gray-300">{greeting || 'Hi there! 👋 Great to hear from you! What can I help you with?'}</p>
                    </div>
                  ) : call.transcript.map(line => (
                    <div key={line.id} className={cn('flex items-end gap-2', line.role === 'user' && 'flex-row-reverse')}>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/5 text-gray-400">
                        {line.role === 'user' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                      </span>
                      <div className={cn('max-w-[78%] rounded-2xl px-3 py-2 text-[13px] text-gray-100', line.role === 'user' ? 'bg-[#26272b]' : 'bg-[#2a1416]')}>
                        {line.text || (line.final ? '(no speech detected)' : '...')}
                      </div>
                    </div>
                  ))}
                  {call.error && <p className="text-xs text-crimson-bright">{call.error}</p>}
                </div>
                <div className="flex flex-col items-center gap-2 border-t border-white/10 px-4 py-4">
                  {live ? (
                    <div className="flex w-full items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs text-gray-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson-bright" />{statusText}</span>
                      <button onClick={() => void call.end()} className="rounded-lg bg-crimson px-4 py-1.5 text-xs font-semibold text-white">End</button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => { setConfirmed(null); void call.start(); }} disabled={call.status === 'connecting' || !data?.agent}
                        aria-label="Start call" className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-crimson-bright to-crimson-deeper text-white shadow-glow transition hover:brightness-110 disabled:opacity-50">
                        <Mic className="h-6 w-6" />
                      </button>
                      <span className="text-xs text-gray-400">{call.status === 'connecting' ? 'Connecting...' : data && !data.agent ? 'No AI agent is active yet' : 'Tap to start'}</span>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full overflow-y-auto p-4">
                {call.pendingConfirm ? (
                  <ConfirmDetailsForm details={call.pendingConfirm.details} term={term}
                    onConfirm={details => {
                      setConfirmed(formatSlot(call.pendingConfirm!.details));
                      call.pendingConfirm?.resolve({ confirmed: true, details });
                      setTab('call');
                    }}
                    onCancel={() => { call.pendingConfirm?.resolve({ confirmed: false }); setTab('call'); }} />
                ) : data && (
                  <BookingWizard businessId={businessId} agentId={data.agent?.id} services={data.services}
                    closedDays={data.closedDays} currency={data.business.currency} term={term} />
                )}
              </div>
            )}
          </div>
          <div className="flex items-center justify-center gap-1 border-t border-white/10 py-2 text-[10px] text-gray-500">
            <Star className="h-3 w-3" /> Powered by {APP_NAME}
          </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-label="Talk to AI" title="Talk to AI"
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-crimson to-crimson-deeper text-white shadow-glow">
        {!open && <span className="absolute inset-0 animate-ping rounded-full bg-crimson/30" />}
        {open ? <X className="relative h-6 w-6" /> : <Phone className="relative h-6 w-6" />}
      </button>
    </div>
  );
}
