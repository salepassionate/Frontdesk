'use client';

import { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Select } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Settings > Telegram > how the AI chats and how buyers pay (businesses.chat_mode / payment_flow).

type Behaviour = { chat_mode: 'auto' | 'shop' | 'listings'; payment_flow: 'screenshot' | 'on_delivery' };

const CHAT_MODES = [
  { id: 'auto', label: 'Automatic (recommended)', hint: 'The AI picks shop or listings chat from what you sell.' },
  { id: 'shop', label: 'Shop: products with sizes and orders', hint: 'Buyers choose a product and size, and the AI prepares an order.' },
  { id: 'listings', label: 'Listings: properties, services and bookings', hint: 'The AI shows listings and books visits or appointments.' },
] as const;
const PAYMENT_FLOWS = [
  { id: 'screenshot', label: 'Ask for a payment screenshot', hint: 'Buyers send proof of payment. Needs payment instructions (above).' },
  { id: 'on_delivery', label: 'Pay on delivery or pickup', hint: 'No payment step in the chat; your team reviews the order.' },
] as const;

export function ShopBehaviourCard() {
  const toast = useToast();
  const [saved, setSaved] = useState<Behaviour | null>(null);
  const [draft, setDraft] = useState<Behaviour | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Behaviour>('/api/settings/orders').then(loaded => {
      const value = { chat_mode: loaded.chat_mode ?? 'auto', payment_flow: loaded.payment_flow ?? 'screenshot' };
      setSaved(value); setDraft(value);
    }).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!draft || !saved) return null;
  const changed = draft.chat_mode !== saved.chat_mode || draft.payment_flow !== saved.payment_flow;

  async function save() {
    if (!draft) return;
    setBusy(true);
    try {
      await api('/api/settings/orders/behaviour', { method: 'PATCH', body: draft });
      setSaved(draft);
      toast.success('Chat behaviour saved');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={MessageSquareText} tint="blue" title="How the AI chats" subtitle="What kind of conversation buyers get, and how they pay" />
      <div className="grid gap-4 px-5 pt-5 md:grid-cols-2">
        <Field label="What kind of chat" hint={CHAT_MODES.find(mode => mode.id === draft.chat_mode)?.hint}>
          <Select value={draft.chat_mode} onChange={event => setDraft({ ...draft, chat_mode: event.target.value as Behaviour['chat_mode'] })}>
            {CHAT_MODES.map(mode => <option key={mode.id} value={mode.id}>{mode.label}</option>)}
          </Select>
        </Field>
        <Field label="How buyers pay" hint={PAYMENT_FLOWS.find(flow => flow.id === draft.payment_flow)?.hint}>
          <Select value={draft.payment_flow} onChange={event => setDraft({ ...draft, payment_flow: event.target.value as Behaviour['payment_flow'] })}>
            {PAYMENT_FLOWS.map(flow => <option key={flow.id} value={flow.id}>{flow.label}</option>)}
          </Select>
        </Field>
      </div>
      <div className="px-5 pt-4"><Button onClick={() => void save()} loading={busy} disabled={!changed}>Save</Button></div>
    </Card>
  );
}
