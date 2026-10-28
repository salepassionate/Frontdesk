'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CalendarPlus, CalendarX, CheckCheck, CreditCard, HelpCircle, RefreshCw, ShoppingBag, Trash2, UserPlus, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { IconTile, type Tint } from '@/components/ui/IconTile';
import { StatusPill } from '@/components/ui/StatusPill';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { dayKey, formatInZone, timeAgo } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

type Notification = { id: string; type: string; title: string; description: string; link: string; is_read: boolean; created_at: string };
type Tab = 'all' | 'unread' | 'appointments';

/** Icon, tint and type badge per notification type (APP_SPEC §6). */
const KINDS: Record<string, { icon: LucideIcon; tint: Tint; badge: string; appointment?: boolean }> = {
  new_booking: { icon: CalendarPlus, tint: 'brand', badge: 'Appointment', appointment: true },
  new_appointment: { icon: CalendarPlus, tint: 'brand', badge: 'Appointment', appointment: true },
  appointment_updated: { icon: CalendarPlus, tint: 'brand', badge: 'Appointment', appointment: true },
  appointment_cancelled: { icon: CalendarX, tint: 'gray', badge: 'Cancelled', appointment: true },
  payment_updated: { icon: CreditCard, tint: 'amber', badge: 'Payment Updated', appointment: true },
  new_order: { icon: ShoppingBag, tint: 'blue', badge: 'New Order' },
  new_inquiry: { icon: HelpCircle, tint: 'purple', badge: 'Inquiry' },
  new_deposit: { icon: CreditCard, tint: 'blue', badge: 'New Booking' },
  new_lead: { icon: UserPlus, tint: 'green', badge: 'Lead' },
};
const kindOf = (type: string) => KINDS[type] ?? { icon: Bell, tint: 'gray' as Tint, badge: 'System' };

/** Notifications (APP_SPEC C20): tabs, grouped by day, mark read, clear read. */
export function NotificationsView() {
  const toast = useToast();
  const router = useRouter();
  const [data, setData] = useState<{ notifications: Notification[]; timezone: string } | null>(null);
  const [tab, setTab] = useState<Tab>('all');

  const load = useCallback(async () => {
    try { setData(await api('/api/notifications')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  // Every change re-renders the server layout so the bell/sidebar badges follow.
  async function change(work: () => Promise<unknown>, success?: string) {
    try { await work(); if (success) toast.success(success); }
    catch (issue) { toast.error(errorMessage(issue)); }
    await load();
    router.refresh();
  }

  if (!data) return <PageSkeleton />;
  const { notifications, timezone } = data;
  const unread = notifications.filter(item => !item.is_read);
  const appointments = notifications.filter(item => kindOf(item.type).appointment);
  const visible = tab === 'unread' ? unread : tab === 'appointments' ? appointments : notifications;

  const today = dayKey(Date.now(), timezone);
  const yesterday = dayKey(Date.now() - 86_400_000, timezone);
  const groups = new Map<string, Notification[]>();
  for (const item of visible) {
    const key = dayKey(item.created_at, timezone);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const groupLabel = (key: string) => key === today ? 'Today' : key === yesterday ? 'Yesterday'
    : formatInZone(`${key}T12:00:00Z`, 'UTC', { weekday: 'long', month: 'short', day: 'numeric' });

  function open(item: Notification) {
    if (!item.is_read) void change(() => api(`/api/notifications/${item.id}`, { method: 'PATCH' }));
    if (item.link) router.push(item.link);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <IconTile icon={Bell} tint="brand" size="lg" />
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-white">Notifications</h2>
            {unread.length > 0 && <StatusPill tone="red">{unread.length} new</StatusPill>}
          </div>
          <p className="text-sm text-muted">{notifications.length} total · {unread.length} unread</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
          <Button size="sm" variant="secondary" disabled={!unread.length}
            onClick={() => void change(() => api('/api/notifications', { method: 'PATCH', body: { action: 'read_all' } }), 'All notifications marked as read')}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </Button>
          <Button size="sm" variant="danger" disabled={notifications.length === unread.length}
            onClick={() => void change(() => api('/api/notifications', { method: 'DELETE' }), 'Read notifications cleared')}>
            <Trash2 className="h-3.5 w-3.5" /> Clear read
          </Button>
        </div>
      </div>

      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'all', label: `All ${notifications.length}` },
        { id: 'unread', label: `Unread ${unread.length}` },
        { id: 'appointments', label: `Appointments ${appointments.length}` },
      ]} />

      {visible.length === 0 ? (
        <Card><EmptyState icon={Bell} title={tab === 'unread' ? "You're all caught up" : 'No notifications yet'}
          description="Bookings, payments and calls will show up here." /></Card>
      ) : [...groups.entries()].map(([key, items]) => (
        <section key={key}>
          <h3 className="label-caps mb-2">{groupLabel(key)} <span className="ml-1 text-gray-600">{items.length}</span></h3>
          <ul className="space-y-2">
            {items.map(item => {
              const kind = kindOf(item.type);
              return (
                <li key={item.id}
                  className={cn('group flex items-start gap-3 rounded-xl border bg-ink-800 p-4 transition hover:bg-ink-750/60',
                    item.is_read ? 'border-ink-700' : 'border-brand/40 bg-brand/[0.04]')}>
                  <button onClick={() => open(item)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                    <IconTile icon={kind.icon} tint={kind.tint} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">{item.title}</span>
                        <StatusPill tone={kind.tint === 'teal' ? 'green' : (kind.tint as Exclude<Tint, 'teal'>)}>{kind.badge}</StatusPill>
                      </div>
                      {item.description && <p className="mt-0.5 text-sm text-gray-400">{item.description}</p>}
                      <p className="mt-1 text-xs text-gray-500">{timeAgo(item.created_at)}</p>
                    </div>
                  </button>
                  {!item.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                  <button onClick={() => void change(() => api(`/api/notifications/${item.id}`, { method: 'DELETE' }))} aria-label={`Delete ${item.title}`}
                    className="rounded-lg p-1.5 text-gray-500 opacity-0 transition hover:bg-brand/10 hover:text-brand-bright group-hover:opacity-100 focus:opacity-100">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
