'use client';

import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * "Type your question" box under the voice controls. Typed questions go to
 * the same call; the AI always answers out loud. Starts a text-only call
 * when none is running.
 */
export function TypeQuestion({ onSend, disabled, light, color }: {
  onSend: (text: string) => Promise<void>; disabled?: boolean; light?: boolean; color: string;
}) {
  const [text, setText] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    void onSend(text);
    setText('');
  }

  return (
    <form onSubmit={submit} className="flex w-full items-center gap-2">
      <input value={text} onChange={event => setText(event.target.value)} disabled={disabled} maxLength={500}
        placeholder="Type your question…" aria-label="Type your question"
        className={cn('min-w-0 flex-1 rounded-full border px-3.5 py-2 text-[13px] outline-none transition disabled:opacity-50',
          light ? 'border-gray-200 bg-gray-50 text-gray-900 placeholder:text-gray-400 focus:border-gray-400'
            : 'border-white/10 bg-white/5 text-gray-100 placeholder:text-gray-500 focus:border-white/30')} />
      <button type="submit" disabled={disabled || !text.trim()} aria-label="Send question"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition hover:brightness-110 disabled:opacity-40"
        style={{ backgroundColor: color }}>
        <Send className="h-4 w-4" />
      </button>
    </form>
  );
}
