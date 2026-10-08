'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';

export type Service = {
  id: string; name: string; description: string; category: string; duration_minutes: number;
  price_type: 'fixed' | 'range' | 'starting_at' | 'call_for_price' | 'free'; price: number; price_max: number | null;
  is_active: boolean; template_key: string; sort_order: number;
};

export type ServiceDraft = Omit<Service, 'id' | 'template_key' | 'sort_order'>;

const EMPTY: ServiceDraft = { name: '', description: '', category: '', duration_minutes: 60, price_type: 'fixed', price: 0, price_max: null, is_active: true };

/** "Edit Service" / "Add Custom Service" modal (docs/APP_SPEC.md C15). */
export function ServiceModal({ service, onClose, onSave }: {
  service: Service | 'new'; onClose: () => void; onSave: (draft: ServiceDraft) => Promise<void>;
}) {
  const isNew = service === 'new';
  const [draft, setDraft] = useState<ServiceDraft>(isNew ? EMPTY : service);
  const [priceText, setPriceText] = useState(isNew ? '' : String(service.price));
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await onSave({ ...draft, price: Number(priceText || 0) }); }
    finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={isNew ? 'Add Custom Service' : 'Edit Service'}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="service-form" loading={busy}>{isNew ? 'Add Service' : 'Save'}</Button>
      </>}>
      <form id="service-form" onSubmit={submit} className="space-y-4">
        <Field label={<>Service Name <span className="text-crimson-bright">*</span></>}>
          <Input value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} required maxLength={120} autoFocus />
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })}
            placeholder="Brief description for the AI..." className="min-h-[72px]" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duration (minutes)">
            <Input type="number" min={5} max={480} step={5} value={draft.duration_minutes}
              onChange={event => setDraft({ ...draft, duration_minutes: Number(event.target.value) })} required />
          </Field>
          <Field label="Price Type">
            <Select value={draft.price_type} onChange={event => setDraft({ ...draft, price_type: event.target.value as ServiceDraft['price_type'] })}>
              <option value="fixed">Fixed Price</option>
              <option value="range">Price Range</option>
              <option value="starting_at">Starting At</option>
              <option value="call_for_price">Call for Price</option>
            </Select>
          </Field>
        </div>
        {draft.price_type !== 'call_for_price' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={draft.price_type === 'range' ? 'Min Price ($)' : 'Price ($)'}>
              <Input type="number" min={0} step="0.01" value={priceText} onChange={event => setPriceText(event.target.value)} placeholder="120.00" />
            </Field>
            {draft.price_type === 'range' && (
              <Field label="Max Price ($)">
                <Input type="number" min={0} step="0.01" value={draft.price_max ?? ''} placeholder="250.00"
                  onChange={event => setDraft({ ...draft, price_max: event.target.value === '' ? null : Number(event.target.value) })} />
              </Field>
            )}
          </div>
        )}
        <label className="flex items-center gap-3 text-sm text-gray-300">
          <Toggle checked={draft.is_active} onChange={value => setDraft({ ...draft, is_active: value })} label="Service is active" />
          Service is active
        </label>
      </form>
    </Modal>
  );
}
