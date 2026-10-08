'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { formatInTimeZone } from 'date-fns-tz';
import { Bot, Check, MessageSquare, PhoneCall, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { Business, Faq, TransferContact } from '@/lib/booking';
import { errorMessage } from '@/lib/errors';
import { useBusiness } from '@/providers/BusinessProvider';

export function ReceptionistSettings({ onSaved }: { onSaved: (message: string) => void }) {
  const { demo, workspace, saveBusiness, busy } = useBusiness();
  const [draft, setDraft] = useState<Business | undefined>(workspace?.business);
  const [error, setError] = useState('');
  if (!workspace || !draft) return null;
  const business = draft;

  const setFaq = (index: number, faq: Faq) => setDraft({ ...business, ai_faqs: business.ai_faqs.map((entry, position) => position === index ? faq : entry) });
  const setContact = (index: number, contact: TransferContact) => setDraft({ ...business, ai_transfer_contacts: business.ai_transfer_contacts.map((entry, position) => position === index ? contact : entry) });

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    try {
      await saveBusiness({
        ...business,
        ai_greeting: business.ai_greeting.trim(),
        ai_personality: business.ai_personality.trim(),
        ai_faqs: business.ai_faqs.map(faq => ({ question: faq.question.trim(), answer: faq.answer.trim() })),
        ai_transfer_contacts: business.ai_transfer_contacts.map(contact => ({ name: contact.name.trim(), number: contact.number.trim(), description: contact.description.trim() })),
      });
      onSaved('Receptionist settings saved. They apply from the next call.');
    } catch (issue) { setError(errorMessage(issue)); }
  }

  return <form className="settings-form" onSubmit={submit}>
    <div className="section-heading"><div><span className="eyebrow">AI RECEPTIONIST</span><h2>How your receptionist answers</h2></div><Bot size={22} className="muted" /></div>
    <label className="check-label"><input type="checkbox" checked={business.ai_enabled} onChange={event => setDraft({ ...business, ai_enabled: event.target.checked })} />Answer calls with the AI receptionist</label>
    <label>Greeting<input maxLength={300} value={business.ai_greeting} onChange={event => setDraft({ ...business, ai_greeting: event.target.value })} placeholder={`Thank you for calling ${business.name}! How can I help you today?`} /></label>
    <label>Personality and instructions<textarea rows={5} maxLength={2000} value={business.ai_personality} onChange={event => setDraft({ ...business, ai_personality: event.target.value })} placeholder="Warm and friendly. Keep answers short. Never quote prices that are not in the FAQs..." /></label>
    <p className="field-note">Your opening hours and service menu (with prices) are shared with the receptionist automatically. It books into the same calendar you see under Appointments.</p>

    <div className="section-heading hours-heading"><div><span className="eyebrow">KNOWLEDGE</span><h2>Frequently asked questions</h2></div><span className="small-muted">{business.ai_faqs.length} / 50</span></div>
    <div className="ai-list">{business.ai_faqs.map((faq, index) => <div className="ai-row" key={index}>
      <div className="ai-row-fields"><input aria-label={`Question ${index + 1}`} required maxLength={300} value={faq.question} placeholder="Where are you located?" onChange={event => setFaq(index, { ...faq, question: event.target.value })} /><textarea aria-label={`Answer ${index + 1}`} required rows={2} maxLength={1000} value={faq.answer} placeholder="We're on Bole Road, near Edna Mall." onChange={event => setFaq(index, { ...faq, answer: event.target.value })} /></div>
      <button type="button" className="icon-button" aria-label={`Remove question ${index + 1}`} title="Remove" onClick={() => setDraft({ ...business, ai_faqs: business.ai_faqs.filter((_, position) => position !== index) })}><Trash2 size={16} /></button>
    </div>)}</div>
    <button type="button" className="secondary" disabled={business.ai_faqs.length >= 50} onClick={() => setDraft({ ...business, ai_faqs: [...business.ai_faqs, { question: '', answer: '' }] })}><Plus size={15} />Add question</button>

    <div className="section-heading hours-heading"><div><span className="eyebrow">CALL TRANSFERS</span><h2>People the receptionist can transfer to</h2></div><span className="small-muted">{business.ai_transfer_contacts.length} / 20</span></div>
    <div className="ai-list">{business.ai_transfer_contacts.map((contact, index) => <div className="ai-row" key={index}>
      <div className="ai-row-fields contact-fields"><input aria-label={`Contact ${index + 1} name`} required maxLength={80} value={contact.name} placeholder="Manager" onChange={event => setContact(index, { ...contact, name: event.target.value })} /><input aria-label={`Contact ${index + 1} phone`} type="tel" required maxLength={40} value={contact.number} placeholder="+2519..." onChange={event => setContact(index, { ...contact, number: event.target.value })} /><input aria-label={`Contact ${index + 1} handles`} maxLength={200} value={contact.description} placeholder="Complaints, events and catering" onChange={event => setContact(index, { ...contact, description: event.target.value })} /></div>
      <button type="button" className="icon-button" aria-label={`Remove contact ${index + 1}`} title="Remove" onClick={() => setDraft({ ...business, ai_transfer_contacts: business.ai_transfer_contacts.filter((_, position) => position !== index) })}><Trash2 size={16} /></button>
    </div>)}</div>
    <button type="button" className="secondary" disabled={business.ai_transfer_contacts.length >= 20} onClick={() => setDraft({ ...business, ai_transfer_contacts: [...business.ai_transfer_contacts, { name: '', number: '', description: '' }] })}><Plus size={15} />Add contact</button>
    <p className="field-note">Transfers only happen on real phone calls.</p>

    {!demo && <div className="notice run-hint"><strong>Talk to your receptionist on this computer</strong><p>In the AIReceptionist folder, set <code>RECEPTIONIST_BUSINESS_ID={business.id}</code> in <code>.env</code>, then run <code>.venv\Scripts\python -m receptionist.agent console</code>.</p></div>}
    {error && <p className="error-message" role="alert">{error}</p>}
    <div className="form-actions"><button className="primary" disabled={busy}><Save size={16} />{busy ? 'Saving...' : 'Save receptionist'}</button></div>
  </form>;
}

type Call = { id: string; caller_phone: string; started_at: string; duration_seconds: number | null; outcomes: string[]; transcript: { role: string; text: string }[] };
type CallerMessage = { id: string; caller_name: string; callback_number: string; body: string; status: 'new' | 'done'; created_at: string };

export function CallsAndMessages() {
  const { demo, workspace } = useBusiness();
  const [calls, setCalls] = useState<Call[]>([]);
  const [messages, setMessages] = useState<CallerMessage[]>([]);
  const [open, setOpen] = useState<string>();
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState('');

  useEffect(() => {
    if (demo) return;
    let active = true;
    Promise.all([api<{ calls: Call[] }>('/api/calls'), api<{ messages: CallerMessage[] }>('/api/messages')])
      .then(([callData, messageData]) => { if (active) { setCalls(callData.calls); setMessages(messageData.messages); } })
      .catch(issue => { if (active) setError(errorMessage(issue)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [demo]);

  async function markDone(message: CallerMessage) {
    const status = message.status === 'new' ? 'done' : 'new';
    try {
      await api(`/api/messages/${message.id}`, { method: 'PATCH', body: { status } });
      setMessages(messages.map(item => item.id === message.id ? { ...item, status } : item));
    } catch (issue) { setError(errorMessage(issue)); }
  }

  if (demo) return <div className="empty-state"><PhoneCall size={28} /><h3>Calls appear in real workspaces</h3><p>Sign in to see calls and messages from your AI receptionist.</p></div>;
  if (loading) return <div className="loading-state" role="status"><span className="loading-spinner" />Loading calls...</div>;
  const timezone = workspace?.business.timezone ?? 'UTC';
  const when = (instant: string) => formatInTimeZone(instant, timezone, 'dd MMM, HH:mm');

  return <>
    {error && <p className="error-message" role="alert">{error}</p>}
    <section className="data-section">
      <div className="section-heading"><div><h2>Messages</h2><p className="small-muted">{messages.filter(item => item.status === 'new').length} waiting for a call back</p></div><MessageSquare size={18} className="muted" /></div>
      {messages.length ? <div className="ai-list">{messages.map(message => <article className={`message-row ${message.status}`} key={message.id}>
        <div><strong>{message.caller_name || 'Unknown caller'}</strong> <span className="small-muted">{message.callback_number} &middot; {when(message.created_at)}</span><p>{message.body}</p></div>
        <button className="secondary" onClick={() => void markDone(message)}><Check size={15} />{message.status === 'new' ? 'Mark done' : 'Reopen'}</button>
      </article>)}</div> : <div className="empty-state"><MessageSquare size={28} /><h3>No messages yet</h3><p>Messages the receptionist takes will appear here.</p></div>}
    </section>
    <section className="data-section">
      <div className="section-heading"><div><h2>Recent calls</h2><p className="small-muted">{calls.length} call{calls.length === 1 ? '' : 's'}</p></div><PhoneCall size={18} className="muted" /></div>
      {calls.length ? <div className="ai-list">{calls.map(call => <article className="call-row" key={call.id}>
        <button className="call-summary" aria-expanded={open === call.id} onClick={() => setOpen(open === call.id ? undefined : call.id)}>
          <strong>{call.caller_phone || 'Unknown number'}</strong>
          <span className="small-muted">{when(call.started_at)}{call.duration_seconds !== null && ` · ${Math.round(call.duration_seconds)}s`}</span>
          <span className="call-outcomes">{call.outcomes.map(outcome => <span className="badge-status scheduled" key={outcome}>{outcome.replaceAll('_', ' ')}</span>)}</span>
        </button>
        {open === call.id && <ol className="transcript">{call.transcript.length ? call.transcript.map((line, index) => <li key={index} className={line.role}><span>{line.role === 'user' ? 'Caller' : line.role === 'assistant' ? 'Receptionist' : line.role}</span>{line.text}</li>) : <li>No transcript recorded.</li>}</ol>}
      </article>)}</div> : <div className="empty-state"><PhoneCall size={28} /><h3>No calls yet</h3><p>Calls handled by your receptionist will appear here.</p></div>}
    </section>
  </>;
}
