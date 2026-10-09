'use client';

import { useState, type FormEvent } from 'react';
import { Calendar as CalendarIcon, CheckCircle2 } from 'lucide-react';
import { Calendar } from '@/components/booking/Calendar';
import { SlotGrid } from '@/components/booking/SlotGrid';
import { formatSlotTime, useSlots, type Slot } from '@/components/booking/useSlots';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

type ServiceOption = { id: string; name: string; duration_minutes: number };

/**
 * Agent Studio › Test Live › Book {Term}: manual booking for a customer
 * (docs/APP_SPEC.md C14). Also the "+ New {Term}" form on the {Appointments} page.
 */
export function StudioBooking({ businessId, agentId = null, term, services, closedDays, onBooked }: {
  businessId: string; agentId?: string | null; term: string; services: ServiceOption[]; closedDays: number[];
  onBooked?: () => void;
}) {
  const toast = useToast();
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState<{ name: string; when: string } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const { slots, loading } = useSlots(businessId, date, serviceId || null);
  const dateLabel = date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slot || !date) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const { emailed } = await api<{ emailed: string[] }>('/api/public/appointments', {
        method: 'POST',
        body: {
          businessId, agentId, serviceId: serviceId || null, start: slot.start,
          name: fields.get('name'), phone: fields.get('phone'), email: fields.get('email'),
          budget: fields.get('budget'), interest: fields.get('interest'), notes: fields.get('notes'),
        },
      });
      const when = `${new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${formatSlotTime(slot.time)}`;
      setBooked({ name: String(fields.get('name')), when });
      toast.success(`${term} booked`, emailed.length ? `Confirmation email sent to ${fields.get('email')}` : undefined);
      onBooked?.();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (booked) {
    return (
      <Card className="flex flex-col items-center px-6 py-16 text-center">
        <CheckCircle2 className="h-14 w-14 text-crimson-bright" />
        <h3 className="mt-4 text-xl font-bold text-white">{term} Booked!</h3>
        <p className="mt-1 text-sm text-muted">{booked.name} · {booked.when}</p>
        <Button className="mt-6" variant="secondary" onClick={() => { setBooked(null); setSlot(null); setDate(null); setFormKey(key => key + 1); }}>Book Another</Button>
      </Card>
    );
  }

  return (
    <Card className="pb-6">
      <CardHeader icon={CalendarIcon} title={`Book ${term}`} subtitle={`Manually create a ${term.toLowerCase()} for a customer`} />
      <form key={formKey} onSubmit={submit} className="grid gap-5 px-5 pt-5 lg:grid-cols-2">
        <div className="space-y-4">
          <Field label="FULL NAME *"><Input name="name" required minLength={2} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="PHONE"><Input name="phone" type="tel" /></Field>
            <Field label="EMAIL *"><Input name="email" type="email" required placeholder="jane@example.com" /></Field>
          </div>
          <Field label="BUDGET RANGE"><Input name="budget" placeholder="e.g. $400k–$700k" /></Field>
          <Field label="WHAT THEY'RE INTERESTED IN"><Input name="interest" placeholder="e.g. service name, product, or topic" /></Field>
          <Field label="SERVICE">
            <Select value={serviceId} onChange={event => { setServiceId(event.target.value); setSlot(null); }}>
              <option value="">— No specific service —</option>
              {services.map(service => <option key={service.id} value={service.id}>{service.name} ({service.duration_minutes} min)</option>)}
            </Select>
          </Field>
          <Field label="NOTES"><Textarea name="notes" rows={3} placeholder="Any additional notes or special requirements..." /></Field>
        </div>
        <div className="space-y-4">
          <div>
            <div className="label-caps mb-2">SELECT DATE *</div>
            <div className="rounded-xl border border-ink-700 bg-ink-850 p-4 text-gray-200">
              <Calendar value={date} onChange={value => { setDate(value); setSlot(null); }} closedDays={closedDays} />
            </div>
            {date && <p className="mt-2 text-xs text-muted">Selected: {dateLabel}</p>}
          </div>
          {date && (
            <div>
              <div className="label-caps mb-2">SELECT TIME *</div>
              <SlotGrid slots={slots} loading={loading} value={slot} onChange={setSlot} columns={4} />
              {slot && <p className="mt-2 text-xs text-muted">Appointment at {formatSlotTime(slot.time)} on {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</p>}
            </div>
          )}
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!slot}>
            <CalendarIcon className="h-4 w-4" /> {slot ? `Book ${term}` : 'Pick a time slot'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
