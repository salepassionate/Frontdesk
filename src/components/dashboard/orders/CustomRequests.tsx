'use client';

import { useState } from 'react';
import { Ban, Check, CheckCircle2, FlaskConical, Phone, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/utils';
import { useDashboard } from '../DashboardContext';

// Custom blends module (db/modules.sql): requests the AI collected in a Telegram
// chat. The owner or a manager sends the buyer a quote, then tracks the answer.

export type CustomRequest = {
  id: string; has_chat: boolean; customer_name: string; customer_phone: string; description: string; size: string; budget: string;
  status: 'new' | 'quoted' | 'accepted' | 'declined' | 'done'; quote_price: number | null; team_note: string; created_at: string; updated_at: string;
};

const TONES: Record<CustomRequest['status'], 'orange' | 'amber' | 'green' | 'red' | 'blue'> = {
  new: 'orange', quoted: 'amber', accepted: 'green', declined: 'red', done: 'blue',
};

export function CustomRequests({ requests, currency, onChanged }: { requests: CustomRequest[]; currency: string; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [quoting, setQuoting] = useState<CustomRequest | null>(null);
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const canManage = useDashboard().business?.role !== 'sales';

  async function patch(request: CustomRequest, body: object, success: string) {
    setBusy(request.id);
    try {
      const result = await api<{ notified: boolean; warning: string }>(`/api/custom-requests/${request.id}`, { method: 'PATCH', body });
      if (result.warning) toast.error(success, result.warning);
      else toast.success(success, result.notified ? 'The buyer was told on Telegram' : undefined);
      setQuoting(null);
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function openQuote(request: CustomRequest) {
    setPrice(request.quote_price === null ? '' : String(request.quote_price));
    setNote(request.team_note);
    setQuoting(request);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={() => void onChanged()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
      </div>
      {requests.length === 0 ? (
        <Card><EmptyState icon={FlaskConical} title="No custom blend requests yet"
          description="When a buyer asks your AI on Telegram for a custom blend, the request appears here for you to quote." /></Card>
      ) : requests.map(request => (
        <Card key={request.id} className="p-5">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-[200px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-white">{request.customer_name || 'Buyer'}</span>
                <StatusPill tone={TONES[request.status]} status={request.status} dot />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                {new Date(request.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                {request.customer_phone && <a href={`tel:${request.customer_phone}`} className="inline-flex items-center gap-1 text-crimson-bright hover:underline"><Phone className="h-3 w-3" />{request.customer_phone}</a>}
              </div>
            </div>
            {request.quote_price !== null && (
              <div className="text-right">
                <div className="text-lg font-bold text-crimson-bright">{formatPrice(request.quote_price, currency)}</div>
                <div className="text-xs text-muted">Quote</div>
              </div>
            )}
          </div>
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-850 p-3 text-sm text-gray-100">{request.description}</p>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-400">
            <span>Size: <span className="text-gray-200">{request.size || '—'}</span></span>
            <span>Budget: <span className="text-gray-200">{request.budget || '—'}</span></span>
            {request.team_note && <span>Note to buyer: <span className="text-gray-200">{request.team_note}</span></span>}
          </div>
          {canManage && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-700 pt-3">
              {(request.status === 'new' || request.status === 'quoted') && (
                <Button size="sm" onClick={() => openQuote(request)}><Send className="h-3.5 w-3.5" /> {request.status === 'quoted' ? 'New quote' : 'Send quote'}</Button>
              )}
              {request.status === 'quoted' && <>
                <Button size="sm" variant="secondary" loading={busy === request.id} onClick={() => void patch(request, { status: 'accepted' }, 'Marked accepted')}><Check className="h-3.5 w-3.5" /> Accepted</Button>
                <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => void patch(request, { status: 'declined' }, 'Marked declined')}><Ban className="h-3.5 w-3.5" /> Declined</Button>
              </>}
              {request.status === 'new' && (
                <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => void patch(request, { status: 'declined' }, 'Marked declined')}><Ban className="h-3.5 w-3.5" /> Decline</Button>
              )}
              {request.status === 'accepted' && (
                <Button size="sm" variant="secondary" loading={busy === request.id} onClick={() => void patch(request, { status: 'done' }, 'Marked done')}><CheckCircle2 className="h-3.5 w-3.5" /> Done</Button>
              )}
            </div>
          )}
        </Card>
      ))}

      {quoting && (
        <Modal open onClose={() => setQuoting(null)} size="sm" title={`Quote for ${quoting.customer_name || 'this buyer'}`}
          subtitle={quoting.has_chat ? 'The buyer gets the price and your note on Telegram.' : 'This buyer has no Telegram chat; contact them yourself.'}
          footer={<>
            <Button variant="ghost" onClick={() => setQuoting(null)}>Cancel</Button>
            <Button type="submit" form="quote-form" loading={busy === quoting.id}><Send className="h-4 w-4" /> Send quote</Button>
          </>}>
          <form id="quote-form" className="space-y-4" onSubmit={event => {
            event.preventDefault();
            void patch(quoting, { quote_price: price, team_note: note.trim() }, 'Quote saved');
          }}>
            <Field label={`Price (${currency})`}>
              <Input type="number" min={0} step="0.01" value={price} onChange={event => setPrice(event.target.value)} required placeholder="0.00" />
            </Field>
            <Field label="Note to the buyer (optional)" hint={`${note.length}/500`}>
              <Textarea value={note} onChange={event => setNote(event.target.value)} maxLength={500} placeholder="e.g. 30 ml, oud and rose, ready in 3 days" />
            </Field>
          </form>
        </Modal>
      )}
    </div>
  );
}
