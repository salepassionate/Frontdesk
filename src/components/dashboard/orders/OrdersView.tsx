'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Beaker, CheckCircle2, ChevronDown, Clock, CreditCard, LayoutGrid, MapPin, MessageSquare, Package, Plus, RefreshCw, ShoppingBag, Store, Trash2, Truck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusPill } from '@/components/ui/StatusPill';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import { ChatOrders, type SalesOrder, type SalesRating } from './ChatOrders';
import { CustomRequests, type CustomRequest } from './CustomRequests';

type TrackingEvent = { id: string; type: string; title: string; description: string; location: string; created_at: string };
type Order = {
  id: string; order_number: string; buyer_name: string; buyer_email: string; buyer_phone: string; purchase_price: number;
  payment_ref: string | null; payment_status: string; status: string; ship_address: string; ship_city: string;
  ship_state: string; ship_zip: string; ship_country: string; created_at: string; item_title: string; item_image: string | null;
  item_city: string | null; item_state: string | null; events: TrackingEvent[];
};
type Filter = 'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled';

const STATUSES: Filter[] = ['pending', 'confirmed', 'completed', 'cancelled'];
const EVENT_TYPES: { id: string; label: string }[] = [
  { id: 'processing', label: 'Processing' }, { id: 'shipped', label: 'Shipped' }, { id: 'in_transit', label: 'In Transit' },
  { id: 'out_for_delivery', label: 'Out for Delivery' }, { id: 'delivered', label: 'Delivered' }, { id: 'update', label: 'Update' },
];
const label = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type View = 'chat' | 'store' | 'blends';

/** Orders (APP_SPEC C7): chat orders from Telegram, and storefront purchases with tracking. */
export function OrdersView() {
  const toast = useToast();
  const [chat, setChat] = useState<{ orders: SalesOrder[]; currency: string; rating: SalesRating } | null>(null);
  const [view, setView] = useState<View | null>(null);
  // Custom blends module (db/modules.sql): the tab shows only while it is on.
  const [blends, setBlends] = useState<{ requests: CustomRequest[]; enabled: boolean; currency: string } | null>(null);

  const loadChat = useCallback(async () => {
    try {
      const loaded = await api<{ orders: SalesOrder[]; currency: string; rating: SalesRating }>('/api/sales-orders');
      setChat(loaded);
      // Chat orders open first once the shop has any.
      setView(current => current ?? (loaded.orders.length ? 'chat' : 'store'));
    } catch (issue) { toast.error(errorMessage(issue)); setView(current => current ?? 'store'); }
  }, [toast]);
  useEffect(() => { void loadChat(); }, [loadChat]);

  const loadBlends = useCallback(async () => {
    try { setBlends(await api('/api/custom-requests')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void loadBlends(); }, [loadBlends]);

  if (!view) return <PageSkeleton />;
  const toReview = chat?.orders.filter(order => order.status === 'awaiting_payment' || order.status === 'pending_review').length ?? 0;
  const newBlends = blends?.requests.filter(request => request.status === 'new').length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-bright"><ShoppingBag className="h-5 w-5" /></span>
        <div><h2 className="text-lg font-semibold text-white">Orders</h2><p className="text-sm text-muted">Orders from your Telegram chats and your storefront</p></div>
        <Tabs<View> className="ml-auto" value={view} onChange={setView} tabs={[
          { id: 'chat', label: <span className="inline-flex items-center gap-1.5"><MessageSquare className="h-3.5 w-3.5" /> Chat orders{toReview > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">{toReview}</span>}</span> },
          { id: 'store', label: <span className="inline-flex items-center gap-1.5"><Store className="h-3.5 w-3.5" /> Store orders</span> },
          ...(blends?.enabled ? [{
            id: 'blends' as const,
            label: <span className="inline-flex items-center gap-1.5"><Beaker className="h-3.5 w-3.5" /> Custom blends{newBlends > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">{newBlends}</span>}</span>,
          }] : []),
        ]} />
      </div>
      {view === 'chat' && (chat ? <ChatOrders orders={chat.orders} currency={chat.currency} rating={chat.rating} onChanged={loadChat} /> : <PageSkeleton />)}
      {view === 'store' && <StoreOrders />}
      {view === 'blends' && (blends?.enabled ? <CustomRequests requests={blends.requests} currency={blends.currency} onChanged={loadBlends} /> : <PageSkeleton />)}
    </div>
  );
}

/** Storefront purchases (item_orders): status and tracking timeline. */
function StoreOrders() {
  const toast = useToast();
  const [data, setData] = useState<{ orders: Order[]; currency: string } | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try { setData(await api('/api/orders')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!data) return <PageSkeleton />;
  const { orders, currency } = data;
  const visible = filter === 'all' ? orders : orders.filter(order => order.status === filter);
  const revenue = orders.filter(order => order.payment_status === 'paid').reduce((sum, order) => sum + order.purchase_price, 0);

  async function setStatus(order: Order, status: string) {
    try {
      const { emailed } = await api<{ emailed: string[] }>(`/api/orders/${order.id}`, { method: 'PATCH', body: { status } });
      toast.success(`Order marked ${status}`, emailed.length ? `Email sent to ${order.buyer_email}` : undefined);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon={Package} tint="brand" value={orders.length} label="Total Orders" />
        <KpiCard icon={CheckCircle2} tint="green" value={orders.filter(order => order.payment_status === 'paid').length} label="Paid" />
        <KpiCard icon={Clock} tint="orange" value={orders.filter(order => order.status === 'pending').length} label="Pending" />
        <KpiCard icon={CreditCard} tint="blue" value={formatPrice(revenue, currency)} label="Revenue" />
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', ...STATUSES] as Filter[]).map(status => (
          <button key={status} onClick={() => setFilter(status)}
            className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
              filter === status ? 'border-brand/50 bg-brand/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-white')}>
            {label(status)} ({status === 'all' ? orders.length : orders.filter(order => order.status === status).length})
          </button>
        ))}
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
      </div>

      {visible.length === 0 ? (
        <Card><EmptyState icon={ShoppingBag} title="No orders yet" description="When customers purchase your catalog items, their orders appear here." /></Card>
      ) : visible.map(order => <OrderCard key={order.id} order={order} currency={currency} onStatus={status => void setStatus(order, status)} onChanged={load} />)}
    </div>
  );
}

function OrderCard({ order, currency, onStatus, onChanged }: {
  order: Order; currency: string; onStatus: (status: string) => void; onChanged: () => Promise<void>;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ type: 'shipped', title: 'Shipped', description: '', location: '' });
  const [busy, setBusy] = useState(false);
  const shipTo = [order.ship_address, order.ship_city, order.ship_state, order.ship_zip, order.ship_country].filter(Boolean).join(', ');

  async function addEvent(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/api/orders/${order.id}/events`, { method: 'POST', body: draft });
      toast.success('Tracking event added');
      setAdding(false);
      setDraft({ type: 'shipped', title: 'Shipped', description: '', location: '' });
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function removeEvent(id: string) {
    try { await api(`/api/orders/${order.id}/events/${id}`, { method: 'DELETE' }); await onChanged(); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink-850 text-gray-600">
          {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
          {order.item_image ? <img src={order.item_image} alt="" className="h-full w-full object-cover" /> : <LayoutGrid className="h-6 w-6" />}
        </span>
        <div className="min-w-[200px] flex-1">
          <div className="font-semibold text-white">{order.item_title}</div>
          {(order.item_city || order.item_state) && <div className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{[order.item_city, order.item_state].filter(Boolean).join(', ')}</div>}
          <div className="mt-1 text-sm text-gray-200">{order.buyer_name}</div>
          <div className="text-xs"><a href={`mailto:${order.buyer_email}`} className="text-brand-bright hover:underline">{order.buyer_email}</a>{order.buyer_phone && <span className="text-muted"> · {order.buyer_phone}</span>}</div>
        </div>
        <StatusPill tone={order.status === 'completed' ? 'green' : order.status === 'confirmed' ? 'blue' : undefined} status={order.status}>{label(order.status)}</StatusPill>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Sale Price', formatPrice(order.purchase_price, currency)], ['Payment', label(order.payment_status)],
          ['Date', new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })],
          ['Payment Ref', order.payment_ref ?? '—']].map(([title, value]) => (
          <div key={title} className="rounded-lg bg-ink-850 p-3">
            <div className="text-[10px] uppercase tracking-wide text-gray-500">{title}</div>
            <div className={cn('mt-0.5 truncate text-sm text-gray-100', title === 'Payment Ref' && 'font-mono text-xs')} title={value}>{value}</div>
          </div>
        ))}
      </div>
      {shipTo && <div className="mt-3 text-sm"><span className="label-caps mr-2">Ship To</span><span className="text-gray-300">{shipTo}</span></div>}

      <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
        <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-blue-400">
          <Truck className="h-4 w-4" /> Tracking Timeline
          <span className="rounded-full bg-blue-500/20 px-2 text-xs">{order.events.length}</span>
          <ChevronDown className={cn('ml-auto h-4 w-4 transition', open && 'rotate-180')} />
        </button>
        {open && (
          <div className="space-y-3 border-t border-blue-500/20 p-4">
            {order.events.length === 0 && <p className="text-sm text-muted">No tracking events yet. Add the first update below.</p>}
            <ol className="space-y-3">
              {order.events.map((event, index) => (
                <li key={event.id} className={cn('group flex items-start gap-3', index > 0 && 'opacity-60')}>
                  <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', event.type === 'delivered' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400')}>
                    {event.type === 'delivered' ? <CheckCircle2 className="h-4 w-4" /> : <Truck className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-white">{event.title}</span>
                      <span className={cn('rounded px-1.5 text-[10px] font-bold uppercase', event.type === 'delivered' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400')}>{event.type.replaceAll('_', ' ')}</span>
                    </div>
                    {event.description && <div className="text-xs text-gray-400">{event.description}</div>}
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-gray-500">
                      {event.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{event.location}</span>}
                      <span>{new Date(event.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <button onClick={() => void removeEvent(event.id)} aria-label={`Delete ${event.title}`} className="rounded p-1 text-gray-500 opacity-0 hover:text-brand-bright group-hover:opacity-100 focus:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ol>
            {adding ? (
              <form onSubmit={addEvent} className="space-y-2 rounded-lg bg-ink-850 p-3">
                <div className="label-caps">Add Tracking Event</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Select value={draft.type} aria-label="Event type"
                    onChange={event => setDraft({ ...draft, type: event.target.value, title: EVENT_TYPES.find(type => type.id === event.target.value)?.label ?? draft.title })}>
                    {EVENT_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}
                  </Select>
                  <Input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} required aria-label="Title" />
                </div>
                <Input value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} placeholder="Description (optional)" />
                <Input value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} placeholder="Location (optional, e.g. Chicago, IL)" />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" loading={busy}><Plus className="h-3.5 w-3.5" /> {busy ? 'Saving...' : 'Add Event'}</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
                </div>
              </form>
            ) : (
              <Button size="sm" variant="blue" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" /> Add Tracking Event</Button>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-700 pt-3 text-xs text-muted">
        <span>Order ID: {order.order_number}</span>
        <label className="flex items-center gap-2">Update status:
          <Select value={order.status} onChange={event => onStatus(event.target.value)} className="h-8 w-36 px-2 text-xs" aria-label="Order status">
            {STATUSES.map(status => <option key={status} value={status}>{label(status)}</option>)}
          </Select>
        </label>
      </div>
    </Card>
  );
}
