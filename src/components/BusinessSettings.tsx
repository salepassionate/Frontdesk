'use client';

import { useState, type FormEvent } from 'react';
import { Save, Store } from 'lucide-react';
import { defaultAiSettings, defaultHours, industries, timezones, weekdays, type Business } from '@/lib/booking';
import { errorMessage } from '@/lib/errors';
import { useBusiness } from '@/providers/BusinessProvider';

export default function BusinessSettings({ onSaved }: { onSaved: (message: string) => void }) {
  const { workspace, saveBusiness, busy } = useBusiness();
  const [draft, setDraft] = useState<Business>(() => workspace?.business ?? {
    id: crypto.randomUUID(), name: '', industry: 'salon', timezone: 'Africa/Addis_Ababa',
    currency: 'ETB', phone: '', opening_hours: defaultHours.map(hours => ({ ...hours })), ...defaultAiSettings,
  });
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    try { await saveBusiness({ ...draft, name: draft.name.trim(), phone: draft.phone.trim() }); onSaved('Business settings saved.'); }
    catch (issue) { setError(errorMessage(issue)); }
  }
  return <form className="settings-form" onSubmit={submit}>
    <div className="section-heading"><div><span className="eyebrow">WORKSPACE</span><h2>{workspace ? 'Business details' : 'Set up your business'}</h2></div><Store size={22} className="muted" /></div>
    <div className="form-grid">
      <label>Business name<input required minLength={2} maxLength={80} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="Your business name" /></label>
      <label>Industry<select value={draft.industry} onChange={event => setDraft({ ...draft, industry: event.target.value as Business['industry'] })}>{Object.entries(industries).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Business phone<input type="tel" maxLength={40} value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.target.value })} placeholder="Optional" /></label>
      <label>Currency<select value={draft.currency} onChange={event => setDraft({ ...draft, currency: event.target.value as Business['currency'] })}><option value="ETB">ETB - Ethiopian birr</option><option value="USD">USD - US dollar</option><option value="GBP">GBP - British pound</option></select></label>
      <label className="full-width">Business time zone<select value={draft.timezone} onChange={event => setDraft({ ...draft, timezone: event.target.value })}>{timezones.map(timezone => <option key={timezone} value={timezone}>{timezone.replaceAll('_', ' ')}</option>)}</select></label>
    </div>
    <div className="section-heading hours-heading"><div><span className="eyebrow">AVAILABILITY</span><h2>Opening hours</h2></div><span className="small-muted">{draft.timezone.replaceAll('_', ' ')}</span></div>
    <div className="hours-list">{draft.opening_hours.map((hours, index) => <div className="hours-row" key={hours.day}>
      <label className="check-label"><input type="checkbox" checked={!hours.closed} onChange={event => setDraft({ ...draft, opening_hours: draft.opening_hours.map((entry, position) => position === index ? { ...entry, closed: !event.target.checked } : entry) })} />{weekdays[hours.day]}</label>
      <div className="hours-inputs"><input aria-label={`${weekdays[hours.day]} opens`} type="time" required disabled={hours.closed} value={hours.open} onChange={event => setDraft({ ...draft, opening_hours: draft.opening_hours.map((entry, position) => position === index ? { ...entry, open: event.target.value } : entry) })} /><span>to</span><input aria-label={`${weekdays[hours.day]} closes`} type="time" required disabled={hours.closed} value={hours.close} onChange={event => setDraft({ ...draft, opening_hours: draft.opening_hours.map((entry, position) => position === index ? { ...entry, close: event.target.value } : entry) })} /></div>
      <span className={`day-status ${hours.closed ? 'closed' : ''}`}>{hours.closed ? 'Closed' : 'Open'}</span>
    </div>)}</div>
    <p className="field-note">Hours apply to new bookings. Existing appointments keep their original times. One appointment at a time per business.</p>
    {error && <p className="error-message" role="alert">{error}</p>}
    <div className="form-actions"><button className="primary" disabled={busy}><Save size={16} />{busy ? 'Saving...' : workspace ? 'Save settings' : 'Create business'}</button></div>
  </form>;
}