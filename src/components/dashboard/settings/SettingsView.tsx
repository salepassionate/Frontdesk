'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle, BellRing, Bot, Brain, Building2, Check, Clock, Compass, Copy, CreditCard, ExternalLink,
  FolderTree, Globe2, Info, MapPin, MessageCircle, Palette, Puzzle, Send, ShieldCheck, ShoppingBag, Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Tabs } from '@/components/ui/Tabs';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { CURRENCIES, DAYS_OF_WEEK, INDUSTRIES, industry, termsFor } from '@/constants';
import { useDashboard } from '../DashboardContext';
import { BotMessagesTab } from './BotMessagesTab';
import { ModulesTab } from './ModulesTab';
import { ProductFieldsTab } from './ProductFieldsTab';
import { ShopBehaviourCard } from './ShopBehaviourCard';
import { MenuTab } from './MenuTab';
import { BrandingTab } from './BrandingTab';
import { StagesTab } from './StagesTab';
import { TelegramSimulator } from './TelegramSimulator';
import { TelegramDiagnostics } from './TelegramDiagnostics';
import { KnowledgeTab } from './KnowledgeTab';
import { IntegrationsTab } from './IntegrationsTab';

// Business Settings (docs/APP_SPEC.md C22).

type Profile = {
  name: string; phone: string; email: string; website: string; industry_id: string; address: string;
  city: string; state: string; zip: string; timezone: string; currency: string;
  chapa_secret_set: boolean; telegram_bot_username: string;
  custom_terms?: { appointments?: string; appointment?: string; customers?: string; customer?: string };
};
type DayHours = { day: number; is_open: boolean; open: string; close: string };
type Settings = { profile: Profile; hours: DayHours[]; clientPortalActive: boolean };
type Tab = 'profile' | 'hours' | 'chapa' | 'telegram' | 'knowledge' | 'integrations' | 'modules' | 'messages' | 'stages' | 'fields' | 'menu' | 'branding';

function TabLabel({ icon: Icon, children }: { icon: typeof Building2; children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" /> {children}</span>;
}

function timezones(current: string) {
  const supported = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  return supported.includes(current) ? supported : [current, ...supported];
}

export function SettingsView() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>('profile');
  const [error, setError] = useState('');
  // Chapa keys, the bot token and the owner's alerts are the owner's (the API refuses others too).
  const business = useDashboard().business;
  const role = business?.role;
  const owner = role === 'owner';
  // v1 fragrance launch: these tabs configure things that don't apply yet (Product fields re-defines the
  // built-in scent schema, Menu/Branding/Customer stages/Bot messages tune pages that are themselves
  // hidden for this industry - see db/menu.sql). Re-enable per tab once a fragrance shop actually needs it.
  const simplifiedStaffTabs = business?.industry_id === 'fragrance';

  useEffect(() => {
    api<Settings>('/api/settings').then(setSettings).catch(issue => setError(errorMessage(issue)));
  }, []);
  // Deep links such as /dashboard/settings?tab=fields (from the Catalog) open that tab; the tab is checked
  // against the ones this role can see, so a link never shows a tab the strip would hide.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab');
    const shared: Tab[] = ['profile', 'hours', 'telegram', 'knowledge', 'integrations'];
    const staff: Tab[] = simplifiedStaffTabs ? ['modules'] : ['modules', 'messages', 'stages', 'fields', 'menu', 'branding'];
    const allowed = [...shared, ...(owner ? (['chapa'] as Tab[]) : []), ...(role === 'owner' || role === 'manager' ? staff : [])];
    if (wanted && (allowed as string[]).includes(wanted)) setTab(wanted as Tab);
  }, [owner, role, simplifiedStaffTabs]);

  if (error) return <Card className="p-6 text-sm text-red-400">{error}</Card>;
  if (!settings) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Business Settings</h2>
        <p className="mt-1 text-sm text-muted">Manage your business profile and operating hours</p>
      </div>
      {settings.clientPortalActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-blue-500/30 bg-blue-500/10 px-5 py-4">
          <div>
            <div className="text-sm font-semibold text-white">Client Portal Active</div>
            <div className="text-xs text-blue-200/70">You have both Agent and Client accounts on this email.</div>
          </div>
          <a href="/portal/appointments" className="inline-flex items-center gap-1.5 rounded-field border border-blue-500/40 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20">
            <ExternalLink className="h-3.5 w-3.5" /> Open Portal
          </a>
        </div>
      )}
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'profile', label: <TabLabel icon={Building2}>Business Profile</TabLabel> },
        { id: 'hours', label: <TabLabel icon={Clock}>Business Hours</TabLabel> },
        ...(owner ? [{ id: 'chapa' as const, label: <TabLabel icon={CreditCard}>Chapa Payments</TabLabel> }] : []),
        { id: 'telegram', label: <TabLabel icon={Send}>Telegram</TabLabel> },
        { id: 'knowledge', label: <TabLabel icon={Brain}>Knowledge Base</TabLabel> },
        { id: 'integrations', label: <TabLabel icon={Bot}>AI & Integrations</TabLabel> },
        ...(role === 'owner' || role === 'manager' ? [
          { id: 'modules' as const, label: <TabLabel icon={Puzzle}>Modules</TabLabel> },
          ...(simplifiedStaffTabs ? [] : [
          { id: 'messages' as const, label: <TabLabel icon={MessageCircle}>Bot messages</TabLabel> },
          { id: 'stages' as const, label: <TabLabel icon={Compass}>Customer stages</TabLabel> },
          { id: 'fields' as const, label: <TabLabel icon={Tag}>Product fields</TabLabel> },
          { id: 'menu' as const, label: <TabLabel icon={FolderTree}>Menu</TabLabel> },
          { id: 'branding' as const, label: <TabLabel icon={Palette}>Branding</TabLabel> },
          ]),
        ] : []),
      ]} />
      {tab === 'profile' && <ProfileTab profile={settings.profile} onSaved={profile => setSettings({ ...settings, profile })} />}
      {tab === 'hours' && <HoursTab hours={settings.hours} onSaved={hours => setSettings({ ...settings, hours })} />}
      {tab === 'telegram' && <TelegramTab owner={owner} profile={settings.profile} onSaved={profile => setSettings({ ...settings, profile })} />}
      {tab === 'knowledge' && <KnowledgeTab />}
      {tab === 'integrations' && <IntegrationsTab />}
      {tab === 'fields' && <ProductFieldsTab />}
      {tab === 'messages' && <BotMessagesTab />}
      {tab === 'modules' && <ModulesTab currency={settings.profile.currency} />}
      {tab === 'stages' && <StagesTab />}
      {tab === 'menu' && <MenuTab />}
      {tab === 'branding' && <BrandingTab />}
      {tab === 'chapa' && owner && <ChapaTab profile={settings.profile} onSaved={profile => setSettings({ ...settings, profile })} />}
    </div>
  );
}

function ProfileTab({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const router = useRouter();
  const toast = useToast();
  const [draft, setDraft] = useState(profile);
  const [busy, setBusy] = useState(false);
  const set = (field: keyof Profile) => (event: { target: { value: string } }) => setDraft({ ...draft, [field]: event.target.value });

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/api/settings/profile', { method: 'PUT', body: draft });
      onSaved(draft);
      toast.success('Business profile saved');
      router.refresh(); // sidebar name and industry wording update immediately
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <Card className="pb-5">
        <CardHeader icon={Building2} title="Business Identity" />
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-2">
          <Field label="Business Name *" className="md:col-span-2"><Input value={draft.name} onChange={set('name')} required maxLength={80} /></Field>
          <Field label="Phone Number"><Input value={draft.phone} onChange={set('phone')} placeholder="+251 91 234 5678" /></Field>
          <Field label="Email Address"><Input type="email" value={draft.email} onChange={set('email')} placeholder="info@yourbusiness.com" /></Field>
          <Field label="Website"><Input value={draft.website} onChange={set('website')} placeholder="https://yourbusiness.com" /></Field>
          <Field label="Industry">
            <Select value={draft.industry_id} onChange={set('industry_id')}>
              {INDUSTRIES.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </Select>
          </Field>
        </div>
      </Card>
      <Card className="pb-5">
        <CardHeader icon={MapPin} tint="green" title="Business Location" subtitle="Physical address shown to clients" />
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-4">
          <Field label="Street Address" className="md:col-span-4"><Input value={draft.address} onChange={set('address')} placeholder="Bole Road, near Edna Mall" /></Field>
          <Field label="City" className="md:col-span-2"><Input value={draft.city} onChange={set('city')} placeholder="Addis Ababa" /></Field>
          <Field label="Sub-city / Region"><Input value={draft.state} onChange={set('state')} placeholder="Bole" /></Field>
          <Field label="Postal Code (optional)"><Input value={draft.zip} onChange={set('zip')} placeholder="1000" /></Field>
        </div>
      </Card>
      <Card className="pb-5">
        <CardHeader icon={Globe2} tint="purple" title="Regional Settings" subtitle="Timezone and currency used for bookings, availability, prices and payments" />
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-2">
          <Field label="Timezone">
            <Select value={draft.timezone} onChange={set('timezone')}>
              {timezones(draft.timezone).map(zone => <option key={zone} value={zone}>{zone}</option>)}
            </Select>
          </Field>
          <Field label="Currency">
            <Select value={draft.currency} onChange={set('currency')}>
              {CURRENCIES.map(entry => <option key={entry.code} value={entry.code}>{entry.code} — {entry.name}</option>)}
            </Select>
          </Field>
        </div>
      </Card>
      <Card className="pb-5">
        <CardHeader icon={Tag} tint="orange" title="Vocabulary & Terminology" subtitle="Customize how bookings and clients are named across your dashboard and widgets" />
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-2">
          <Field label="Appointments Label (Plural)" hint={`Default for ${industry(draft.industry_id).label}: "${termsFor(draft.industry_id).appointments}"`}>
            <Input
              value={draft.custom_terms?.appointments ?? ''}
              onChange={event => setDraft({ ...draft, custom_terms: { ...draft.custom_terms, appointments: event.target.value } })}
              placeholder={termsFor(draft.industry_id).appointments}
            />
          </Field>
          <Field label="Appointment Label (Singular)" hint={`Default: "${termsFor(draft.industry_id).appointment}"`}>
            <Input
              value={draft.custom_terms?.appointment ?? ''}
              onChange={event => setDraft({ ...draft, custom_terms: { ...draft.custom_terms, appointment: event.target.value } })}
              placeholder={termsFor(draft.industry_id).appointment}
            />
          </Field>
          <Field label="Customers Label (Plural)" hint={`Default for ${industry(draft.industry_id).label}: "${termsFor(draft.industry_id).customers}"`}>
            <Input
              value={draft.custom_terms?.customers ?? ''}
              onChange={event => setDraft({ ...draft, custom_terms: { ...draft.custom_terms, customers: event.target.value } })}
              placeholder={termsFor(draft.industry_id).customers}
            />
          </Field>
          <Field label="Customer Label (Singular)" hint={`Default: "${termsFor(draft.industry_id).customer}"`}>
            <Input
              value={draft.custom_terms?.customer ?? ''}
              onChange={event => setDraft({ ...draft, custom_terms: { ...draft.custom_terms, customer: event.target.value } })}
              placeholder={termsFor(draft.industry_id).customer}
            />
          </Field>
        </div>
      </Card>
      <div className="flex items-center gap-4">
        <Button type="submit" loading={busy}>{!busy && <Check className="h-4 w-4" />} Save Changes</Button>
        <span className="text-xs text-muted">Industry and terminology changes relabel your dashboard instantly.</span>
      </div>
    </form>
  );
}

function hoursBetween(open: string, close: string) {
  const [oh, om] = open.split(':').map(Number);
  const [ch, cm] = close.split(':').map(Number);
  const minutes = ch * 60 + cm - (oh * 60 + om);
  if (minutes <= 0) return '—';
  return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`;
}

function HoursTab({ hours, onSaved }: { hours: DayHours[]; onSaved: (hours: DayHours[]) => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState(hours);
  const [busy, setBusy] = useState(false);
  const openDays = draft.filter(day => day.is_open).length;
  const update = (index: number, patch: Partial<DayHours>) => setDraft(draft.map((day, position) => position === index ? { ...day, ...patch } : day));

  async function save() {
    setBusy(true);
    try {
      await api('/api/settings/hours', { method: 'PUT', body: { hours: draft } });
      onSaved(draft);
      toast.success('Business hours saved');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-brand-bright" />
          <span className="text-sm font-semibold text-white">{openDays === 7 ? 'Open 7 days a week' : openDays === 0 ? 'Closed all week' : `Open ${openDays} days a week`}</span>
        </div>
        <div className="flex gap-1.5">
          {draft.map(day => (
            <span key={day.day} className={cn('flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold',
              day.is_open ? 'bg-brand/20 text-brand-bright' : 'bg-ink-750 text-gray-600')}>{DAYS_OF_WEEK[day.day][0]}</span>
          ))}
        </div>
      </Card>
      <Card className="pb-2">
        <CardHeader icon={Clock} title="Weekly Schedule" subtitle="Toggle each day and set open/close times" />
        <div className="mt-4 divide-y divide-ink-700">
          {draft.map((day, index) => (
            <div key={day.day} className="flex flex-wrap items-center gap-4 px-5 py-3">
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold',
                day.is_open ? 'bg-brand/15 text-brand-bright' : 'bg-ink-750 text-gray-500')}>{DAYS_OF_WEEK[day.day].slice(0, 3)}</span>
              <span className="w-24 text-sm font-medium text-white">{DAYS_OF_WEEK[day.day]}</span>
              <Toggle checked={day.is_open} onChange={value => update(index, { is_open: value })} label={`${DAYS_OF_WEEK[day.day]} open`} />
              {day.is_open ? (
                <div className="flex items-center gap-2">
                  <Input type="time" value={day.open} onChange={event => update(index, { open: event.target.value })} className="w-32" aria-label={`${DAYS_OF_WEEK[day.day]} opens`} />
                  <span className="text-muted">→</span>
                  <Input type="time" value={day.close} onChange={event => update(index, { close: event.target.value })} className="w-32" aria-label={`${DAYS_OF_WEEK[day.day]} closes`} />
                  <span className="ml-2 text-xs text-muted">{hoursBetween(day.open, day.close)}</span>
                </div>
              ) : <span className="text-sm text-muted">Closed</span>}
            </div>
          ))}
        </div>
      </Card>
      <div className="flex items-center gap-4">
        <Button onClick={() => void save()} loading={busy}>{!busy && <Check className="h-4 w-4" />} Save Hours</Button>
        <span className="text-xs text-muted">Changes apply to the AI agent&apos;s scheduling responses</span>
      </div>
    </div>
  );
}

function ChapaTab({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const toast = useToast();
  const connected = profile.chapa_secret_set;
  const [secretKey, setSecretKey] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/api/settings/chapa', { method: 'PUT', body: { secretKey } });
      onSaved({ ...profile, chapa_secret_set: true });
      setSecretKey('');
      toast.success('Chapa key saved', 'Clients can now pay online via your Chapa account');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <Card className="pb-5">
        <CardHeader icon={CreditCard} title="Client Payments (Your Chapa Account)"
          subtitle="Clients pay deposits, orders and appointments into your Chapa account with telebirr, CBE Birr, bank or card." />
        <form onSubmit={save} className="space-y-4 px-5 pt-5">
          <div className={cn('flex items-start gap-3 rounded-xl border px-4 py-3',
            connected ? 'border-green-500/30 bg-green-500/10' : 'border-amber-500/30 bg-amber-500/10')}>
            {connected ? <ShieldCheck className="mt-0.5 h-5 w-5 text-green-400" /> : <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-400" />}
            <div>
              <div className={cn('text-sm font-semibold', connected ? 'text-green-300' : 'text-amber-300')}>
                {connected ? 'Chapa connected — clients can pay online' : 'Not connected — clients can only pay cash'}
              </div>
              <div className="text-xs text-gray-400">
                {connected ? 'Your Chapa secret key is saved. Enter a new key below to replace it.' : 'Enter your Chapa secret key to enable online payments.'}
              </div>
            </div>
          </div>
          <Field label="Secret Key (starts with CHASECK)" hint="Stored encrypted. Never shared with clients. Used server-side only to start and verify payments.">
            <div className="relative">
              <Input type={showSecret ? 'text' : 'password'} value={secretKey} onChange={event => setSecretKey(event.target.value)} required
                placeholder={connected ? '•••• (enter new key to update)' : 'CHASECK_TEST-...'} className="pr-16 font-mono" autoComplete="off" />
              <button type="button" onClick={() => setShowSecret(!showSecret)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-white">
                {showSecret ? 'Hide' : 'Show'}
              </button>
            </div>
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" loading={busy}>{connected ? <><Check className="h-4 w-4" /> Update Chapa Key</> : 'Connect Chapa'}</Button>
            <span className="text-xs text-muted">Get your key at dashboard.chapa.co → Settings → API</span>
          </div>
        </form>
      </Card>
      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white"><Info className="h-4 w-4 text-blue-400" /> Two Chapa accounts — how it works</div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-ink-700 bg-ink-850 p-4">
            <div className="text-sm font-medium text-white">Plan subscriptions (Free → Pro → Business)</div>
            <div className="mt-1 text-xs text-muted">Charged to the platform&apos;s Chapa account (set in server env vars)</div>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-850 p-4">
            <div className="text-sm font-medium text-white">Service payments from clients</div>
            <div className="mt-1 text-xs text-muted">Charged to your Chapa account — money goes directly to you</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function TelegramTab({ owner, profile, onSaved }: { owner: boolean; profile: Profile; onSaved: (profile: Profile) => void }) {
  const toast = useToast();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const bot = profile.telegram_bot_username;

  async function connect(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { username } = await api<{ username: string }>('/api/settings/telegram', { method: 'PUT', body: { token } });
      onSaved({ ...profile, telegram_bot_username: username });
      setToken('');
      toast.success(`@${username} connected`, 'Your AI now answers on Telegram');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await api('/api/settings/telegram', { method: 'DELETE' });
      onSaved({ ...profile, telegram_bot_username: '' });
      toast.success('Telegram bot disconnected');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <Card className="pb-5">
        <CardHeader icon={Globe2} title="Telegram bot" subtitle="Your AI answers buyers on Telegram, sends photos, asks for their number and follows up" />
        <div className="space-y-4 px-5 pt-5">
          <div className={cn('flex items-start gap-3 rounded-xl border px-4 py-3', bot ? 'border-green-500/30 bg-green-500/10' : 'border-amber-500/30 bg-amber-500/10')}>
            {bot ? <ShieldCheck className="mt-0.5 h-5 w-5 text-green-400" /> : <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-400" />}
            <div className="text-sm">
              <div className={cn('font-semibold', bot ? 'text-green-300' : 'text-amber-300')}>{bot ? `Connected: @${bot}` : 'Not connected'}</div>
              <div className="text-xs text-gray-400">{bot
                ? <>Buyers chat at <a className="text-brand-bright hover:underline" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">t.me/{bot}</a></>
                : 'Create a bot with @BotFather in Telegram (/newbot), then paste its token here.'}</div>
            </div>
          </div>
          {owner && <form onSubmit={connect} className="space-y-3">
            <Field label={bot ? 'Replace with another bot token' : 'Bot token from @BotFather'} hint="Stored encrypted. Only used on our server to talk to Telegram.">
              <Input type="password" value={token} onChange={event => setToken(event.target.value)} placeholder="123456789:AA…" className="font-mono" autoComplete="off" required />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy}>{bot ? 'Replace bot' : 'Connect bot'}</Button>
              {bot && <Button type="button" variant="ghost" onClick={() => void disconnect()} disabled={busy}>Disconnect</Button>}
            </div>
          </form>}
        </div>
      </Card>
      {bot && <TelegramDiagnostics botUsername={bot} />}
      <TelegramSimulator botUsername={bot} />
      {bot && (
        <Card className="p-5 text-sm text-gray-300">
          <div className="flex items-center gap-2 font-semibold text-white"><Info className="h-4 w-4 text-blue-400" /> Links that track where buyers come from</div>
          <p className="mt-2 text-xs text-muted">Post these in the right place; the buyer&apos;s card in Pipeline will show the source.</p>
          <ul className="mt-3 space-y-1 font-mono text-xs">
            {['tiktok', 'facebook', 'instagram', 'telegram_channel'].map(source => (
              <li key={source}><span className="text-gray-500">{source}:</span> https://t.me/{bot}?start={source}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Follow-ups and visit reminders: AI Skills › Follow-up.</p>
        </Card>
      )}
      <ChatOrderSettings bot={bot} owner={owner} />
      <ShopBehaviourCard />
    </div>
  );
}

type OrderSettings = {
  delivery_fee: number; free_delivery_over: number | null; payment_instructions: string; owner_linked: boolean; owner_code: string;
  chat_language: 'am' | 'en'; owner_language: 'am' | 'en'; takeover_hours: number;
  discount_mode: 'never' | 'ask_team' | 'up_to'; max_discount_pct: number; review_after_days: number;
  marketing_gap_days: number; refill_after_days: number;
};

const CHAT_LANGUAGES = [{ id: 'am', label: 'Amharic (አማርኛ)' }, { id: 'en', label: 'English' }];
const DISCOUNT_MODES = [
  { id: 'never', label: 'Never (offer smaller sizes or alternatives instead)' },
  { id: 'ask_team', label: 'Ask the team (hand the buyer to a person)' },
  { id: 'up_to', label: 'Allow up to … %' },
];

/** Chat orders (db/sales.sql): delivery fee, payment instructions, and the owner's Telegram alerts. */
function ChatOrderSettings({ bot, owner }: { bot: string; owner: boolean }) {
  const toast = useToast();
  const [settings, setSettings] = useState<OrderSettings | null>(null);
  const [draft, setDraft] = useState({
    delivery_fee: '0', free_delivery_over: '', payment_instructions: '', chat_language: 'am', owner_language: 'am', takeover_hours: '4',
    discount_mode: 'never', max_discount_pct: '5', review_after_days: '2', marketing_gap_days: '3', refill_after_days: '0',
  });
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api<OrderSettings>('/api/settings/orders').then(loaded => {
      setSettings(loaded);
      setDraft({
        delivery_fee: String(loaded.delivery_fee), free_delivery_over: loaded.free_delivery_over === null ? '' : String(loaded.free_delivery_over),
        payment_instructions: loaded.payment_instructions, chat_language: loaded.chat_language, owner_language: loaded.owner_language,
        takeover_hours: String(loaded.takeover_hours), discount_mode: loaded.discount_mode,
        max_discount_pct: loaded.max_discount_pct > 0 ? String(loaded.max_discount_pct) : '5', review_after_days: String(loaded.review_after_days),
        marketing_gap_days: String(loaded.marketing_gap_days), refill_after_days: String(loaded.refill_after_days),
      });
    }).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!settings) return null;

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy('save');
    try {
      await api('/api/settings/orders', { method: 'PATCH', body: { ...draft, free_delivery_over: draft.free_delivery_over === '' ? null : draft.free_delivery_over } });
      toast.success('Chat order settings saved');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function newCode() {
    setBusy('code');
    try {
      const { code } = await api<{ code: string }>('/api/settings/telegram/owner', { method: 'POST' });
      setSettings(current => current && { ...current, owner_code: code });
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function unlink() {
    setBusy('unlink');
    try {
      await api('/api/settings/telegram/owner', { method: 'DELETE' });
      setSettings(current => current && { ...current, owner_linked: false, owner_code: '' });
      toast.success('Owner account unlinked', 'Order alerts on Telegram are off');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  const command = `/owner ${settings.owner_code}`;
  return (
    <>
      <Card className="pb-5">
        <CardHeader icon={ShoppingBag} tint="green" title="Chat orders" subtitle="Your AI prepares orders in the chat; you approve them in Orders" />
        <form onSubmit={save} className="grid gap-4 px-5 pt-5 md:grid-cols-2">
          <Field label="Delivery fee" hint="Added to delivery orders. Pickup is always free.">
            <Input type="number" min={0} step="0.01" value={draft.delivery_fee} onChange={event => setDraft({ ...draft, delivery_fee: event.target.value })} required />
          </Field>
          <Field label="Free delivery over (optional)" hint="Orders at or above this subtotal get free delivery.">
            <Input type="number" min={0} step="0.01" value={draft.free_delivery_over} onChange={event => setDraft({ ...draft, free_delivery_over: event.target.value })} placeholder="No free delivery" />
          </Field>
          <Field label="Payment instructions" className="md:col-span-2"
            hint={`Shown to buyers after they confirm; they then send a payment screenshot. Leave empty if buyers pay on delivery. ${draft.payment_instructions.length}/1000`}>
            <Textarea value={draft.payment_instructions} onChange={event => setDraft({ ...draft, payment_instructions: event.target.value })} maxLength={1000}
              placeholder={'Telebirr: 09…\nCBE account: 1000…\nSend a screenshot of the payment here.'} />
          </Field>
          <Field label="Buyers' language" hint="Used until the buyer writes; then the bot follows the language they write in (Amharic or English).">
            <Select value={draft.chat_language} onChange={event => setDraft({ ...draft, chat_language: event.target.value })}>
              {CHAT_LANGUAGES.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="Your alerts' language" hint="New orders and payment screenshots sent to your own Telegram.">
            <Select value={draft.owner_language} onChange={event => setDraft({ ...draft, owner_language: event.target.value })}>
              {CHAT_LANGUAGES.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="Human takeover (hours)" hint="When someone on your team answers a chat, the AI stays quiet this long after their last message, unless they hand it back.">
            <Input type="number" min={1} max={72} step={1} value={draft.takeover_hours} onChange={event => setDraft({ ...draft, takeover_hours: event.target.value })} required />
          </Field>
          <Field label="Discounts when buyers ask" hint="Your AI never offers a discount on its own — only when a buyer asks for one.">
            <Select value={draft.discount_mode} onChange={event => setDraft({ ...draft, discount_mode: event.target.value })}>
              {DISCOUNT_MODES.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </Select>
          </Field>
          {draft.discount_mode === 'up_to' ? (
            <Field label="Largest discount (%)" hint="The most the AI may take off an order, 1 to 50%.">
              <Input type="number" min={1} max={50} step="0.5" value={draft.max_discount_pct} onChange={event => setDraft({ ...draft, max_discount_pct: event.target.value })} required />
            </Field>
          ) : <div className="hidden md:block" />}
          <Field label="Ask for a rating after delivery (days)" hint="The AI asks buyers to rate their order 1–5 stars; low ratings alert your team. 0 = don't ask.">
            <Input type="number" min={0} max={30} step={1} value={draft.review_after_days} onChange={event => setDraft({ ...draft, review_after_days: event.target.value })} required />
          </Field>
          <div className="hidden md:block" />
          <Field label="Marketing: at most one message per buyer every N days" hint="Only buyers who said yes to updates get these; they can say stop anytime.">
            <Input type="number" min={1} max={30} step={1} value={draft.marketing_gap_days} onChange={event => setDraft({ ...draft, marketing_gap_days: event.target.value })} required />
          </Field>
          <Field label="Refill reminder N days after delivery (0 = off)" hint="Only buyers who said yes to updates get these; they can say stop anytime.">
            <Input type="number" min={0} max={365} step={1} value={draft.refill_after_days} onChange={event => setDraft({ ...draft, refill_after_days: event.target.value })} required />
          </Field>
          <div className="md:col-span-2"><Button type="submit" loading={busy === 'save'}>{busy !== 'save' && <Check className="h-4 w-4" />} Save order settings</Button></div>
        </form>
      </Card>
      {owner && <Card className="pb-5">
        <CardHeader icon={BellRing} tint="blue" title="Owner alerts on Telegram" subtitle="Get each new order on your own Telegram with Approve / Reject buttons" />
        <div className="space-y-4 px-5 pt-5">
          {!bot ? <p className="text-sm text-muted">Connect your Telegram bot above first.</p> : (
            <>
              <div className={cn('flex items-start gap-3 rounded-xl border px-4 py-3', settings.owner_linked ? 'border-green-500/30 bg-green-500/10' : 'border-ink-700 bg-ink-850')}>
                {settings.owner_linked ? <ShieldCheck className="mt-0.5 h-5 w-5 text-green-400" /> : <Info className="mt-0.5 h-5 w-5 text-gray-400" />}
                <div className="text-sm">
                  <div className={cn('font-semibold', settings.owner_linked ? 'text-green-300' : 'text-white')}>{settings.owner_linked ? 'Owner account linked' : 'No owner account linked'}</div>
                  <div className="text-xs text-gray-400">{settings.owner_linked ? `New orders are sent to your Telegram by @${bot}.` : 'Get a code, then send it to your bot from your own Telegram account.'}</div>
                </div>
              </div>
              {settings.owner_code && (
                <div className="rounded-xl border border-ink-700 bg-ink-850 p-4 text-sm">
                  <div className="text-gray-300">Send this to <a className="text-brand-bright hover:underline" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">@{bot}</a>:</div>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="rounded-lg bg-ink-800 px-3 py-1.5 font-mono text-white">{command}</code>
                    <button type="button" onClick={() => void navigator.clipboard.writeText(command).then(() => toast.success('Command copied'))}
                      aria-label="Copy command" className="rounded p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><Copy className="h-4 w-4" /></button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" loading={busy === 'code'} onClick={() => void newCode()}>{settings.owner_code ? 'New link code' : 'Get link code'}</Button>
                {(settings.owner_linked || settings.owner_code) && <Button type="button" variant="ghost" disabled={Boolean(busy)} onClick={() => void unlink()}>Unlink</Button>}
              </div>
            </>
          )}
        </div>
      </Card>}
    </>
  );
}
