'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import {
  Sparkles,
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  Zap,
  Bot,
  Phone,
  PhoneOff,
  RotateCcw,
  Clock,
  AlertCircle,
  Paperclip,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useOptionalDashboard } from '@/components/dashboard/DashboardContext';
import { useVoiceCall } from '@/components/voice/useVoiceCall';
import { ChatCardView, cardProgress } from '@/components/voice/ChatCards';
import { Presenter } from '@/components/voice/Presenter';
import { ConfirmDetailsForm } from '@/components/voice/ConfirmDetailsForm';

function formatDuration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function BusinessCopilot() {
  const pathname = usePathname();
  const dashboard = useOptionalDashboard();
  const business = dashboard?.business;
  const terms = dashboard?.terms;

  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');

  // Floating movable bubble state
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const voiceTranscriptRef = useRef<HTMLDivElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);

  // Connect Owner Jarvis in AIReception over LiveKit WebRTC
  const voiceCall = useVoiceCall({
    businessId: business?.id ?? '',
    agentId: null,
    source: 'studio',
    role: 'owner',
    currentRoute: pathname,
  });

  const [callTimer, setCallTimer] = useState(Date.now());
  useEffect(() => {
    if (voiceCall.status !== 'live') return;
    const interval = setInterval(() => setCallTimer(Date.now()), 500);
    return () => clearInterval(interval);
  }, [voiceCall.status]);

  // Auto-scroll transcript
  useEffect(() => {
    if (isOpen) {
      voiceTranscriptRef.current?.scrollTo({
        top: voiceTranscriptRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [voiceCall.transcript, isOpen]);

  // Open drawer and connect. `withMic` distinguishes the floating mic button (jump straight
  // into a live mic conversation) from the main pill (open text-first, so it doesn't ask for
  // microphone permission unless the owner actually wants to talk). This is Jarvis's one and
  // only entry point — nothing else on the page dispatches an open event into it.
  const openCopilotAndConnect = useCallback((withMic = false) => {
    setIsOpen(true);
    if (voiceCall.status === 'idle' || voiceCall.status === 'ended') {
      void voiceCall.start({ mic: withMic });
    } else if (voiceCall.status === 'live' && withMic && !voiceCall.micOn) {
      void voiceCall.toggleMic();
    }
  }, [voiceCall]);

  // Contextual suggestion chips based on route
  const getContextChips = () => {
    if (pathname.includes('/services')) {
      return [
        'List our top services and prices',
        'Add a new express service',
        'Are all services priced properly?',
      ];
    }
    if (pathname.includes('/settings') || pathname.includes('/agents')) {
      return [
        'How do I connect my Telegram AI salesperson?',
        "Tweak my AI salesperson's greeting",
        'Check Telegram bot diagnostics',
      ];
    }
    if (pathname.includes('/appointments')) {
      return [
        'Who is scheduled for today?',
        'How much revenue did we collect today?',
        'Any cancellations this week?',
      ];
    }
    if (pathname.includes('/catalog')) {
      return [
        'Check inventory with low stock',
        'Search products in catalog',
        'Help rewrite product descriptions',
      ];
    }
    return [
      'Summarize today’s business performance',
      'What are our top selling products?',
      'How do I connect my Telegram AI salesperson?',
    ];
  };

  const handleSendText = useCallback(
    (textToSend?: string) => {
      const text = (textToSend ?? inputValue).trim();
      if (!text) return;
      setInputValue('');
      void voiceCall.sendText(text);
    },
    [inputValue, voiceCall],
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFileChosen = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) void voiceCall.sendImage(file);
    },
    [voiceCall],
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(false);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: position?.x ?? 0,
      origY: position?.y ?? 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) setIsDragging(true);
    setPosition({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const isCallLive = voiceCall.status === 'live';
  const isAgentSpeaking = isCallLive && voiceCall.agentState === 'speaking';
  const isAgentThinking = isCallLive && voiceCall.agentState === 'thinking';
  const elapsedCallTime = voiceCall.startedAt ? (voiceCall.endedAt ?? callTimer) - voiceCall.startedAt : 0;

  return (
    <>
      {/* 1. FLOATING MINIMALIST PILL TRIGGER */}
      {!isOpen && (
        <div
          style={
            position
              ? { transform: `translate3d(${position.x}px, ${position.y}px, 0)` }
              : undefined
          }
          className="fixed bottom-6 right-6 z-50 select-none touch-none flex items-center gap-2"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          {/* Quick Voice Mic Icon */}
          <button
            type="button"
            onClick={() => openCopilotAndConnect(true)}
            title="Start Jarvis Voice"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/80 text-brand-bright shadow-2xl backdrop-blur-2xl transition-all hover:scale-105 hover:border-brand/50 hover:bg-black/95 hover:text-white"
          >
            <Mic className="h-4 w-4 animate-pulse" />
          </button>

          {/* Main Clean Pill */}
          <button
            type="button"
            onClick={() => {
              if (!isDragging) openCopilotAndConnect(false);
            }}
            className="group flex items-center gap-2.5 rounded-full border border-white/10 bg-black/80 py-2 pl-3 pr-4 shadow-2xl backdrop-blur-2xl transition-all hover:scale-105 hover:border-white/20 hover:bg-black/95"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-brand to-brand-dark text-white shadow-sm">
              <Bot className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-center gap-2 text-left">
              <span className="text-xs font-semibold text-white tracking-tight">Jarvis</span>
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse" />
            </div>
          </button>
        </div>
      )}

      {/* 2. ULTRA-CLEAN COPILOT DRAWER */}
      {isOpen && (
        <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col border-l border-white/10 bg-[#090C10]/95 shadow-[0_25px_80px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:inset-y-3 sm:right-3 sm:max-h-[calc(100vh-1.5rem)] sm:rounded-3xl sm:border">
          {/* Minimalist Glass Header */}
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3 bg-white/[0.02]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-brand to-brand-dark text-white shadow-md">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold tracking-tight text-white">Jarvis</h3>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'flex h-1.5 w-1.5 rounded-full',
                        isCallLive
                          ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse'
                          : voiceCall.status === 'connecting'
                            ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] animate-pulse'
                            : 'bg-zinc-600',
                      )}
                    />
                    <span className="text-[10px] text-zinc-400 font-medium">
                      {isCallLive
                        ? 'Realtime Audio'
                        : voiceCall.status === 'connecting'
                          ? 'Connecting...'
                          : 'Idle'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Clean Mic Mute Toggle */}
              {isCallLive && (
                <button
                  type="button"
                  onClick={() => void voiceCall.toggleMic()}
                  title={
                    voiceCall.micOn
                      ? 'Mute microphone (Jarvis continues speaking out loud)'
                      : 'Unmute microphone'
                  }
                  className={cn(
                    'flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition border',
                    voiceCall.micOn
                      ? 'border-brand/30 bg-brand/10 text-brand-bright hover:bg-brand/20'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20',
                  )}
                >
                  {voiceCall.micOn ? (
                    <>
                      <Mic className="h-3 w-3 animate-pulse" />
                      <span>Mic On</span>
                    </>
                  ) : (
                    <>
                      <MicOff className="h-3 w-3" />
                      <span>Muted</span>
                    </>
                  )}
                </button>
              )}

              {/* End / Start Call Button */}
              {isCallLive ? (
                <button
                  type="button"
                  onClick={() => void voiceCall.end()}
                  title="Disconnect call"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-red-500/20 hover:text-red-400 transition"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void voiceCall.start()}
                  title="Connect call"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-emerald-500/20 hover:text-emerald-400 transition"
                >
                  <Phone className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  if (isCallLive) void voiceCall.end();
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Presenter Modal */}
          {voiceCall.presenting && (
            <Presenter
              transcript={voiceCall.transcript}
              lineId={voiceCall.presenting}
              onClose={() => voiceCall.setPresenting(null)}
            />
          )}

          {/* BODY */}
          <div className="flex flex-1 flex-col overflow-hidden bg-transparent">
            {/* Pending Booking Confirmation */}
            {voiceCall.pendingConfirm ? (
              <div className="m-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl">
                <ConfirmDetailsForm
                  details={voiceCall.pendingConfirm.details}
                  term={terms?.appointment ?? 'Appointment'}
                  onConfirm={(details) => voiceCall.pendingConfirm?.resolve({ confirmed: true, details })}
                  onCancel={() => voiceCall.pendingConfirm?.resolve({ confirmed: false })}
                />
              </div>
            ) : (
              /* Sleek Top Waveform Bar (Active State) */
              <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.015] px-4 py-2">
                <div className="flex items-center gap-2">
                  {isAgentSpeaking ? (
                    <div className="flex items-center gap-1">
                      <span className="h-3 w-0.5 rounded-full bg-brand-bright animate-pulse" />
                      <span className="h-4 w-0.5 rounded-full bg-brand-bright animate-pulse delay-75" />
                      <span className="h-2 w-0.5 rounded-full bg-brand-bright animate-pulse delay-150" />
                      <span className="text-xs font-medium text-brand-bright ml-1">Jarvis speaking...</span>
                    </div>
                  ) : isAgentThinking ? (
                    <div className="flex items-center gap-1.5 text-xs text-amber-300">
                      <Zap className="h-3 w-3 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  ) : isCallLive && voiceCall.micOn ? (
                    <div className="flex items-center gap-1.5 text-xs text-brand-bright">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-bright animate-ping" />
                      <span>Listening...</span>
                    </div>
                  ) : (
                    <span className="text-xs text-zinc-500 font-normal">
                      {isCallLive ? 'Mic muted · Type below' : 'Disconnected'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {isCallLive && (
                    <div className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      <Clock className="h-2.5 w-2.5 text-zinc-500" />
                      <span>{formatDuration(elapsedCallTime)}</span>
                    </div>
                  )}
                  {voiceCall.transcript.length > 0 && (
                    <button
                      type="button"
                      onClick={voiceCall.clear}
                      title="Clear feed"
                      className="text-zinc-500 hover:text-zinc-300 transition"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Error Banner */}
            {voiceCall.error && (
              <div className="mx-4 mt-2 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{voiceCall.error}</span>
              </div>
            )}

            {/* Live Conversation Stream */}
            <div
              ref={voiceTranscriptRef}
              className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3"
            >
              {voiceCall.transcript.length === 0 ? (
                /* Clean Initial Empty State */
                <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                  <div
                    onClick={() => {
                      if (isCallLive) void voiceCall.toggleMic();
                      else void voiceCall.start();
                    }}
                    className="group relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.02] shadow-2xl backdrop-blur-xl transition hover:scale-105 hover:border-brand/40"
                  >
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-brand/30 to-brand-dark/30 text-brand-bright border border-brand/20">
                      <Volume2 className="h-6 w-6 animate-pulse" />
                    </div>
                  </div>
                  <h4 className="mt-4 text-xs font-medium text-zinc-300">Jarvis Voice & Intelligence</h4>
                  <p className="mt-1 text-[11px] text-zinc-500 max-w-[240px] leading-relaxed">
                    Speak naturally or type below. Jarvis answers out loud in real time.
                  </p>
                </div>
              ) : (
                voiceCall.transcript.map((line, index) =>
                  line.card ? (
                    <div key={line.id} className="w-full">
                      <ChatCardView
                        card={line.card}
                        progress={cardProgress(voiceCall.transcript, index)}
                        onOpen={() => voiceCall.setPresenting(line.id)}
                        onApproveAction={(actionId) =>
                          void voiceCall.sendText(`Jarvis, approve action ${actionId}`)
                        }
                      />
                    </div>
                  ) : (
                    <div
                      key={line.id}
                      className={cn(
                        'flex flex-col',
                        line.role === 'user' ? 'items-end' : 'items-start',
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[85%] px-3.5 py-2 text-xs leading-relaxed shadow-sm transition-all',
                          line.role === 'user'
                            ? 'rounded-2xl rounded-br-sm border border-white/[0.08] bg-white/[0.08] text-white'
                            : 'rounded-2xl rounded-bl-sm border border-brand/20 bg-brand/10 text-gray-100',
                        )}
                      >
                        {line.text || '...'}
                      </div>
                      <span className="mt-1 text-[9px] text-zinc-500">
                        {line.role === 'user' ? 'You' : 'Jarvis'} ·{' '}
                        {new Date(line.at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ),
                )
              )}
            </div>

            {/* Contextual Suggestion Chips */}
            <div className="border-t border-white/[0.06] bg-white/[0.015] px-3.5 py-2">
              <div className="flex flex-wrap gap-1.5">
                {getContextChips().map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendText(chip)}
                    className="rounded-full border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/20 text-zinc-300 hover:text-white px-3 py-1 text-[11px] transition-all shadow-sm"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Floating Minimalist Input Footer */}
            <div className="border-t border-white/[0.06] p-3 bg-white/[0.02]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
                className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 pl-2 focus-within:border-brand/50 focus-within:bg-white/[0.06] transition-all shadow-inner"
              >
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChosen} className="hidden" />
                <button
                  type="button"
                  title="Attach a photo"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={textInputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask or command Jarvis (answers out loud)..."
                  className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim()}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-black shadow-md hover:bg-brand-bright active:scale-95 transition disabled:opacity-30 disabled:hover:bg-brand shrink-0"
                >
                  <Send className="h-3 w-3" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
