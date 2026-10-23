'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot, Hand, Inbox, Send, UserRound } from 'lucide-react';
import { ConsentBadge, type Consent } from '@/components/dashboard/ConsentBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageSkeleton, Spinner } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Field';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { shortDate, shortTime, timeAgo } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { cn, initials } from '@/lib/utils';

// Inbox (db/staff.sql): every Telegram chat of the shop's bot. The team watches
// the AI, takes a chat over (the AI pauses) and answers from here.

type Chat = {
  chat_id: string; first_name: string; username: string; customer_id: string | null; customer_name: string | null;
  customer_phone: string | null; last_message_at: string; last_text: string | null; last_role: Role | null; last_at: string | null;
  unread: number; mode: 'ai' | 'team'; handled_by: string | null; handled_by_name: string | null; ai_paused_until: string | null;
  intent: string | null; summary: string | null; consent: Consent;
};
type Role = 'user' | 'assistant' | 'team';
type Message = { id: string; role: Role; text: string; at: string; sent_by_name: string | null };
type List = { chats: Chat[]; takeover_hours: number; bot: string; me: string; timezone: string };

const INTENTS: Record<string, string> = {
  exploring: 'Exploring', comparing: 'Comparing', budget: 'Budget-conscious', gift: 'Gift shopping',
  ready_to_buy: 'Ready to buy', returning: 'Returning', complaint: 'Complaint',
};
const LIST_POLL = 15_000;
const THREAD_POLL = 5_000;

const chatName = (chat: Chat) => chat.customer_name || chat.first_name || (chat.username ? `@${chat.username}` : `Chat ${chat.chat_id}`);

export function InboxView() {
  const toast = useToast();
  const [list, setList] = useState<List | null>(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    try { setList(await api<List>('/api/inbox')); setError(''); }
    catch (issue) { setError(errorMessage(issue)); }
  }, []);
  useEffect(() => {
    void loadList();
    const timer = setInterval(() => void loadList(), LIST_POLL);
    return () => clearInterval(timer);
  }, [loadList]);

  // The open thread reports changes (read, takeover) back to the list at once.
  const onChatChanged = useCallback((chat: Chat) => {
    setList(current => current && { ...current, chats: current.chats.map(entry => entry.chat_id === chat.chat_id ? { ...entry, ...chat } : entry) });
  }, []);
  const onError = useCallback((message: string) => toast.error(message), [toast]);

  if (error && !list) return <Card className="p-6 text-sm text-crimson-bright">{error}</Card>;
  if (!list) return <PageSkeleton />;

  if (!list.chats.length) {
    return (
      <Card>
        <EmptyState icon={Inbox} title="No Telegram chats yet"
          description={list.bot ? `When buyers write to @${list.bot}, their chats appear here.` : 'Once the shop’s Telegram bot is connected in Settings, buyers’ chats appear here.'} />
      </Card>
    );
  }

  const open = list.chats.find(chat => chat.chat_id === openId) ?? null;
  return (
    <Card className="flex h-[calc(100dvh-6rem)] min-h-[420px] sm:h-[calc(100dvh-8.5rem)] sm:min-h-[480px] overflow-hidden">
      <aside className={cn('w-full shrink-0 flex-col border-ink-700 md:flex md:w-80 md:border-r', open ? 'hidden' : 'flex')}>
        <div className="border-b border-ink-700 px-4 py-3 text-xs text-muted">{list.chats.length} chat{list.chats.length === 1 ? '' : 's'} · newest first</div>
        <ul className="flex-1 overflow-y-auto">
          {list.chats.map(chat => (
            <li key={chat.chat_id}>
              <button type="button" onClick={() => setOpenId(chat.chat_id)}
                className={cn('flex w-full gap-3 border-b border-ink-700/60 px-4 py-3 text-left transition hover:bg-ink-750/60',
                  chat.chat_id === openId && 'bg-crimson/10')}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-700 text-xs font-bold text-white">{initials(chatName(chat))}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={cn('flex-1 truncate text-sm', chat.unread ? 'font-semibold text-white' : 'text-gray-200')}>{chatName(chat)}</span>
                    <span className="shrink-0 text-[10px] text-gray-500">{timeAgo(chat.last_at ?? chat.last_message_at)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="flex-1 truncate text-xs text-muted">
                      {chat.last_role === 'assistant' ? 'AI: ' : chat.last_role === 'team' ? 'Team: ' : ''}{chat.last_text ?? 'No messages yet'}
                    </span>
                    {chat.unread > 0 && <span className="rounded-full bg-crimson px-1.5 text-[10px] font-bold text-white">{chat.unread}</span>}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {chat.mode === 'team'
                      ? <StatusPill tone="amber" className="px-2 text-[10px] normal-case">{chat.handled_by_name ?? 'Team'}</StatusPill>
                      : <StatusPill tone="blue" className="px-2 text-[10px] normal-case">AI</StatusPill>}
                    {chat.intent && INTENTS[chat.intent] && <StatusPill tone="purple" className="px-2 text-[10px] normal-case">{INTENTS[chat.intent]}</StatusPill>}
                    <ConsentBadge consent={chat.consent} />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className={cn('min-w-0 flex-1 flex-col', open ? 'flex' : 'hidden md:flex')}>
        {open ? (
          <Thread key={open.chat_id} chat={open} list={list} onBack={() => setOpenId(null)} onChanged={onChatChanged} onError={onError} />
        ) : (
          <EmptyState icon={Inbox} title="Pick a chat" description="See what the AI said, take over, or answer the buyer yourself." className="flex-1" />
        )}
      </section>
    </Card>
  );
}

function Thread({ chat, list, onBack, onChanged, onError }: {
  chat: Chat; list: List; onBack: () => void; onChanged: (chat: Chat) => void; onError: (message: string) => void;
}) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = useRef('');

  const apply = useCallback((data: { chat: Chat; messages: Message[] }) => {
    setMessages(data.messages);
    onChanged(data.chat);
  }, [onChanged]);

  const load = useCallback(async () => {
    try { apply(await api<{ chat: Chat; messages: Message[] }>(`/api/inbox/${chat.chat_id}`)); }
    catch (issue) { onError(errorMessage(issue)); }
  }, [apply, chat.chat_id, onError]);
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), THREAD_POLL);
    return () => clearInterval(timer);
  }, [load]);

  // Scroll to the newest message when one arrives, not on every poll.
  useEffect(() => {
    const newest = messages?.[messages.length - 1]?.id ?? '';
    if (newest && newest !== lastId.current) bottom.current?.scrollIntoView({ block: 'end' });
    lastId.current = newest;
  }, [messages]);

  async function act(kind: 'takeover' | 'release') {
    setBusy(kind);
    try {
      const { chat: updated } = await api<{ chat: Chat }>(`/api/inbox/${chat.chat_id}/${kind}`, { method: 'POST' });
      onChanged(updated);
    } catch (issue) { onError(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy('send');
    try {
      apply(await api<{ chat: Chat; messages: Message[] }>(`/api/inbox/${chat.chat_id}/messages`, { method: 'POST', body: { text: body } }));
      setText('');
    } catch (issue) { onError(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  const team = chat.mode === 'team';
  const handler = chat.handled_by === list.me ? 'You are' : `${chat.handled_by_name ?? 'Someone on the team'} is`;
  const until = chat.ai_paused_until ? shortTime(chat.ai_paused_until, list.timezone) : '';
  const subtitle = [chat.username && `@${chat.username}`, chat.customer_phone].filter(Boolean).join(' · ');
  let day = '';

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-ink-700 px-4 py-3">
        <button type="button" onClick={onBack} aria-label="Back to chats" className="rounded p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white md:hidden">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-white">{chatName(chat)}</span>
            {chat.customer_id && <Link href="/dashboard/pipeline" className="text-[11px] text-crimson-bright hover:underline">Pipeline</Link>}
            <ConsentBadge consent={chat.consent} />
          </div>
          {subtitle && <div className="truncate text-xs text-muted">{subtitle}</div>}
        </div>
        <StatusPill tone={team ? 'amber' : 'blue'} dot className="normal-case">
          {team ? `${handler} handling — AI paused until ${until}` : 'AI is answering'}
        </StatusPill>
        {team
          ? <Button size="sm" variant="secondary" loading={busy === 'release'} disabled={Boolean(busy)} onClick={() => void act('release')}><Bot className="h-3.5 w-3.5" /> Hand back to AI</Button>
          : <Button size="sm" variant="secondary" loading={busy === 'takeover'} disabled={Boolean(busy)} onClick={() => void act('takeover')}><Hand className="h-3.5 w-3.5" /> Take over</Button>}
      </header>
      {chat.summary && <div className="border-b border-ink-700 bg-ink-850 px-4 py-2 text-xs text-gray-400"><span className="text-gray-500">AI notes:</span> {chat.summary}</div>}
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {!messages ? <div className="flex justify-center py-10"><Spinner /></div>
          : !messages.length ? <p className="py-10 text-center text-sm text-muted">No messages yet.</p>
            : messages.map(message => {
              const date = shortDate(message.at, list.timezone);
              const divider = date !== day;
              day = date;
              const mine = message.role !== 'user';
              return (
                <div key={message.id}>
                  {divider && <div className="py-2 text-center text-[10px] uppercase tracking-wider text-gray-500">{date}</div>}
                  <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                    <div className={cn('max-w-[78%] rounded-2xl px-3.5 py-2 text-sm',
                      message.role === 'user' && 'rounded-bl-sm bg-ink-750 text-gray-100',
                      message.role === 'assistant' && 'rounded-br-sm border border-blue-500/20 bg-blue-500/10 text-gray-100',
                      message.role === 'team' && 'rounded-br-sm bg-crimson/20 text-white')}>
                      {mine && (
                        <div className={cn('mb-0.5 flex items-center gap-1 text-[10px] font-semibold', message.role === 'team' ? 'text-crimson-bright' : 'text-blue-400')}>
                          {message.role === 'team' ? <><UserRound className="h-3 w-3" /> {message.sent_by_name ?? 'Team'}</> : <><Bot className="h-3 w-3" /> AI</>}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap break-words">{message.text}</div>
                      <div className="mt-0.5 text-right text-[10px] text-gray-500">{shortTime(message.at, list.timezone)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
        <div ref={bottom} />
      </div>
      <form onSubmit={send} className="border-t border-ink-700 p-3">
        <div className="flex items-end gap-2">
          <Textarea value={text} onChange={event => setText(event.target.value)} onKeyDown={onKey} maxLength={4000} rows={2}
            placeholder={`Reply to ${chatName(chat)}…`} aria-label="Reply" className="min-h-[44px] flex-1 resize-none" />
          <Button type="submit" loading={busy === 'send'} disabled={!text.trim() || Boolean(busy)} aria-label="Send">{busy !== 'send' && <Send className="h-4 w-4" />}</Button>
        </div>
        <p className="mt-1.5 text-[11px] text-muted">
          Sending a message takes over the chat; the AI pauses until you hand it back or for {list.takeover_hours} hour{list.takeover_hours === 1 ? '' : 's'}. Enter to send, Shift+Enter for a new line.
        </p>
      </form>
    </>
  );
}
