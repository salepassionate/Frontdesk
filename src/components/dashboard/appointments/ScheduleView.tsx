'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, Wallet } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusPill } from '@/components/ui/StatusPill';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { dayKey, formatInZone } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { AppointmentDrawer, PaymentPill } from './AppointmentDrawer';
import { useAppointments, type Appointment } from './useAppointments';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Shift a "YYYY-MM-DD" key by whole days (calendar arithmetic, no time zone). */
function addDays(key: string, days: number) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const label = (key: string, options: Intl.DateTimeFormatOptions) => formatInZone(`${key}T12:00:00Z`, 'UTC', options);

/** Schedule page (APP_SPEC C11): stats, month calendar + day agenda, next 30 days. */
export function ScheduleView() {
  const { terms } = useDashboard();
  const { appointments, timezone = 'UTC', currency = 'USD', loading, act } = useAppointments();
  const today = dayKey(Date.now(), timezone);
  const [selected, setSelected] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null); // "YYYY-MM"
  const [viewing, setViewing] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const item of appointments ?? []) {
      if (item.status === 'cancelled') continue;
      const key = dayKey(item.scheduled_at, timezone);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    for (const list of map.values()) list.sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
    return map;
  }, [appointments, timezone]);

  if (loading || !appointments) return <PageSkeleton />;

  const day = selected ?? today;
  const shownMonth = month ?? day.slice(0, 7);
  const todays = byDay.get(today) ?? [];
  const agenda = byDay.get(day) ?? [];
  const horizon = addDays(today, 30);
  const upcoming = [...byDay.entries()].filter(([key]) => key >= today && key <= horizon)
    .sort(([a], [b]) => a.localeCompare(b)).flatMap(([, list]) => list);
  const current = appointments.find(item => item.id === viewing) ?? null;

  // Month grid: leading blanks for the weekday of the 1st, then each day.
  const first = `${shownMonth}-01`;
  const leading = new Date(`${first}T12:00:00Z`).getUTCDay();
  const length = new Date(Date.UTC(+shownMonth.slice(0, 4), +shownMonth.slice(5, 7), 0)).getUTCDate();
  const cells = [...Array(leading).fill(null), ...Array.from({ length }, (_, index) => addDays(first, index))];
  const shiftMonth = (delta: number) => {
    const date = new Date(`${first}T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    setMonth(date.toISOString().slice(0, 7));
  };
  const term = terms.appointment.toLowerCase();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon={CalendarDays} tint="red" value={todays.length} label="Today's Total" />
        <KpiCard icon={CalendarCheck} tint="green" value={todays.filter(item => item.status === 'confirmed').length} label="Confirmed" />
        <KpiCard icon={Clock} tint="orange" value={todays.filter(item => item.status === 'pending').length} label="Pending" />
        <KpiCard icon={Wallet} tint="purple" value={todays.filter(item => item.payment_status === 'unpaid').length} label="Unpaid Today" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">{label(first, { month: 'long', year: 'numeric' })}</h3>
            <div className="flex items-center gap-1">
              <button onClick={() => shiftMonth(-1)} aria-label="Previous month" className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => { setSelected(null); setMonth(null); }} className="rounded-lg px-2 py-1 text-xs text-gray-300 hover:bg-ink-700">Today</button>
              <button onClick={() => shiftMonth(1)} aria-label="Next month" className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map(name => <div key={name} className="pb-2 text-[11px] font-medium text-gray-500">{name}</div>)}
            {cells.map((key, index) => key === null ? <div key={`blank-${index}`} /> : (
              <button key={key} onClick={() => setSelected(key)}
                className={cn('relative flex h-10 flex-col items-center justify-center rounded-lg text-sm transition',
                  key === day ? 'bg-crimson font-semibold text-white' : key === today ? 'font-semibold text-crimson-bright hover:bg-ink-700' : 'text-gray-300 hover:bg-ink-700')}>
                {Number(key.slice(8))}
                {byDay.has(key) && <span className={cn('absolute bottom-1 h-1 w-1 rounded-full', key === day ? 'bg-[#fff]' : 'bg-crimson-bright')} />}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-muted"><span className="h-1.5 w-1.5 rounded-full bg-crimson-bright" /> Has appointments</div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-white">{label(day, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>
              <p className="text-xs text-muted">{agenda.length} {agenda.length === 1 ? term : terms.appointments.toLowerCase()}</p>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => { setSelected(addDays(day, -1)); setMonth(null); }} aria-label="Previous day" className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => { setSelected(addDays(day, 1)); setMonth(null); }} aria-label="Next day" className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
          {agenda.length === 0 ? (
            <EmptyState icon={CalendarDays} title={`No ${terms.appointments.toLowerCase()}`} description="Nothing scheduled for this day." className="py-10" />
          ) : (
            <ul className="space-y-2">
              {agenda.map(item => (
                <li key={item.id}>
                  <button onClick={() => setViewing(item.id)} className="flex w-full items-start gap-4 rounded-xl border border-ink-700 bg-ink-850 p-3 text-left transition hover:border-crimson/40">
                    <div className="w-16 shrink-0">
                      <div className="text-sm font-semibold text-crimson-bright">{formatInZone(item.scheduled_at, timezone, { hour: 'numeric', minute: '2-digit' })}</div>
                      <div className="text-[11px] text-muted">{item.duration_minutes}m</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2"><span className="truncate text-sm font-medium text-white">{item.customer_name}</span><StatusPill status={item.status} /></div>
                      <div className="truncate text-xs text-muted">{[item.service_name || 'General', item.customer_phone].filter(Boolean).join(' · ')}</div>
                    </div>
                    <PaymentPill appointment={item} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="pb-3">
        <CardHeader icon={CalendarCheck} title="Upcoming · Next 30 Days" subtitle={`${upcoming.length} scheduled`} />
        {upcoming.length === 0 ? (
          <EmptyState icon={CalendarCheck} title={`No upcoming ${terms.appointments.toLowerCase()}`} className="py-10" />
        ) : (
          <ul className="mt-3 divide-y divide-ink-700">
            {upcoming.map(item => (
              <li key={item.id}>
                <button onClick={() => setViewing(item.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left transition hover:bg-ink-750/50">
                  <div className="w-12 shrink-0 rounded-lg bg-ink-850 py-1 text-center">
                    <div className="text-[10px] font-bold uppercase text-crimson-bright">{formatInZone(item.scheduled_at, timezone, { month: 'short' })}</div>
                    <div className="text-lg font-bold leading-tight text-white">{formatInZone(item.scheduled_at, timezone, { day: 'numeric' })}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-white">{item.customer_name}</div>
                    <div className="truncate text-xs text-muted">
                      {[formatInZone(item.scheduled_at, timezone, { hour: 'numeric', minute: '2-digit' }), item.service_name || 'General', item.customer_phone].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <PaymentPill appointment={item} />
                  <StatusPill status={item.status} dot />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {current && (
        <AppointmentDrawer appointment={current} term={terms.appointment} timezone={timezone} currency={currency}
          onClose={() => setViewing(null)} act={act} />
      )}
    </div>
  );
}
