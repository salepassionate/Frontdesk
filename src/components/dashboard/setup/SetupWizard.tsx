'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, Bot, Building2, Check, CheckCircle2, Circle, Copy, FileSpreadsheet, Package, PartyPopper,
  PenLine, Send, ShieldCheck, ShoppingBag, Store,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { ShopTemplateIcon } from '@/components/ui/IndustryIcon';
import { useToast } from '@/components/ui/Toast';
import { ChannelImport } from '@/components/dashboard/catalog/ChannelImport';
import { ImportModal } from '@/components/dashboard/catalog/ImportModal';
import type { Agent } from '@/components/dashboard/agents/types';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { PERSONALITIES, SALES_STYLES } from '@/constants';
import { SHOP_TEMPLATES } from '@/constants/shop-templates';
import { checklistItems, type SetupChecklist, type SetupState } from './checklist';

// Shop setup wizard (/dashboard/setup, db/shop_setup.sql). Each step saves
// through the same APIs as the Settings, AI Agents and Catalog pages, then moves on.

type Profile = {
  name: string; phone: string; email: string; website: string; industry_id: string; address: string;
  city: string; state: string; zip: string; timezone: string; currency: string; telegram_bot_username: string;
};
type OrderSettings = {
  delivery_fee: number; free_delivery_over: number | null; payment_instructions: string; owner_linked: boolean; owner_code: string;
  chat_language: 'am' | 'en'; owner_language: 'am' | 'en';
};

const STEPS = ['Shop type', 'Shop profile', 'AI salesperson', 'Products', 'Orders & payment', 'Telegram', 'Done'] as const;

export function SetupWizard() {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [state, setState] = useState<SetupState | null>(null);
  const [leaving, setLeaving] = useState(false);

  const refresh = useCallback(async () => {
    try { setState(await api<SetupState>('/api/setup')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void refresh(); }, [refresh]);

  /** "Skip for now" and "Open dashboard": the Overview stops showing the setup card. */
  async function finish() {
    setLeaving(true);
    try {
      await api('/api/setup/complete', { method: 'POST' });
      router.push('/dashboard');
      router.refresh();
    } catch (issue) { toast.error(errorMessage(issue)); setLeaving(false); }
  }

  if (!state) return <PageSkeleton />;

  const next = () => { void refresh(); setStep(current => Math.min(current + 1, STEPS.length - 1)); window.scrollTo({ top: 0 }); };
  const back = step > 0 ? () => setStep(step - 1) : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-white">Set up your shop</h2>
          <p className="mt-1 text-sm text-muted">About 10 minutes. Everything can be changed later.</p>
        </div>
        <button type="button" onClick={() => void finish()} disabled={leaving} className="text-xs text-gray-400 hover:text-white hover:underline">Skip for now</button>
      </div>

      <ol className="flex gap-1 overflow-x-auto pb-1" aria-label="Setup steps">
        {STEPS.map((label, index) => (
          <li key={label} className="min-w-0 flex-1">
            <button type="button" onClick={() => setStep(index)} aria-current={index === step ? 'step' : undefined}
              className="group flex w-full flex-col items-center gap-1.5 text-center">
              <span className={cn('h-1.5 w-full rounded-full transition', index <= step ? 'bg-brand' : 'bg-ink-700')} />
              <span className={cn('flex items-center gap-1 text-[11px] font-medium', index === step ? 'text-white' : 'text-gray-500 group-hover:text-gray-300')}>
                <span className="sm:hidden">{index + 1}</span>
                <span className="hidden whitespace-nowrap sm:inline">{index + 1}. {label}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted sm:hidden">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>

      {step === 0 && <ShopTypeStep current={state.template} onNext={next} />}
      {step === 1 && <ProfileStep onNext={next} back={back} />}
      {step === 2 && <AgentStep onNext={next} back={back} />}
      {step === 3 && <ProductsStep checklist={state.checklist} onChanged={() => void refresh()} onNext={next} back={back} />}
      {step === 4 && <OrdersStep onNext={next} back={back} />}
      {step === 5 && <TelegramStep owner={state.checklist.owner} onChanged={() => void refresh()} onNext={next} back={back} />}
      {step === 6 && <DoneStep checklist={state.checklist} goTo={setStep} finish={() => void finish()} busy={leaving} />}

      {step < 6 && (
        <p className="text-center text-xs text-muted">
          Not now? <button type="button" onClick={() => void finish()} disabled={leaving} className="text-brand-bright hover:underline">Skip for now</button> — you can come back from the Overview.
        </p>
      )}
    </div>
  );
}

function StepFooter({ back, children }: { back?: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-700 px-5 pt-4">
      {back ? <Button type="button" variant="ghost" onClick={back}><ArrowLeft className="h-4 w-4" /> Back</Button> : <span />}
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function ShopTypeStep({ current, onNext }: { current: string; onNext: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');

  async function choose(key: string) {
    setBusy(key);
    try {
      await api('/api/setup/template', { method: 'POST', body: { template: key } });
      toast.success('Shop type saved', 'Your AI salesperson and skills are prefilled; your own text is kept.');
      onNext();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={Store} title="What kind of perfume shop are you?" subtitle="We prefill your AI salesperson, its skills and payment text. Nothing you already wrote is replaced." />
      <div className="grid gap-3 px-5 pt-5 sm:grid-cols-2">
        {SHOP_TEMPLATES.map(template => (
          <button key={template.key} type="button" onClick={() => void choose(template.key)} disabled={Boolean(busy)}
            className={cn('flex flex-col gap-1.5 rounded-xl border p-4 text-left transition disabled:opacity-60',
              current === template.key ? 'border-brand bg-brand/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500')}>
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShopTemplateIcon id={template.key} className="h-4 w-4 shrink-0" />{template.name}
              {current === template.key && <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-brand-bright"><Check className="h-3 w-3" /> Current</span>}
              {busy === template.key && <span className="ml-auto text-[11px] text-gray-400">Saving…</span>}
            </span>
            <span className="text-xs text-gray-300">{template.description}</span>
            <span className="text-[11px] text-muted">{template.example}</span>
          </button>
        ))}
      </div>
      {current && (
        <div className="mt-5"><StepFooter><Button type="button" variant="secondary" onClick={onNext}>Keep current and continue <ArrowRight className="h-4 w-4" /></Button></StepFooter></div>
      )}
    </Card>
  );
}

function ProfileStep({ onNext, back }: { onNext: () => void; back?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [draft, setDraft] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ profile: Profile }>('/api/settings').then(({ profile }) => setDraft(profile)).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);
  if (!draft) return <Card className="h-64 animate-pulse" />;
  const set = (field: keyof Profile) => (event: { target: { value: string } }) => setDraft({ ...draft, [field]: event.target.value });

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/api/settings/profile', { method: 'PUT', body: draft });
      router.refresh(); // sidebar name
      onNext();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={Building2} title="Shop profile" subtitle="Your AI tells buyers where you are and how to reach you" />
      <form onSubmit={save}>
        <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <Field label="Shop name *" className="sm:col-span-2"><Input value={draft.name} onChange={set('name')} required maxLength={80} /></Field>
          <Field label="Phone number"><Input value={draft.phone} onChange={set('phone')} placeholder="09XX XXX XXX" maxLength={40} inputMode="tel" /></Field>
          <Field label="City"><Input value={draft.city} onChange={set('city')} placeholder="Addis Ababa" maxLength={80} /></Field>
          <Field label="Address" className="sm:col-span-2" hint="Where buyers can pick up, e.g. Bole Road, Friendship Building, ground floor">
            <Input value={draft.address} onChange={set('address')} maxLength={200} />
          </Field>
        </div>
        <StepFooter back={back}><Button type="submit" loading={busy}>Save and continue {!busy && <ArrowRight className="h-4 w-4" />}</Button></StepFooter>
      </form>
    </Card>
  );
}

const PERSONALITY_LABELS: Record<(typeof PERSONALITIES)[number], string> = {
  professional: 'Professional', friendly: 'Friendly', formal: 'Formal', casual: 'Casual',
};

function AgentStep({ onNext, back }: { onNext: () => void; back?: () => void }) {
  const toast = useToast();
  const [agent, setAgent] = useState<Agent | null | undefined>(undefined);
  const [draft, setDraft] = useState({ name: '', greeting: '', personality: 'friendly', sales_style: 'consultative' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ agents: Agent[] }>('/api/agents').then(({ agents }) => {
      const first = agents[0] ?? null;
      setAgent(first);
      if (first) setDraft({ name: first.name, greeting: first.greeting, personality: first.personality, sales_style: first.sales_style });
    }).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);
  if (agent === undefined) return <Card className="h-64 animate-pulse" />;

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (agent) await api(`/api/agents/${agent.id}`, { method: 'PUT', body: { ...agent, ...draft } });
      else {
        await api('/api/agents', {
          method: 'POST',
          body: { ...draft, voice: 'marin', interruption_sensitivity: 'medium', language: 'am', system_prompt: '', agent_role: 'sales', sales_goal: 'order' },
        });
      }
      onNext();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={Bot} tint="purple" title="Your AI salesperson" subtitle="Answers buyers on Telegram day and night, in Amharic or English" />
      <form onSubmit={save}>
        <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <Field label="Name *" hint="A name buyers will feel comfortable with, e.g. Selam or Hana">
            <Input value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} required maxLength={80} />
          </Field>
          <Field label="Tone">
            <Select value={draft.personality} onChange={event => setDraft({ ...draft, personality: event.target.value })}>
              {PERSONALITIES.map(value => <option key={value} value={value}>{PERSONALITY_LABELS[value]}</option>)}
            </Select>
          </Field>
          <Field label="First message to buyers" className="sm:col-span-2" hint="Sent to buyers who start the chat in English. Buyers writing in Amharic get your AI's Amharic welcome.">
            <Textarea value={draft.greeting} onChange={event => setDraft({ ...draft, greeting: event.target.value })} maxLength={1000} />
          </Field>
          <Field label="Selling style" className="sm:col-span-2">
            <div className="grid gap-2 sm:grid-cols-2">
              {SALES_STYLES.map(style => (
                <button key={style.id} type="button" onClick={() => setDraft({ ...draft, sales_style: style.id })}
                  className={cn('rounded-xl border p-3 text-left text-sm transition',
                    draft.sales_style === style.id ? 'border-brand bg-brand/10 text-white' : 'border-ink-700 bg-ink-850 text-gray-300 hover:border-ink-500')}>
                  <div className="font-medium">{style.label}</div>
                  <div className="text-xs text-muted">{style.hint}</div>
                </button>
              ))}
            </div>
          </Field>
        </div>
        <StepFooter back={back}><Button type="submit" loading={busy}>Save and continue {!busy && <ArrowRight className="h-4 w-4" />}</Button></StepFooter>
      </form>
    </Card>
  );
}

function ProductsStep({ checklist, onChanged, onNext, back }: {
  checklist: SetupChecklist; onChanged: () => void; onNext: () => void; back?: () => void;
}) {
  const [option, setOption] = useState<'' | 'channel' | 'manual'>('');
  const [excel, setExcel] = useState(false);
  const options = [
    { id: 'channel', icon: Send, title: 'Import from your Telegram channel', text: 'We read your posts and prepare products with sizes, prices and photos.' },
    { id: 'excel', icon: FileSpreadsheet, title: 'Upload Excel', text: 'Fill our template with your products and upload it.' },
    { id: 'manual', icon: PenLine, title: 'Add manually later', text: 'Add products one by one in the Catalog.' },
  ] as const;

  return (
    <Card className="pb-5">
      <CardHeader icon={Package} tint="orange" title="Your products"
        subtitle={checklist.products
          ? `${checklist.products} product${checklist.products === 1 ? '' : 's'} in your Catalog · ${checklist.sized} with sizes and prices`
          : 'Your AI can only sell what is in your Catalog'} />
      <div className="grid gap-3 px-5 pt-5 sm:grid-cols-3">
        {options.map(entry => {
          const body = (
            <>
              <entry.icon className="h-5 w-5 text-brand-bright" />
              <span className="text-sm font-semibold text-white">{entry.title}</span>
              <span className="text-xs text-muted">{entry.text}</span>
            </>
          );
          const style = cn('flex flex-col gap-1.5 rounded-xl border p-4 text-left transition',
            option === entry.id ? 'border-brand bg-brand/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500');
          return (
            <button key={entry.id} type="button" className={style}
              onClick={() => (entry.id === 'excel' ? setExcel(true) : setOption(option === entry.id ? '' : entry.id))}>{body}</button>
          );
        })}
      </div>
      {option === 'channel' && <div className="mx-5 mt-4 rounded-xl border border-ink-700 p-4"><ChannelImport onApplied={onChanged} /></div>}
      {option === 'manual' && (
        <div className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4 text-sm text-gray-300">
          <span>No problem — finish setup first, then add products from Catalog in the sidebar any time.</span>
          <Link href="/dashboard/catalog/new" target="_blank" className="shrink-0 font-medium text-brand-bright hover:underline">Open Catalog ↗</Link>
        </div>
      )}
      {excel && <ImportModal onClose={() => setExcel(false)} onImported={onChanged} />}
      <div className="mt-5">
        <StepFooter back={back}><Button type="button" onClick={onNext}>Continue <ArrowRight className="h-4 w-4" /></Button></StepFooter>
      </div>
    </Card>
  );
}

function OrdersStep({ onNext, back }: { onNext: () => void; back?: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<{ delivery_fee: string; free_delivery_over: string; payment_instructions: string; chat_language: string; owner_language: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<OrderSettings>('/api/settings/orders').then(loaded => setDraft({
      delivery_fee: String(loaded.delivery_fee), free_delivery_over: loaded.free_delivery_over === null ? '' : String(loaded.free_delivery_over),
      payment_instructions: loaded.payment_instructions, chat_language: loaded.chat_language, owner_language: loaded.owner_language,
    })).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);
  if (!draft) return <Card className="h-64 animate-pulse" />;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      await api('/api/settings/orders', { method: 'PATCH', body: { ...draft, free_delivery_over: draft.free_delivery_over === '' ? null : draft.free_delivery_over } });
      onNext();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={ShoppingBag} tint="green" title="Orders & payment" subtitle="Your AI prepares orders in the chat; you approve every one" />
      <form onSubmit={save}>
        <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <Field label="Delivery fee" hint="Added to delivery orders. Pickup is free.">
            <Input type="number" min={0} step="0.01" value={draft.delivery_fee} onChange={event => setDraft({ ...draft, delivery_fee: event.target.value })} required />
          </Field>
          <Field label="Free delivery over (optional)" hint="Orders at or above this amount get free delivery.">
            <Input type="number" min={0} step="0.01" value={draft.free_delivery_over} onChange={event => setDraft({ ...draft, free_delivery_over: event.target.value })} placeholder="No free delivery" />
          </Field>
          <Field label="Payment instructions" className="sm:col-span-2"
            hint={`Shown to buyers exactly as written after they confirm; write them in Amharic and English. Replace the 09XX… placeholders with your real numbers. ${draft.payment_instructions.length}/1000`}>
            <Textarea value={draft.payment_instructions} onChange={event => setDraft({ ...draft, payment_instructions: event.target.value })} maxLength={1000} rows={5}
              placeholder={'Telebirr / ቴሌብር: 09XX XXX XXX\nCBE / ንግድ ባንክ: 1000XXXXXXXXX'} />
          </Field>
          <Field label="Buyers' language" hint="Until the buyer writes; then the AI follows their language.">
            <Select value={draft.chat_language} onChange={event => setDraft({ ...draft, chat_language: event.target.value })}>
              <option value="am">Amharic (አማርኛ)</option>
              <option value="en">English</option>
            </Select>
          </Field>
        </div>
        <StepFooter back={back}><Button type="submit" loading={busy}>Save and continue {!busy && <ArrowRight className="h-4 w-4" />}</Button></StepFooter>
      </form>
    </Card>
  );
}

function TelegramStep({ owner, onChanged, onNext, back }: { owner: boolean; onChanged: () => void; onNext: () => void; back?: () => void }) {
  const toast = useToast();
  const [bot, setBot] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api<{ profile: Profile }>('/api/settings').then(({ profile }) => setBot(profile.telegram_bot_username)).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);
  if (bot === null) return <Card className="h-64 animate-pulse" />;

  async function connect(event: FormEvent) {
    event.preventDefault();
    setBusy('connect');
    try {
      const { username } = await api<{ username: string }>('/api/settings/telegram', { method: 'PUT', body: { token } });
      setBot(username);
      setToken('');
      toast.success(`@${username} connected`, 'Your AI now answers on Telegram');
      onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function linkCode() {
    setBusy('code');
    try { setCode((await api<{ code: string }>('/api/settings/telegram/owner', { method: 'POST' })).code); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  const command = `/owner ${code}`;
  return (
    <Card className="pb-5">
      <CardHeader icon={Send} tint="blue" title="Telegram" subtitle="Buyers chat with your AI through your own Telegram bot" />
      <div className="space-y-5 px-5 py-5">
        {bot ? (
          <div className="flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-green-400" />
            <div>
              <div className="font-semibold text-green-300">Connected: @{bot}</div>
              <div className="text-xs text-gray-400">Buyers chat at <a className="text-brand-bright hover:underline" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">t.me/{bot}</a>. Change it later in Settings › Telegram.</div>
            </div>
          </div>
        ) : (
          <form onSubmit={connect} className="space-y-3">
            <ol className="list-decimal space-y-1 rounded-xl border border-ink-700 bg-ink-850 py-3 pl-9 pr-4 text-sm text-gray-300">
              <li>In Telegram, open <a className="text-brand-bright hover:underline" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a> and send <code className="text-white">/newbot</code>.</li>
              <li>Choose a name (e.g. your shop&apos;s name) and a username ending in <code className="text-white">bot</code>.</li>
              <li>BotFather replies with a token like <code className="text-white">123456789:AA…</code>. Copy it and paste it below.</li>
            </ol>
            <Field label="Bot token from @BotFather" hint="Stored encrypted. Only used on our server to talk to Telegram.">
              <Input type="password" value={token} onChange={event => setToken(event.target.value)} placeholder="123456789:AA…" className="font-mono" autoComplete="off" required />
            </Field>
            <Button type="submit" loading={busy === 'connect'}>Connect bot</Button>
          </form>
        )}

        {bot && (
          <div className="space-y-3 border-t border-ink-700 pt-5">
            <div className="text-sm font-semibold text-white">Get orders on your own Telegram</div>
            {owner ? (
              <div className="flex items-center gap-2 text-sm text-green-400"><CheckCircle2 className="h-4 w-4" /> Your Telegram account is linked. New orders arrive there with Approve / Reject buttons.</div>
            ) : (
              <>
                <p className="text-xs text-muted">Each new order and payment screenshot is sent to you with Approve / Reject buttons.</p>
                {code && (
                  <div className="rounded-xl border border-ink-700 bg-ink-850 p-4 text-sm">
                    <div className="text-gray-300">From your own Telegram, send this to <a className="text-brand-bright hover:underline" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">@{bot}</a>:</div>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="rounded-lg bg-ink-800 px-3 py-1.5 font-mono text-white">{command}</code>
                      <button type="button" onClick={() => void navigator.clipboard.writeText(command).then(() => toast.success('Command copied'))}
                        aria-label="Copy command" className="rounded p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><Copy className="h-4 w-4" /></button>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" loading={busy === 'code'} onClick={() => void linkCode()}>{code ? 'New link code' : 'Get link code'}</Button>
                  {code && <Button type="button" variant="ghost" onClick={onChanged}>I sent it — check</Button>}
                </div>
              </>
            )}
          </div>
        )}
      </div>
      <StepFooter back={back}><Button type="button" onClick={onNext}>Continue <ArrowRight className="h-4 w-4" /></Button></StepFooter>
    </Card>
  );
}

function DoneStep({ checklist, goTo, finish, busy }: { checklist: SetupChecklist; goTo: (step: number) => void; finish: () => void; busy: boolean }) {
  const items = checklistItems(checklist);
  const done = items.filter(item => item.done).length;
  return (
    <Card className="pb-5">
      <CardHeader icon={PartyPopper} tint="green" title={done === items.length ? 'Your shop is ready!' : 'Almost there'}
        subtitle={`${done} of ${items.length} done. You can fix anything missing now or later.`} />
      <ul className="mt-4 divide-y divide-ink-700">
        {items.map(item => (
          <li key={item.label} className="flex items-center gap-3 px-5 py-3 text-sm">
            {item.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-green-400" /> : <Circle className="h-5 w-5 shrink-0 text-gray-600" />}
            <span className={cn('flex-1', item.done ? 'text-gray-300' : 'text-white')}>{item.label}</span>
            {!item.done && <button type="button" onClick={() => goTo(item.step)} className="text-xs text-brand-bright hover:underline">Fix</button>}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end px-5">
        <Button onClick={finish} loading={busy}>Open dashboard {!busy && <ArrowRight className="h-4 w-4" />}</Button>
      </div>
    </Card>
  );
}
