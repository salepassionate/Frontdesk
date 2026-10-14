'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Building2, Check, Clock, CreditCard, ExternalLink, Globe2, Info, MapPin, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Tabs } from '@/components/ui/Tabs';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { CURRENCIES, DAYS_OF_WEEK, INDUSTRIES } from '@/constants';

// Business Settings (docs/APP_SPEC.md C22).

type Profile = {
  name: string; phone: string; email: string; website: string; industry_id: string; address: string;
  city: string; state: string; zip: string; timezone: string; currency: string;
  chapa_secret_set: boolean; telegram_bot_username: string;
};
type DayHours = { day: number; is_open: boolean; open: string; close: string };
type Settings = { profile: Profile; hours: DayHours[]; clientPortalActive: boolean };
type Tab = 'profile' | 'hours' | 'chapa' | 'telegram';

function timezones(current: string) {
  const supported = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  return supported.includes(current) ? supported : [current, ...supported];
}

export function SettingsView() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>('profile');
  const [error, setError] = useState('');

  useEffect(() => {
    api<Settings>('/api/settings').then(setSettings).catch(issue => setError(errorMessage(issue)));
  }, []);

  if (error) return <Card className="p-6 text-sm text-crimson-bright">{error}</Card>;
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
        { id: 'profile', label: '🏢 Business Profile' },
        { id: 'hours', label: '🕒 Business Hours' },
        { id: 'chapa', label: '💳 Chapa Payments' },
        { id: 'telegram', label: '📨 Telegram' },
      ]} />
      {tab === 'profile' && <ProfileTab profile={settings.profile} onSaved={profile => setSettings({ ...settings, profile })} />}
      {tab === 'hours' && <HoursTab hours={settings.hours} onSaved={hours => setSettings({ ...settings, hours })} />}
      {tab === 'telegram' && <TelegramTab profile={settings.profile} onSaved={profile => setSettings({ ...settings, profile })} />}
      {tab === 'chapa' && <ChapaTab profile={settings.profile} onSaved={profile => setSettings({ ...settings, profile })} />}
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
          <Field label="Phone Number"><Input value={draft.phone} onChange={set('phone')} placeholder="(555) 000-0000" /></Field>
          <Field label="Email Address"><Input type="email" value={draft.email} onChange={set('email')} placeholder="info@yourbusiness.com" /></Field>
          <Field label="Website"><Input value={draft.website} onChange={set('website')} placeholder="https://yourbusiness.com" /></Field>
          <Field label="Industry">
            <Select value={draft.industry_id} onChange={set('industry_id')}>
              {INDUSTRIES.map(entry => <option key={entry.id} value={entry.id}>{entry.emoji} {entry.label}</option>)}
            </Select>
          </Field>
        </div>
      </Card>
      <Card className="pb-5">
        <CardHeader icon={MapPin} tint="green" title="Business Location" subtitle="Physical address shown to clients" />
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-4">
          <Field label="Street Address" className="md:col-span-4"><Input value={draft.address} onChange={set('address')} placeholder="123 Realty Street, Suite 100" /></Field>
          <Field label="City" className="md:col-span-2"><Input value={draft.city} onChange={set('city')} placeholder="Austin" /></Field>
          <Field label="State"><Input value={draft.state} onChange={set('state')} placeholder="TX" /></Field>
          <Field label="ZIP Code"><Input value={draft.zip} onChange={set('zip')} placeholder="78701" /></Field>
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
      <div className="flex items-center gap-4">
        <Button type="submit" loading={busy}>{!busy && <Check className="h-4 w-4" />} Save Changes</Button>
        <span className="text-xs text-muted">Industry changes relabel your dashboard instantly.</span>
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
          <Clock className="h-5 w-5 text-crimson-bright" />
          <span className="text-sm font-semibold text-white">{openDays === 7 ? 'Open 7 days a week' : openDays === 0 ? 'Closed all week' : `Open ${openDays} days a week`}</span>
        </div>
        <div className="flex gap-1.5">
          {draft.map(day => (
            <span key={day.day} className={cn('flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold',
              day.is_open ? 'bg-crimson/20 text-crimson-bright' : 'bg-ink-750 text-gray-600')}>{DAYS_OF_WEEK[day.day][0]}</span>
          ))}
        </div>
      </Card>
      <Card className="pb-2">
        <CardHeader icon={Clock} title="Weekly Schedule" subtitle="Toggle each day and set open/close times" />
        <div className="mt-4 divide-y divide-ink-700">
          {draft.map((day, index) => (
            <div key={day.day} className="flex flex-wrap items-center gap-4 px-5 py-3">
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold',
                day.is_open ? 'bg-crimson/15 text-crimson-bright' : 'bg-ink-750 text-gray-500')}>{DAYS_OF_WEEK[day.day].slice(0, 3)}</span>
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

function TelegramTab({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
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
                ? <>Buyers chat at <a className="text-crimson-bright hover:underline" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">t.me/{bot}</a></>
                : 'Create a bot with @BotFather in Telegram (/newbot), then paste its token here.'}</div>
            </div>
          </div>
          <form onSubmit={connect} className="space-y-3">
            <Field label={bot ? 'Replace with another bot token' : 'Bot token from @BotFather'} hint="Stored encrypted. Only used on our server to talk to Telegram.">
              <Input type="password" value={token} onChange={event => setToken(event.target.value)} placeholder="123456789:AA…" className="font-mono" autoComplete="off" required />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy}>{bot ? 'Replace bot' : 'Connect bot'}</Button>
              {bot && <Button type="button" variant="ghost" onClick={() => void disconnect()} disabled={busy}>Disconnect</Button>}
            </div>
          </form>
        </div>
      </Card>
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
    </div>
  );
}
