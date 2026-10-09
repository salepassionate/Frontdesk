'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, CalendarDays, Clock, Eye, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { StudioBooking } from '@/components/dashboard/agents/StudioBooking';
import { api } from '@/lib/api';
import { formatInZone, fromLocalInput, toLocalInput } from '@/lib/dates';
import { AppointmentDrawer, PaymentPill } from './AppointmentDrawer';
import { useAppointments, type Appointment, type AppointmentStatus } from './useAppointments';

const STATUS_OPTIONS: AppointmentStatus[] = ['pending', 'confirmed', 'completed', 'cancelled'];

/** {Appointments} page (APP_SPEC C10): table, inline reschedule, status select, details drawer. */
export function AppointmentsView() {
  const { business, terms } = useDashboard();
  const { appointments, timezone = 'UTC', currency = 'USD', loading, reload, act } = useAppointments();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | AppointmentStatus>('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<{ id: string; value: string } | null>(null);
  const [creating, setCreating] = useState(false);

  if (loading || !appointments) return <PageSkeleton />;

  const q = search.trim().toLowerCase();
  const visible = appointments.filter(item => (!status || item.status === status)
    && (!q || `${item.customer_name} ${item.customer_phone} ${item.customer_email}`.toLowerCase().includes(q)));
  const current = appointments.find(item => item.id === viewing) ?? null;

  async function saveReschedule(appointment: Appointment) {
    const start = rescheduling && fromLocalInput(rescheduling.value, timezone);
    if (!start) return;
    if (await act(appointment, { action: 'reschedule', scheduledAt: start.toISOString() }, `${terms.appointment} rescheduled`)) setRescheduling(null);
  }

  return (
    <div className="space-y-5">
      <Card className="pb-2">
        <CardHeader icon={CalendarDays} title={terms.appointments} subtitle={`${appointments.length} total · updates in real time`}
          action={<Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New {terms.appointment}</Button>} />
        <div className="flex flex-col gap-3 px-5 pt-4 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, phone or email..." className="pl-9" />
          </label>
          <Select value={status} onChange={event => setStatus(event.target.value as AppointmentStatus | '')} className="sm:w-44" aria-label="Status filter">
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(option => <option key={option} value={option} className="capitalize">{option[0].toUpperCase() + option.slice(1)}</option>)}
          </Select>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon={CalendarDays} title={appointments.length ? `No ${terms.appointments.toLowerCase()} match your filters` : `No ${terms.appointments.toLowerCase()} yet`}
            description={appointments.length ? 'Try adjusting your search or filter.' : `${terms.appointments} booked by your AI agent, widget or team appear here.`} />
        ) : (
          <Table className="mt-4">
            <thead>
              <tr><Th>Client</Th><Th>Budget / Pre-Approval</Th><Th>Service</Th><Th>Scheduled</Th><Th>Payment</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr>
            </thead>
            <tbody>
              {visible.map(item => {
                const final = item.status === 'completed' || item.status === 'cancelled';
                return (
                  <Tr key={item.id}>
                    <Td>
                      <div className="font-medium text-white">{item.customer_name}</div>
                      <div className="text-xs text-muted">{[item.customer_phone, item.customer_email].filter(Boolean).join(' · ') || '—'}</div>
                    </Td>
                    <Td>
                      <div className="text-gray-200">{item.interest || '—'}</div>
                      {item.budget && <div className="text-xs text-muted">Budget: {item.budget}</div>}
                    </Td>
                    <Td>{item.service_name || '—'}</Td>
                    <Td>
                      {rescheduling?.id === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <input type="datetime-local" value={rescheduling.value} onChange={event => setRescheduling({ id: item.id, value: event.target.value })}
                            className="field h-8 w-[190px] px-2 text-xs" aria-label="New date and time" />
                          <Button size="sm" className="bg-none bg-purple-600 hover:bg-purple-500" onClick={() => void saveReschedule(item)}>Save</Button>
                          <button onClick={() => setRescheduling(null)} aria-label="Cancel reschedule" className="rounded p-1 text-gray-400 hover:text-white"><X className="h-4 w-4" /></button>
                        </div>
                      ) : (
                        <>
                          <div className="text-gray-200">{formatInZone(item.scheduled_at, timezone, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                          <div className="text-xs text-muted">{formatInZone(item.scheduled_at, timezone, { hour: 'numeric', minute: '2-digit' })}</div>
                        </>
                      )}
                    </Td>
                    <Td><PaymentPill appointment={item} /></Td>
                    <Td><StatusPill status={item.status} dot /></Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1">
                        {!final && (
                          <>
                            <button title="Mark as pending" aria-label="Mark as pending" disabled={item.status === 'pending'}
                              onClick={() => void act(item, { action: 'status', status: 'pending' }, 'Status updated to pending')}
                              className="rounded-lg p-1.5 text-crimson-bright hover:bg-crimson/10 disabled:opacity-30"><Clock className="h-4 w-4" /></button>
                            <button title="Reschedule" aria-label="Reschedule" onClick={() => setRescheduling({ id: item.id, value: toLocalInput(item.scheduled_at, timezone) })}
                              className="rounded-lg p-1.5 text-blue-400 hover:bg-blue-500/10"><CalendarClock className="h-4 w-4" /></button>
                          </>
                        )}
                        <button title="View details" aria-label="View details" onClick={() => setViewing(item.id)}
                          className="rounded-lg p-1.5 text-crimson-bright hover:bg-crimson/10"><Eye className="h-4 w-4" /></button>
                        {final ? (
                          <span className="w-[120px] pl-2 text-xs capitalize text-gray-400">{item.status}</span>
                        ) : (
                          <Select value={item.status} aria-label="Change status" className="h-8 w-[120px] px-2 text-xs"
                            onChange={event => void act(item, { action: 'status', status: event.target.value as AppointmentStatus }, `Status updated to ${event.target.value}`)}>
                            {STATUS_OPTIONS.map(option => <option key={option} value={option}>{option[0].toUpperCase() + option.slice(1)}</option>)}
                          </Select>
                        )}
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      {current && (
        <AppointmentDrawer appointment={current} term={terms.appointment} timezone={timezone} currency={currency}
          onClose={() => setViewing(null)} act={act} />
      )}
      {creating && business && (
        <NewAppointmentModal businessId={business.id} term={terms.appointment} onClose={() => setCreating(false)} onBooked={() => void reload()} />
      )}
    </div>
  );
}

type WidgetInfo = { services: { id: string; name: string; duration_minutes: number }[]; closedDays: number[] };

/** "+ New {Term}": the Agent Studio manual booking form in a modal. */
function NewAppointmentModal({ businessId, term, onClose, onBooked }: {
  businessId: string; term: string; onClose: () => void; onBooked: () => void;
}) {
  const [info, setInfo] = useState<WidgetInfo | null>(null);
  useEffect(() => {
    void api<WidgetInfo>(`/api/public/widget?businessId=${businessId}`).then(setInfo).catch(() => setInfo({ services: [], closedDays: [] }));
  }, [businessId]);
  return (
    <Modal open onClose={onClose} title={`New ${term}`} subtitle={`Book a ${term.toLowerCase()} for a customer`} size="xl">
      {info ? <StudioBooking businessId={businessId} term={term} services={info.services} closedDays={info.closedDays} onBooked={onBooked} />
        : <div className="h-64 animate-pulse rounded-card bg-ink-750" />}
    </Modal>
  );
}
