'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, MicOff, Phone, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { APP_NAME } from '@/constants';
import { ConfirmDetailsForm } from './ConfirmDetailsForm';
import { TypeQuestion } from './TypeQuestion';
import { ChatCardView, cardProgress } from './ChatCards';
import { Presenter } from './Presenter';
import { useVoiceCall } from './useVoiceCall';

/**
 * Item-scoped light widget (APP_SPEC E2): no tabs, item greeting, the AI knows
 * the item (sent as item_id in the call metadata), "Confirm Your Details".
 */
export function ItemVoiceWidget({ businessId, businessName, agentId, itemId, itemTitle, term }: {
  businessId: string; businessName: string; agentId?: string | null; itemId: string; itemTitle: string; term: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const call = useVoiceCall({ businessId, agentId, source: 'item', itemId });
  const transcriptRef = useRef<HTMLDivElement>(null);
  const live = call.status === 'live';

  useEffect(() => { if (call.pendingConfirm) setOpen(true); }, [call.pendingConfirm]);
  useEffect(() => { transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight }); }, [call.transcript]);

  const status = call.status === 'connecting' ? 'Connecting...' : live
    ? (call.agentState === 'speaking' ? 'Speaking...' : call.agentState === 'thinking' ? 'Thinking...' : 'Listening...')
    : 'AI Receptionist';

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 font-sans">
      {open && (
        <div className="flex h-[480px] w-[350px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl">
          <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-crimson"><Mic className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{businessName}</div>
              <div className="flex items-center gap-1.5 text-[11px] text-crimson"><span className="h-1.5 w-1.5 rounded-full bg-crimson" />{status}</div>
            </div>
            <span className="flex gap-0.5" aria-hidden>
              {[0, 1, 2].map(dot => <span key={dot} className={cn('h-1.5 w-1.5 rounded-full bg-gray-300', live && call.agentState === 'speaking' && 'animate-pulse bg-crimson')} style={{ animationDelay: `${dot * 150}ms` }} />)}
            </span>
            <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:text-gray-700"><X className="h-4 w-4" /></button>
          </div>

          {call.pendingConfirm ? (
            <div className="flex-1 overflow-y-auto p-4">
              <ConfirmDetailsForm light term={term} details={{ ...call.pendingConfirm.details, notes: call.pendingConfirm.details.notes || itemTitle }}
                onConfirm={details => { setConfirmed(true); call.pendingConfirm?.resolve({ confirmed: true, details }); }}
                onCancel={() => call.pendingConfirm?.resolve({ confirmed: false })} />
            </div>
          ) : (
            <>
              <div ref={transcriptRef} className="flex-1 space-y-2 overflow-y-auto p-4">
                {confirmed && (
                  <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-2.5 text-xs text-green-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div><b>{term} Confirmed!</b><br />A confirmation email has been sent to your inbox.</div>
                  </div>
                )}
                {call.transcript.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                    <p className="text-sm text-gray-600">Hi! I&apos;m the AI agent for <b className="text-gray-900">{itemTitle}</b>. Ask me anything — pricing, availability, or to schedule an appointment.</p>
                  </div>
                ) : call.transcript.map((line, index) => line.card ? (
                  <ChatCardView key={line.id} card={line.card} light progress={cardProgress(call.transcript, index)} onOpen={() => call.setPresenting(line.id)}
                    onApproveAction={actionId => void call.sendText(`Jarvis, approve action ${actionId}`)} />
                ) : (
                  <div key={line.id} className={cn('flex', line.role === 'user' && 'justify-end')}>
                    <div className={cn('max-w-[80%] rounded-2xl px-3 py-2 text-[13px]', line.role === 'user' ? 'bg-gray-100 text-gray-800' : 'bg-[#fdf0f0] text-crimson-dark')}>
                      {line.text || (line.final ? '(no speech detected)' : '...')}
                    </div>
                  </div>
                ))}
                {call.error && <p className="text-xs text-crimson">{call.error}</p>}
              </div>
              <div className="flex flex-col items-center gap-2 border-t border-gray-100 px-4 py-4">
                {live ? (
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex flex-1 items-center gap-1.5 text-xs text-gray-600"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson" />{call.agentState === 'speaking' ? 'AI Speaking' : call.agentState === 'thinking' ? 'Thinking...' : 'Listening...'}</span>
                    <button onClick={() => void call.toggleMic()} aria-label={call.micOn ? 'Mute microphone' : 'Talk with microphone'} title={call.micOn ? 'Mute microphone' : 'Talk with microphone'}
                      className={cn('flex h-8 w-8 items-center justify-center rounded-full border border-gray-200', call.micOn ? 'text-crimson' : 'text-gray-400')}>
                      {call.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    </button>
                    <button onClick={() => void call.end()} className="rounded-lg border border-red-200 px-4 py-1.5 text-xs font-semibold text-crimson hover:bg-red-50">End</button>
                  </div>
                ) : (
                  <>
                    <button onClick={() => { setConfirmed(false); void call.start(); }} disabled={call.status === 'connecting'} aria-label="Start call"
                      className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-crimson-bright to-crimson-deeper text-white shadow-lg transition hover:brightness-110 disabled:opacity-50">
                      <Mic className="h-6 w-6" />
                    </button>
                    <span className="text-xs text-gray-500">{call.status === 'connecting' ? 'Connecting...' : 'Tap to talk — or type below'}</span>
                  </>
                )}
                <TypeQuestion light color="#b91c1c" onSend={text => { setConfirmed(false); return call.sendText(text); }} disabled={call.status === 'connecting'} />
              </div>
            </>
          )}
          <div className="flex items-center justify-center gap-1 border-t border-gray-100 py-2 text-[10px] text-gray-400">
            <Sparkles className="h-3 w-3" /> Powered by {APP_NAME}
          </div>
        </div>
      )}
      {call.presenting && <Presenter transcript={call.transcript} lineId={call.presenting} onClose={() => call.setPresenting(null)} />}
      <button onClick={() => setOpen(!open)} aria-label="Talk to AI" title="Talk to AI"
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-crimson to-crimson-deeper text-white shadow-glow">
        {!open && <span className="absolute inset-0 animate-ping rounded-full bg-crimson/30" />}
        {open ? <X className="relative h-6 w-6" /> : <Phone className="relative h-6 w-6" />}
      </button>
    </div>
  );
}

