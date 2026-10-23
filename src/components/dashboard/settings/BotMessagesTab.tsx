'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Languages, MessageSquareText, RotateCcw, Search, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AiAssist } from '@/components/ui/AiAssist';
import { PageSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { placeholders, unknownPlaceholders } from '@/lib/message-text';
import { cn } from '@/lib/utils';

// Settings › Bot messages (db/configurable.sql section 5): the languages the bot offers and
// the shop's own wording of every message the bot writes. Empty = the platform's default.

type Language = { code: string; name: string; native_name: string };
type Message = { key: string; defaults: Record<string, string>; overrides: Record<string, { text: string; ai_generated: boolean }> };
type Data = {
  languages: string[]; chat_language: string; owner_language: string; currency: string; currency_names: Record<string, string>;
  available: Language[]; messages: Message[];
};
type OrderSettings = { delivery_fee: number; free_delivery_over: number | null; payment_instructions: string };

const GROUPS: Record<string, string> = {
  approved: 'Orders', rejected: 'Orders', order: 'Orders', summary: 'Orders', confirmed: 'Orders', proof: 'Orders', press: 'Orders', change: 'Orders',
  status: 'Delivery', delivery: 'Delivery', deliver: 'Delivery', pickup: 'Delivery', pay: 'Payment', payment: 'Payment', send: 'Payment', how: 'Payment',
  consent: 'Marketing', marketing: 'Marketing', stop: 'Marketing', stopped: 'Marketing', refill: 'Marketing', back: 'Marketing', review: 'Reviews',
  team: 'Team', owner: 'Owner alerts', staff: 'Team', human: 'Team',
  language: 'Language', choose: 'Language', button: 'Buttons', greeting: 'Greetings', invite: 'Greetings', holding: 'Greetings',
  file: 'Files and photos', photo: 'Files and photos', phone: 'Contact', share: 'Contact',
};
const DESCRIPTIONS: Record<string, string> = {
  approved_delivery: 'Sent when you approve an order that will be delivered.',
  approved_pickup: 'Sent when you approve an order the buyer picks up.',
  rejected: 'Sent when you reject an order.',
  status_out_for_delivery: 'Sent when you mark an order out for delivery.',
  status_ready_for_pickup: 'Sent when you mark an order ready for pickup.',
  status_fulfilled: 'Sent when you mark an order delivered.',
  consent_ask: 'Asks a buyer if they want offers and news.',
  greeting_shop: "The bot's first welcome in a shop chat.",
  marketing_footer: 'Added at the end of every marketing message.',
  review_ask: 'Asks a buyer to rate their order.',
  refill: 'Reminds a buyer to reorder.',
  back_in_stock: 'Tells a buyer a product they wanted is back.',
  human_joined: 'Shown when your team joins a chat.',
  custom_quote: 'Sent with the quote for a custom blend.',
};

const groupOf = (key: string) => GROUPS[key.split('_')[0]] ?? 'Other texts';

/** Text with its {placeholders} highlighted. */
function Highlighted({ text }: { text: string }) {
  return (
    <>{text.split(/(\{[a-z_][a-z0-9_]*\})/gi).map((part, index) => /^\{.+\}$/.test(part)
      ? <mark key={index} className="rounded bg-crimson/20 px-1 text-crimson-bright">{part}</mark>
      : <Fragment key={index}>{part}</Fragment>)}</>
  );
}

export function BotMessagesTab() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/settings/messages')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!data) return <PageSkeleton />;
  return (
    <div className="space-y-4">
      <LanguagesCard data={data} onSaved={load} />
      <MessagesCard data={data} onChanged={load} />
    </div>
  );
}

function LanguagesCard({ data, onSaved }: { data: Data; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [chosen, setChosen] = useState(data.languages);
  const [chat, setChat] = useState(data.chat_language);
  const [owner, setOwner] = useState(data.owner_language);
  const [names, setNames] = useState<Record<string, string>>(data.currency_names ?? {});
  const [saving, setSaving] = useState(false);
  const info = (code: string) => data.available.find(language => language.code === code);

  function toggle(code: string, on: boolean) {
    if (on && chosen.length >= 6) { toast.error('Choose at most 6 languages.'); return; }
    if (!on && chosen.length === 1) { toast.error('Keep at least one language.'); return; }
    setChosen(on ? [...chosen, code] : chosen.filter(entry => entry !== code));
  }
  function move(index: number, by: number) {
    const next = [...chosen];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setChosen(next);
  }

  async function save() {
    setSaving(true);
    try {
      // The orders route saves these together with the delivery settings, so send those back unchanged.
      const current = await api<OrderSettings>('/api/settings/orders');
      await api('/api/settings/orders', {
        method: 'PATCH',
        body: {
          delivery_fee: current.delivery_fee, free_delivery_over: current.free_delivery_over, payment_instructions: current.payment_instructions,
          languages: chosen, chat_language: chosen.includes(chat) ? chat : chosen[0], owner_language: chosen.includes(owner) ? owner : chosen[0],
          currency_names: Object.fromEntries(Object.entries(names).filter(([code]) => chosen.includes(code))),
        },
      });
      toast.success('Languages saved');
      await onSaved();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSaving(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={Languages} tint="blue" title="Languages" subtitle="The languages your Telegram bot offers (1 to 6). The first one is used until a buyer writes." />
      <div className="space-y-4 px-5 pt-5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.available.map(language => (
            <label key={language.code} className="flex cursor-pointer items-center gap-2 rounded-field border border-ink-700 px-3 py-2 text-sm text-gray-200">
              <input type="checkbox" checked={chosen.includes(language.code)} onChange={event => toggle(language.code, event.target.checked)} />
              <span>{language.name} <span className="text-muted">{language.native_name}</span></span>
            </label>
          ))}
        </div>
        <ol className="space-y-1.5">
          {chosen.map((code, index) => (
            <li key={code} className="flex items-center gap-2 text-sm text-gray-200">
              <span className="w-5 text-xs text-muted">{index + 1}.</span>
              <span>{info(code)?.name ?? code}</span>
              {index === 0 && <span className="rounded-full bg-crimson/15 px-2 text-[10px] font-bold text-crimson-bright">DEFAULT</span>}
              <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)} className="text-muted hover:text-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label="Move down" disabled={index === chosen.length - 1} onClick={() => move(index, 1)} className="text-muted hover:text-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ol>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Buyers' default language" hint="Used for a buyer whose language is not known yet.">
            <Select value={chosen.includes(chat) ? chat : chosen[0]} onChange={event => setChat(event.target.value)}>
              {chosen.map(code => <option key={code} value={code}>{info(code)?.name ?? code}</option>)}
            </Select>
          </Field>
          <Field label="Alerts language (to you)" hint="The language of order alerts sent to your Telegram.">
            <Select value={chosen.includes(owner) ? owner : chosen[0]} onChange={event => setOwner(event.target.value)}>
              {chosen.map(code => <option key={code} value={code}>{info(code)?.name ?? code}</option>)}
            </Select>
          </Field>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-medium text-gray-300">How the currency ({data.currency}) reads in each language</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {chosen.map(code => (
              <Field key={code} label={info(code)?.name ?? code}>
                <Input value={names[code] ?? ''} placeholder={data.currency} maxLength={20} onChange={event => setNames({ ...names, [code]: event.target.value })} />
              </Field>
            ))}
          </div>
        </div>
        <Button onClick={() => void save()} loading={saving}>{!saving && <Check className="h-4 w-4" />} Save languages</Button>
      </div>
    </Card>
  );
}

function MessagesCard({ data, onChanged }: { data: Data; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const langs = data.languages;
  const extra = langs.filter(code => code !== 'am' && code !== 'en');
  const name = (code: string) => data.available.find(language => language.code === code)?.name ?? code;

  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const shown = data.messages.filter(message => !needle || message.key.includes(needle) || (DESCRIPTIONS[message.key] ?? '').toLowerCase().includes(needle)
      || [...Object.values(message.defaults), ...Object.values(message.overrides).map(entry => entry.text)].some(text => text.toLowerCase().includes(needle)));
    const result = new Map<string, Message[]>();
    for (const message of shown) result.set(groupOf(message.key), [...(result.get(groupOf(message.key)) ?? []), message]);
    return [...result.entries()].sort(([a], [b]) => (a === 'Other texts' ? 1 : b === 'Other texts' ? -1 : a.localeCompare(b)));
  }, [data.messages, search]);

  const defaultFor = (message: Message, lang: string) => message.defaults[lang] ?? message.defaults.en ?? '';
  const slot = (key: string, lang: string) => `${key}|${lang}`;

  function dropDraft(id: string) {
    setDrafts(current => Object.fromEntries(Object.entries(current).filter(([entry]) => entry !== id)));
  }

  async function put(message: Message, lang: string, text: string | null) {
    const id = slot(message.key, lang);
    setBusy(id);
    try {
      await api('/api/settings/messages', { method: 'PUT', body: { key: message.key, lang, text } });
      dropDraft(id);
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function commit(message: Message, lang: string, accepted?: string) {
    const id = slot(message.key, lang);
    const draft = accepted ?? drafts[id];
    if (draft === undefined) return;
    const saved = message.overrides[lang]?.text ?? '';
    if (draft.trim() === saved) { dropDraft(id); return; }
    const allowed = [...new Set([...placeholders(defaultFor(message, lang)), ...placeholders(message.defaults.en ?? '')])];
    const unknown = unknownPlaceholders(draft, allowed.map(entry => `{${entry}}`).join(' '));
    if (unknown.length) {
      toast.error(`${unknown.map(entry => `{${entry}}`).join(', ')} cannot be used here. You can use: ${allowed.length ? allowed.map(entry => `{${entry}}`).join(', ') : 'no placeholders'}.`);
      return;
    }
    void put(message, lang, draft.trim() || null);
  }

  async function translate(lang: string) {
    setBusy(`translate-${lang}`);
    try {
      const result = await api<{ translated: number; skipped: number }>('/api/settings/messages/translate', { method: 'POST', body: { lang } });
      toast.success(`${result.translated} texts translated${result.skipped ? `, ${result.skipped} kept in English` : ''}. Please check them.`);
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={MessageSquareText} title="Bot messages" subtitle="Everything the bot writes itself. Leave a box empty to use the platform's wording." />
      <div className="space-y-4 px-5 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[14rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search messages…" className="pl-9" />
          </div>
          {extra.map(code => (
            <Button key={code} type="button" variant="blue" size="md" loading={busy === `translate-${code}`} onClick={() => void translate(code)}>
              {busy !== `translate-${code}` && <Sparkles className="h-4 w-4" />} Translate with AI: {name(code)}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted">Words in <mark className="rounded bg-crimson/20 px-1 text-crimson-bright">{'{braces}'}</mark> are filled in by the bot (a name, an order number…). Keep them as they are.</p>
        {!groups.length && <p className="py-6 text-center text-sm text-muted">No messages match.</p>}
        {groups.map(([group, messages]) => (
          <section key={group}>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{group} <span className="font-normal">({messages.length})</span></h4>
            <div className="divide-y divide-ink-700 rounded-field border border-ink-700">
              {messages.map(message => (
                <div key={message.key} className="space-y-3 p-3">
                  <div>
                    <code className="text-xs text-gray-400">{message.key}</code>
                    {DESCRIPTIONS[message.key] && <span className="ml-2 text-xs text-muted">{DESCRIPTIONS[message.key]}</span>}
                  </div>
                  {langs.map(lang => {
                    const id = slot(message.key, lang);
                    const override = message.overrides[lang];
                    const value = drafts[id] ?? override?.text ?? '';
                    const base = defaultFor(message, lang);
                    return (
                      <div key={lang} className="grid gap-2 sm:grid-cols-[7rem_1fr]">
                        <div className="text-xs font-medium text-gray-300">{name(lang)}</div>
                        <div>
                          <Textarea rows={Math.min(5, Math.max(1, Math.ceil((value || base).length / 70)))} value={value} placeholder={base} maxLength={2000}
                            className={cn('min-h-[40px] text-sm', busy === id && 'opacity-60')}
                            onChange={event => setDrafts({ ...drafts, [id]: event.target.value })} onBlur={() => commit(message, lang)} />
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                            {!value && <span><Highlighted text={base} /></span>}
                            {override && !override.ai_generated && <span className="text-green-400">Your text</span>}
                            {override?.ai_generated && <span className="text-amber-300">AI translated — please check</span>}
                            {override && (
                              <button type="button" onClick={() => void put(message, lang, null)} className="inline-flex items-center gap-1 text-muted hover:text-white">
                                <RotateCcw className="h-3 w-3" /> Reset
                              </button>
                            )}
                            {!message.defaults[lang] && !override && <span>(shows the English text until you write one)</span>}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <AiAssist task="improve_text" label="Improve" acceptLabel="Use and save"
                              getInputs={() => ({ field: `Bot message (${message.key})`, text: value.trim() || base, language: lang, instruction: 'Make it clearer and warmer, same meaning and length.' })}
                              onAccept={result => commit(message, lang, result.text ?? '')} />
                            {lang !== 'en' && (message.overrides.en?.text || message.defaults.en) && (
                              <AiAssist task="translate_text" label={`Translate from English`} acceptLabel="Use and save"
                                getInputs={() => ({ text: message.overrides.en?.text || message.defaults.en, language: lang })}
                                onAccept={result => commit(message, lang, result.text ?? '')} />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Card>
  );
}
