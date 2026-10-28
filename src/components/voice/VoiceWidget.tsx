'use client';

import { useEffect, useRef, useState } from 'react';
import { Bot, CheckCircle2, Mic, MicOff, Phone, Star, User, X } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { APP_NAME, type IndustryTerms } from '@/constants';
import { BookingWizard, type WizardService } from './BookingWizard';
import { ConfirmDetailsForm, formatSlot } from './ConfirmDetailsForm';
import { TypeQuestion } from './TypeQuestion';
import { ChatCardView, cardProgress } from './ChatCards';
import { Presenter } from './Presenter';
import { useVoiceCall, type VoiceCallSource } from './useVoiceCall';

type WidgetData = {
  business: { id: string; name: string; currency: string };
  terms: IndustryTerms;
  agent: { id: string; name: string; greeting: string } | null;
  services: WizardService[];
  closedDays: number[];
};

export type WidgetPosition = 'bottom-right' | 'bottom-left';
export type WidgetTheme = 'dark' | 'light';
export const DEFAULT_WIDGET_COLOR = '#991b1b';

const THEMES = {
  dark: {
    panel: 'border-white/10 bg-[#111216]', text: 'text-white', soft: 'text-gray-300', faint: 'text-gray-500',
    line: 'border-white/10', avatar: 'bg-white/5 text-gray-400', user: 'bg-[#26272b] text-gray-100', ai: 'bg-[#2a1416] text-gray-100',
  },
  light: {
    panel: 'border-gray-200 bg-white', text: 'text-gray-900', soft: 'text-gray-600', faint: 'text-gray-400',
    line: 'border-gray-100', avatar: 'bg-gray-100 text-gray-500', user: 'bg-gray-100 text-gray-800', ai: 'bg-[#fdf0f0] text-gray-900',
  },
};

/**
 * Floating voice widget for websites, storefronts and the demo (APP_SPEC E1):
 * launcher, "Call AI" / "Book" tabs, live transcript, confirm-booking form and
 * the 4-step booking wizard. Colour, theme and position come from the
 * dashboard Widget settings (C17). `openSignal` opens it; with
 * `openTab: 'book'` it opens on the Book tab (website "Book…" buttons).
 */
export function VoiceWidget({
  businessId, agentId, greeting, source = 'widget', openSignal, openTab = 'call',
  color = DEFAULT_WIDGET_COLOR, theme = 'dark', position = 'bottom-right', onOpenChange,
}: {
  businessId: string; agentId?: string | null; greeting?: string; source?: VoiceCallSource; openSignal?: number;
  openTab?: 'call' | 'book'; color?: string; theme?: WidgetTheme; position?: WidgetPosition;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpenState] = useState(false);
  const [tab, setTab] = useState<'call' | 'book'>('call');
  const [data, setData] = useState<WidgetData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const call = useVoiceCall({ businessId, agentId: agentId ?? data?.agent?.id, source });
  const transcriptRef = useRef<HTMLDivElement>(null);
  const t = THEMES[theme];
  const light = theme === 'light';

  function setOpen(next: boolean) {
    setOpenState(next);
    onOpenChange?.(next);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- react to the signal only
  useEffect(() => { if (openSignal) { setTab(openTab); setOpen(true); } }, [openSignal]);
  useEffect(() => {
    if (!open || data) return;
    const params = new URLSearchParams({ businessId });
    if (agentId) params.set('agentId', agentId);
    api<WidgetData>(`/api/public/widget?${params}`).then(setData).catch(issue => setLoadError(errorMessage(issue)));
  }, [open, data, businessId, agentId]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- open when the agent asks to confirm
  useEffect(() => { if (call.pendingConfirm) { setTab('book'); setOpen(true); } }, [call.pendingConfirm]);
  useEffect(() => { transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight }); }, [call.transcript]);

  const live = call.status === 'live';
  const term = data?.terms.appointment ?? 'Appointment';
  const statusText = call.status === 'connecting' ? 'Connecting...' : live
    ? (call.agentState === 'speaking' ? 'AI Speaking' : call.agentState === 'thinking' ? 'Thinking...' : 'Listening...')
    : data?.agent?.name ?? 'AI Receptionist';
  const accent = { color };

  return (
    <div className={cn('fixed bottom-5 z-50 flex flex-col gap-3 font-sans', position === 'bottom-left' ? 'left-5 items-start' : 'right-5 items-end')}>
      {open && (
        <div className={cn('flex h-[480px] w-[350px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border shadow-2xl', t.panel)}>
          <div className={cn('flex items-center gap-3 border-b px-4 py-3', t.line)}>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}26`, color }}><Mic className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className={cn('truncate text-sm font-semibold', t.text)}>{data?.business.name ?? '…'}</div>
              <div className="flex items-center gap-1.5 text-[11px]" style={accent}><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />{statusText}</div>
            </div>
            {live && call.agentState === 'speaking' && (
              <span className="flex h-4 items-end gap-0.5" aria-hidden>
                {[0, 1, 2, 3].map(bar => <span key={bar} className="w-0.5 animate-pulse rounded" style={{ height: `${40 + bar * 15}%`, animationDelay: `${bar * 120}ms`, backgroundColor: color }} />)}
              </span>
            )}
            <button onClick={() => setOpen(false)} aria-label="Close" className={cn('rounded-lg p-1', light ? 'text-gray-400 hover:text-gray-700' : 'text-gray-400 hover:text-white')}><X className="h-4 w-4" /></button>
          </div>
          <div className={cn('flex border-b text-xs', t.line)}>
            {([['call', '📞 Call AI'], ['book', '📅 Book']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} style={tab === id ? { borderColor: color } : undefined}
                className={cn('flex-1 py-2.5 font-medium transition', tab === id ? cn('border-b-2', t.text) : cn(t.faint, 'hover:opacity-80'))}>{label}</button>
            ))}
          </div>

          <div className="flex-1 overflow-hidden">
            {loadError ? <p className="p-5 text-sm text-crimson-bright">{loadError}</p> : tab === 'call' ? (
              <div className="flex h-full flex-col">
                <div ref={transcriptRef} className="flex-1 space-y-2 overflow-y-auto p-4">
                  {confirmed && (
                    <div className={cn('flex items-center gap-2 rounded-lg border p-2.5 text-xs', light ? 'border-green-200 bg-green-50 text-green-800' : 'border-green-500/30 bg-green-500/10 text-green-300')}>
                      <CheckCircle2 className="h-4 w-4" /> {term} confirmed for {confirmed}
                    </div>
                  )}
                  {call.transcript.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <div className={cn('text-xs', t.faint)}>Conversation will appear here</div>
                      <p className={cn('mt-3 max-w-[260px] text-sm', t.soft)}>{greeting || 'Hi there! 👋 Great to hear from you! What can I help you with?'}</p>
                    </div>
                  ) : call.transcript.map((line, index) => line.card ? (
                    <div key={line.id} className="pl-8">
                      <ChatCardView card={line.card} light={light} progress={cardProgress(call.transcript, index)} onOpen={() => call.setPresenting(line.id)}
                        onApproveAction={actionId => void call.sendText(`Jarvis, approve action ${actionId}`)} />
                    </div>
                  ) : (
                    <div key={line.id} className={cn('flex items-end gap-2', line.role === 'user' && 'flex-row-reverse')}>
                      <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', t.avatar)}>
                        {line.role === 'user' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                      </span>
                      <div className={cn('max-w-[78%] rounded-2xl px-3 py-2 text-[13px]', line.role === 'user' ? t.user : t.ai)}>
                        {line.text || (line.final ? '(no speech detected)' : '...')}
                      </div>
                    </div>
                  ))}
                  {call.error && <p className="text-xs text-crimson-bright">{call.error}</p>}
                </div>
                <div className={cn('flex flex-col items-center gap-2 border-t px-4 py-4', t.line)}>
                  {live ? (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={cn('flex flex-1 items-center gap-1.5 text-xs', t.soft)}><span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ backgroundColor: color }} />{statusText}</span>
                      <button onClick={() => void call.toggleMic()} aria-label={call.micOn ? 'Mute microphone' : 'Talk with microphone'} title={call.micOn ? 'Mute microphone' : 'Talk with microphone'}
                        className={cn('flex h-8 w-8 items-center justify-center rounded-full border', t.line, call.micOn ? t.text : t.faint)}>
                        {call.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                      </button>
                      <button onClick={() => void call.end()} className="rounded-lg px-4 py-1.5 text-xs font-semibold text-white" style={{ backgroundColor: color }}>End</button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => { setConfirmed(null); void call.start(); }} disabled={call.status === 'connecting' || !data?.agent}
                        aria-label="Start call" className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
                        style={{ backgroundColor: color }}>
                        <Mic className="h-6 w-6" />
                      </button>
                      <span className={cn('text-xs', t.faint)}>{call.status === 'connecting' ? 'Connecting...' : data && !data.agent ? 'No AI agent is active yet' : 'Tap to talk — or type below'}</span>
                    </>
                  )}
                  <TypeQuestion light={light} color={color} onSend={text => { setConfirmed(null); return call.sendText(text); }}
                    disabled={call.status === 'connecting' || !data?.agent} />
                </div>
              </div>
            ) : (
              <div className="h-full overflow-y-auto p-4">
                {call.pendingConfirm ? (
                  <ConfirmDetailsForm light={light} details={call.pendingConfirm.details} term={term}
                    onConfirm={details => {
                      setConfirmed(formatSlot(call.pendingConfirm!.details));
                      call.pendingConfirm?.resolve({ confirmed: true, details });
                      setTab('call');
                    }}
                    onCancel={() => { call.pendingConfirm?.resolve({ confirmed: false }); setTab('call'); }} />
                ) : data && (
                  <BookingWizard light={light} businessId={businessId} agentId={data.agent?.id} services={data.services}
                    closedDays={data.closedDays} currency={data.business.currency} term={term} />
                )}
              </div>
            )}
          </div>
          <div className={cn('flex items-center justify-center gap-1 border-t py-2 text-[10px]', t.line, t.faint)}>
            <Star className="h-3 w-3" /> Powered by {APP_NAME}
          </div>
        </div>
      )}
      {call.presenting && <Presenter transcript={call.transcript} lineId={call.presenting} onClose={() => call.setPresenting(null)} />}
      <button onClick={() => setOpen(!open)} aria-label="Talk to AI" title="Talk to AI"
        className="relative flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg" style={{ backgroundColor: color }}>
        {!open && <span className="absolute inset-0 animate-ping rounded-full opacity-30" style={{ backgroundColor: color }} />}
        {open ? <X className="relative h-6 w-6" /> : <Phone className="relative h-6 w-6" />}
      </button>
    </div>
  );
}
