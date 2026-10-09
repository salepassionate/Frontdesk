'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FileText, Loader2, Paperclip, Send, X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export type SupportMessage = {
  id: number; sender_role: 'client' | 'staff'; body: string; attachment_url: string; attachment_name: string;
  attachment_size: number | null; created_at: string;
};
type Attachment = { url: string; name: string; size: number };

const size = (bytes: number | null) => (bytes == null ? '' : bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const time = (value: string) => new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/**
 * Ticket conversation (APP_SPEC F5 / C21). `me` decides which side is "mine"
 * (right, red); attachments upload to /api/portal/uploads first.
 */
export function TicketThread({ messages, me, closed, onSend, placeholder }: {
  messages: SupportMessage[]; me: 'client' | 'staff'; closed: boolean; placeholder: string;
  onSend: (body: string, attachment?: Attachment) => Promise<void>;
}) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [busy, setBusy] = useState<'upload' | 'send' | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  async function attach(file: File | undefined) {
    if (!file) return;
    setBusy('upload');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/portal/uploads', { method: 'POST', body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'Upload failed.');
      setAttachment(data);
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); if (fileInput.current) fileInput.current.value = ''; }
  }

  async function send() {
    if (busy || (!body.trim() && !attachment)) return;
    setBusy('send');
    try { await onSend(body.trim(), attachment ?? undefined); setBody(''); setAttachment(null); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); }
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-muted">No messages yet. Send your first message below.</p>}
        {messages.map(message => {
          const mine = message.sender_role === me;
          return (
            <div key={message.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
              <div className="mb-1 text-[11px] text-gray-500">
                {message.sender_role === 'staff' ? (me === 'staff' ? 'You (Staff)' : 'Support') : (me === 'client' ? 'You' : 'Client')} · {time(message.created_at)}
              </div>
              <div className={cn('max-w-[80%] space-y-2 rounded-2xl px-3.5 py-2.5 text-sm', mine ? 'bg-primary-gradient text-white' : 'bg-ink-750 text-gray-100')}>
                {message.body && <p className="whitespace-pre-wrap">{message.body}</p>}
                {message.attachment_url && (
                  <a href={message.attachment_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-xs hover:bg-black/40">
                    <FileText className="h-4 w-4" /><span className="truncate">{message.attachment_name}</span><span className="opacity-70">{size(message.attachment_size)}</span>
                  </a>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {closed ? (
        <p className="border-t border-ink-700 p-4 text-center text-sm text-muted">This ticket is closed. {me === 'staff' ? 'Change status to reply.' : 'Open a new request if you still need help.'}</p>
      ) : (
        <div className="border-t border-ink-700 p-3">
          {attachment && (
            <div className="mb-2 flex items-center gap-2 rounded-lg bg-ink-850 px-3 py-1.5 text-xs text-gray-300">
              <FileText className="h-4 w-4" /><span className="truncate">{attachment.name}</span><span className="text-muted">{size(attachment.size)}</span>
              <button onClick={() => setAttachment(null)} aria-label="Remove attachment" className="ml-auto text-gray-500 hover:text-white"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          <div className="flex items-end gap-2">
            {me === 'client' && (
              <button onClick={() => fileInput.current?.click()} disabled={busy !== null} aria-label="Attach a file" className="rounded-lg p-2.5 text-gray-400 hover:bg-ink-750 hover:text-white">
                {busy === 'upload' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Paperclip className="h-5 w-5" />}
              </button>
            )}
            <textarea value={body} onChange={event => setBody(event.target.value)} onKeyDown={onKey} rows={1} placeholder={placeholder}
              className="field max-h-40 min-h-[44px] flex-1 resize-none" aria-label="Message" />
            <button onClick={() => void send()} disabled={busy !== null || (!body.trim() && !attachment)} aria-label="Send"
              className="rounded-field bg-primary-gradient p-3 text-white disabled:opacity-50">
              {busy === 'send' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
          <input ref={fileInput} type="file" accept="image/*,application/pdf" hidden onChange={event => void attach(event.target.files?.[0])} />
        </div>
      )}
    </div>
  );
}
