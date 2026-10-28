'use client';

import { useState, useRef, useEffect, type FormEvent } from 'react';
import { Send, RotateCcw, Bot, Sparkles, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';

interface InlineButton {
  label: string;
  action: string;
  value?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  buttons?: InlineButton[];
  timestamp: string;
  matchedIntent?: string;
}

export function TelegramSimulator({ botUsername }: { botUsername?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const botHandle = botUsername ? `@${botUsername}` : '@YourBot';

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  // Load initial greeting on first render
  useEffect(() => {
    if (messages.length === 0) {
      sendMessage('/start', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function sendMessage(text: string, isInitial = false) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    setError('');
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const userMsg: ChatMessage = {
      id: Math.random().toString(36).slice(2),
      role: 'user',
      content: trimmed,
      timestamp: now,
    };

    if (!isInitial) {
      setMessages(prev => [...prev, userMsg]);
      setInput('');
    }

    setBusy(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const response = await api<{
        reply: string;
        buttons?: InlineButton[];
        matchedIntent?: string;
        agentName: string;
        agentRole: string;
        timestamp: string;
      }>('/api/telegram/simulate', {
        method: 'POST',
        body: {
          message: trimmed,
          history: isInitial ? [] : history,
        },
      });

      const botMsg: ChatMessage = {
        id: Math.random().toString(36).slice(2),
        role: 'assistant',
        content: response.reply,
        buttons: response.buttons,
        timestamp: response.timestamp || now,
        matchedIntent: response.matchedIntent,
      };

      setMessages(prev => (isInitial ? [botMsg] : [...prev, botMsg]));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  function handleReset() {
    setMessages([]);
    void sendMessage('/start', true);
  }

  return (
    <Card className="overflow-hidden border-ink-700 bg-ink-900 shadow-xl">
      <CardHeader
        icon={Bot}
        tint="blue"
        title="Telegram Bot Live Simulator"
        subtitle="Experience and test your AI conversation exactly as your customers do on Telegram"
        action={
          <Button
            size="sm"
            variant="ghost"
            onClick={handleReset}
            disabled={busy}
            title="Reset Conversation"
            className="text-xs text-muted hover:text-white"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset Chat
          </Button>
        }
      />

      <div className="px-5 pb-5">
        {/* Telegram Header Bar */}
        <div className="flex items-center justify-between border-b border-ink-800 bg-ink-850/80 px-4 py-3 rounded-t-xl">
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-sky-600 to-cyan-400 text-white font-bold text-sm shadow-sm">
              <Bot className="h-5 w-5" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-ink-850 bg-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <span>{botHandle}</span>
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">BOT</span>
              </div>
              <div className="text-[11px] text-emerald-400">online • AI assistant</div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>Schema-driven AI</span>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex flex-col gap-3 min-h-[300px] max-h-[460px] overflow-y-auto p-4 bg-ink-950/60 rounded-b-none border-x border-ink-800">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={cn(
                'flex flex-col max-w-[85%] md:max-w-[75%]',
                msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
              )}
            >
              <div
                className={cn(
                  'rounded-2xl px-4 py-2.5 text-sm shadow-sm whitespace-pre-wrap break-words leading-relaxed',
                  msg.role === 'user'
                    ? 'rounded-br-xs bg-sky-600 text-white'
                    : 'rounded-bl-xs bg-ink-800 text-gray-200 border border-ink-700/60'
                )}
              >
                {/* Parse basic bolding *text* or markdown */}
                <div
                  dangerouslySetInnerHTML={{
                    __html: msg.content
                      .replace(/\n/g, '<br />')
                      .replace(/\*([^*]+)\*/g, '<strong class="text-white">$1</strong>'),
                  }}
                />
                <div
                  className={cn(
                    'mt-1 text-[10px] text-right',
                    msg.role === 'user' ? 'text-sky-200/80' : 'text-gray-400'
                  )}
                >
                  {msg.timestamp}
                </div>
              </div>

              {/* Inline Telegram Buttons */}
              {msg.buttons && msg.buttons.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 w-full">
                  {msg.buttons.map((btn, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={busy}
                      onClick={() => void sendMessage(btn.value || btn.label)}
                      className="rounded-lg border border-sky-500/40 bg-sky-950/40 hover:bg-sky-900/60 active:scale-95 px-3 py-1.5 text-xs font-medium text-sky-200 transition-all text-left flex items-center gap-1.5"
                    >
                      <span>{btn.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div className="mr-auto flex items-center gap-2 rounded-2xl rounded-bl-xs bg-ink-800 border border-ink-700/60 px-4 py-2 text-xs text-muted">
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400 [animation-delay:0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400 [animation-delay:0.4s]" />
              </span>
              <span>{botHandle} is typing...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Action Suggestion Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-x border-ink-800 bg-ink-900 px-4 py-2 text-xs text-muted">
          <span className="font-semibold text-gray-400 flex items-center gap-1">
            <MessageSquare className="h-3 w-3" /> Quick test:
          </span>
          <button
            type="button"
            onClick={() => void sendMessage('/start')}
            disabled={busy}
            className="rounded-full border border-ink-700 bg-ink-800 hover:border-ink-500 hover:text-white px-2.5 py-0.5 transition"
          >
            /start
          </button>
          <button
            type="button"
            onClick={() => void sendMessage('What services do you offer?')}
            disabled={busy}
            className="rounded-full border border-ink-700 bg-ink-800 hover:border-ink-500 hover:text-white px-2.5 py-0.5 transition"
          >
            📋 Services
          </button>
          <button
            type="button"
            onClick={() => void sendMessage('Can I see photos of your services?')}
            disabled={busy}
            className="rounded-full border border-ink-700 bg-ink-800 hover:border-ink-500 hover:text-white px-2.5 py-0.5 transition"
          >
            📸 Photos
          </button>
          <button
            type="button"
            onClick={() => void sendMessage('What are your business hours?')}
            disabled={busy}
            className="rounded-full border border-ink-700 bg-ink-800 hover:border-ink-500 hover:text-white px-2.5 py-0.5 transition"
          >
            🕒 Hours
          </button>
          <button
            type="button"
            onClick={() => void sendMessage('Where are you located?')}
            disabled={busy}
            className="rounded-full border border-ink-700 bg-ink-800 hover:border-ink-500 hover:text-white px-2.5 py-0.5 transition"
          >
            📍 Location
          </button>
          <button
            type="button"
            onClick={() => void sendMessage('I want to book an appointment')}
            disabled={busy}
            className="rounded-full border border-ink-700 bg-ink-800 hover:border-ink-500 hover:text-white px-2.5 py-0.5 transition"
          >
            📅 Booking
          </button>
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-b-xl border border-ink-800 bg-ink-850 p-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Write a message as a customer..."
            disabled={busy}
            className="flex-1 bg-transparent px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none"
          />
          <Button
            type="submit"
            size="sm"
            disabled={!input.trim() || busy}
            className="rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium px-3.5"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>

        {error && <p className="mt-2 text-xs text-crimson-bright">{error}</p>}
      </div>
    </Card>
  );
}
