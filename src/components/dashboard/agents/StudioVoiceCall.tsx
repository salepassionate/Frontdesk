'use client';

import { useEffect, useRef, useState } from 'react';
import { Ban, Bot, Clock, MessageSquare, Mic, MicOff, PhoneOff, RotateCcw } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { ConfirmDetailsForm } from '@/components/voice/ConfirmDetailsForm';
import { TypeQuestion } from '@/components/voice/TypeQuestion';
import { ChatCardView, cardProgress } from '@/components/voice/ChatCards';
import { Presenter } from '@/components/voice/Presenter';
import { useVoiceCall } from '@/components/voice/useVoiceCall';
import { cn } from '@/lib/utils';

function clock(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Agent Studio › Test Live › Voice Call (docs/APP_SPEC.md C14). */
export function StudioVoiceCall({ businessId, agent, term }: {
  businessId: string; agent: { id: string; name: string; voice: string; personality: string; is_active: boolean }; term: string;
}) {
  const call = useVoiceCall({ businessId, agentId: agent.id, source: 'studio' });
  const [now, setNow] = useState(Date.now());
  const transcriptRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (call.status !== 'live') return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [call.status]);
  useEffect(() => { transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight }); }, [call.transcript]);

  const live = call.status === 'live';
  const speaking = live && call.agentState === 'speaking';
  const elapsed = call.startedAt ? (call.endedAt ?? now) - call.startedAt : 0;
  const statusTitle = call.status === 'connecting' ? 'Connecting...' : live ? (speaking ? 'Agent Speaking' : call.agentState === 'thinking' ? 'Thinking...' : 'Listening')
    : call.status === 'ended' ? 'Call ended' : 'Ready to test';
  const statusText = call.status === 'connecting' ? 'Starting the agent — this can take a few seconds'
    : live ? (!call.micOn ? 'Mic off — type in the transcript panel, the agent answers out loud'
      : speaking ? 'Wait for the agent, or speak to interrupt' : 'Speak now — the agent is hearing you')
    : 'Click the mic to start a call, or type a question';

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      {call.presenting && <Presenter transcript={call.transcript} lineId={call.presenting} onClose={() => call.setPresenting(null)} />}
      <Card className="pb-6">
        <CardHeader icon={Mic} title="Live Test" subtitle="Talk to your agent in real time" />
        <div className="mx-5 mt-4 flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-crimson/15 text-crimson-bright"><Bot className="h-4 w-4" /></span>
          <div className="flex-1"><div className="text-sm font-medium text-white">{agent.name}</div><div className="text-xs text-muted">{agent.voice} voice · {agent.personality}</div></div>
          <span className={cn('text-xs font-medium', agent.is_active ? 'text-green-400' : 'text-muted')}>{agent.is_active ? 'Active' : 'Paused'}</span>
        </div>
        {call.pendingConfirm ? (
          <div className="mx-5 mt-5 rounded-xl border border-crimson/40 bg-ink-850 p-4">
            <ConfirmDetailsForm details={call.pendingConfirm.details} term={term}
              onConfirm={details => call.pendingConfirm?.resolve({ confirmed: true, details })}
              onCancel={() => call.pendingConfirm?.resolve({ confirmed: false })} />
          </div>
        ) : (
          <div className="flex flex-col items-center px-5 pt-8 text-center">
            <button type="button" onClick={() => void (live || call.status === 'connecting' ? call.end() : call.start())}
              aria-label={live ? 'End call' : 'Start call'} disabled={!agent.is_active || call.status === 'connecting'}
              className={cn('relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-crimson-bright to-crimson-deeper text-white transition disabled:opacity-50',
                live && 'shadow-[0_0_60px_-5px_rgba(220,38,38,0.8)]')}>
              {(live || call.status === 'connecting') && <span className={cn('absolute inset-0 rounded-full bg-crimson/30', speaking ? 'animate-ping' : 'animate-pulse')} />}
              <Mic className="relative h-10 w-10" />
            </button>
            <div className="mt-5 text-base font-semibold text-white">{statusTitle}</div>
            <div className="mt-1 text-sm text-muted">{agent.is_active ? statusText : 'Activate this agent to test it'}</div>
            {(live || call.status === 'ended') && <div className="mt-3 flex items-center gap-1.5 font-mono text-sm text-gray-300"><Clock className="h-4 w-4" /> {clock(elapsed)}</div>}
            {live && (
              <div className="mt-4 flex items-center gap-2">
                <button onClick={() => void call.toggleMic()} className="inline-flex items-center gap-2 rounded-field border border-ink-600 px-4 py-2 text-sm font-medium text-gray-200 hover:border-ink-500">
                  {call.micOn ? <><MicOff className="h-4 w-4" /> Mute Mic</> : <><Mic className="h-4 w-4" /> Use Mic</>}
                </button>
                <button onClick={() => void call.end()} className="inline-flex items-center gap-2 rounded-field bg-crimson px-4 py-2 text-sm font-semibold text-white"><PhoneOff className="h-4 w-4" /> End Call</button>
              </div>
            )}
            {call.status === 'ended' && <button onClick={call.clear} className="mt-4 inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /> Clear</button>}
            {call.error && <p className="mt-4 max-w-sm text-sm text-crimson-bright">{call.error}</p>}
          </div>
        )}
        <div className="mx-5 mt-8 rounded-xl border border-ink-700 bg-ink-850 p-4 text-xs text-gray-400">
          <div className="mb-2 font-semibold text-gray-300">Testing tips</div>
          <ul className="space-y-1">
            <li>· Allow microphone access when prompted — or type questions instead</li>
            <li>· Test booking a {term.toLowerCase()} end-to-end</li>
            <li>· Ask about services, hours, and pricing</li>
          </ul>
        </div>
      </Card>

      <Card className="flex flex-col pb-4">
        <CardHeader icon={MessageSquare} title="Conversation Transcript"
          subtitle={call.transcript.length ? `${call.transcript.length} messages` : 'Transcript appears here during the call'}
          action={call.transcript.length > 0 && !live ? <button onClick={call.clear} className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /> Clear</button> : undefined} />
        <div ref={transcriptRef} className="mt-4 max-h-[520px] min-h-[320px] flex-1 space-y-3 overflow-y-auto px-5">
          {call.transcript.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No conversation yet" description="Start a call or type a question below — the agent always answers out loud" />
          ) : call.transcript.map((line, index) => line.card ? (
            <div key={line.id} className="max-w-[85%]">
              <ChatCardView card={line.card} progress={cardProgress(call.transcript, index)} onOpen={() => call.setPresenting(line.id)}
                onApproveAction={actionId => void call.sendText(`Jarvis, approve action ${actionId}`)} />
            </div>
          ) : (
            <div key={line.id} className={cn('flex flex-col', line.role === 'user' ? 'items-end' : 'items-start')}>
              <div className={cn('max-w-[85%] rounded-2xl px-4 py-2.5 text-sm', line.role === 'user' ? 'bg-ink-700 text-gray-100' : 'bg-[#2a1416] text-gray-100')}>
                {line.text || '...'}
              </div>
              <span className="mt-1 text-[10px] text-muted">
                {line.role === 'user' ? 'You' : agent.name} · {new Date(line.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
        <div className="mx-5 mt-4">
          <TypeQuestion color="#dc2626" onSend={call.sendText} disabled={!agent.is_active || call.status === 'connecting'} />
        </div>
        {call.status === 'ended' && call.transcript.length > 0 && (
          <div className="mx-5 mt-3 flex items-center justify-center gap-2 rounded-lg bg-ink-850 py-2 text-xs text-muted">
            <Ban className="h-3.5 w-3.5" /> Call ended · {call.transcript.length} messages exchanged · {clock(elapsed)}
          </div>
        )}
      </Card>
    </div>
  );
}
