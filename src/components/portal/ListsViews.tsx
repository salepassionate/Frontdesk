'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, ChevronDown, LayoutGrid, MapPin, MessageCircleQuestion, ShoppingBag, Store, Tag, Truck } from 'lucide-react';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice, formatServicePrice } from '@/lib/utils';
import { PortalHeader, PortalLoading } from './PortalHeader';

function useLoad<T>(path: string) {
  const toast = useToast();
  const [data, setData] = useState<T | null>(null);
  const load = useCallback(async () => {
    try { setData(await api<T>(path)); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [path, toast]);
  useEffect(() => { void load(); }, [load]);
  return [data, load] as const;
}

function Thumb({ image }: { image: string | null }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink-850 text-gray-600">
      {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
      {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <LayoutGrid className="h-6 w-6" />}
    </span>
  );
}

function Empty({ icon: Icon, title, text }: { icon: typeof ShoppingBag; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-ink-700 bg-ink-800 px-6 py-14 text-center">
      <Icon className="h-10 w-10 text-gray-600" />
      <h2 className="mt-3 font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm text-muted">{text}</p>
      <Link href="/catalog" className="mt-5 inline-flex items-center gap-1.5 rounded-field bg-primary-gradient px-4 py-2 text-sm font-semibold text-white"><Store className="h-4 w-4" /> Browse Catalog</Link>
    </div>
  );
}

const Box = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-lg bg-ink-850 p-3"><div className="text-[10px] uppercase tracking-wide text-gray-500">{label}</div><div className="mt-0.5 truncate text-sm text-gray-100">{value}</div></div>
);

const day = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

type Purchase = {
  id: string; order_number: string; purchase_price: number; payment_status: string; status: string; stripe_payment_intent_id: string | null;
  created_at: string; item_id: string | null; title: string; category: string | null; image: string | null; business_name: string;
  business_phone: string; business_email: string; currency: string;
  events: { id: string; type: string; title: string; description: string; location: string; created_at: string }[];
};

/** My Purchases (APP_SPEC F1): orders with the seller's tracking timeline. */
export function PurchasesView() {
  const [data, load] = useLoad<{ orders: Purchase[] }>('/api/portal/purchases');
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <PortalLoading title="My Purchases" />;
  return (
    <div className="max-w-4xl">
      <PortalHeader title="My Purchases" subtitle="Items you have purchased" onRefresh={() => void load()} />
      {data.orders.length === 0 ? <Empty icon={ShoppingBag} title="No purchases found" text="Items you purchase will appear here." /> : (
        <div className="space-y-4">
          {data.orders.map(order => (
            <article key={order.id} className="rounded-2xl border border-ink-700 bg-ink-800 p-5">
              <div className="flex items-start gap-4">
                <Thumb image={order.image} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-white">{order.title}</div>
                  {order.category && <span className="mt-1 inline-block rounded-full bg-crimson/10 px-2.5 py-0.5 text-[11px] text-crimson-bright">{order.category}</span>}
                </div>
                <StatusPill status={order.status} dot />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <Box label="Purchase Price" value={formatPrice(order.purchase_price, order.currency)} />
                <Box label="Payment" value={order.payment_status === 'paid' ? 'Payment Received' : order.payment_status} />
                <Box label="Date" value={day(order.created_at)} />
              </div>
              <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
                <button onClick={() => setOpen(open === order.id ? null : order.id)} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-blue-400">
                  <Truck className="h-4 w-4" /> Order Timeline <span className="rounded-full bg-blue-500/20 px-2 text-xs">{order.events.length}</span>
                  <ChevronDown className={cn('ml-auto h-4 w-4 transition', open === order.id && 'rotate-180')} />
                </button>
                {open === order.id && (
                  <ol className="space-y-3 border-t border-blue-500/20 p-4">
                    {order.events.length === 0 && <li className="text-sm text-muted">No updates yet — the seller will add tracking soon.</li>}
                    {order.events.map((event, index) => (
                      <li key={event.id} className={cn('flex items-start gap-3', index > 0 && 'opacity-60')}>
                        <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', event.type === 'delivered' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400')}>
                          {event.type === 'delivered' ? <CheckCircle2 className="h-4 w-4" /> : <Truck className="h-4 w-4" />}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">{event.title}
                            <span className="rounded bg-blue-500/20 px-1.5 text-[10px] font-bold uppercase text-blue-300">{event.type.replaceAll('_', ' ')}</span></div>
                          {event.description && <div className="text-xs text-gray-400">{event.description}</div>}
                          <div className="flex flex-wrap gap-x-3 text-[11px] text-gray-500">
                            {event.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{event.location}</span>}
                            <span>{new Date(event.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-700 pt-3 text-xs text-muted">
                <span className="font-medium text-gray-300">{order.business_name}</span>
                {order.business_phone && <span>{order.business_phone}</span>}
                {order.business_email && <a href={`mailto:${order.business_email}`} className="text-crimson-bright hover:underline">{order.business_email}</a>}
                {order.stripe_payment_intent_id && <span className="font-mono">Ref: {order.stripe_payment_intent_id}</span>}
                {order.item_id && <Link href={`/catalog/${order.item_id}`} className="ml-auto inline-flex items-center gap-1 text-crimson-bright hover:underline"><ArrowUpRight className="h-3.5 w-3.5" /> View Item</Link>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

type Booking = {
  id: string; status: string; deposit_amount: number; created_at: string; item_id: string; title: string; category: string;
  image: string | null; city: string; state: string; business_name: string; currency: string;
};

/** My Bookings (APP_SPEC F3): deposit bookings; shows the deposit paid. */
export function BookingsView() {
  const [data, load] = useLoad<{ bookings: Booking[]; email: string }>('/api/portal/bookings');
  if (!data) return <PortalLoading title="My Bookings" />;
  const active = data.bookings.filter(booking => booking.status !== 'cancelled' && booking.status !== 'completed');
  const past = data.bookings.filter(booking => !active.includes(booking));
  const card = (booking: Booking) => (
    <article key={booking.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-ink-700 bg-ink-800 p-4">
      <Thumb image={booking.image} />
      <div className="min-w-[200px] flex-1">
        <StatusPill status={booking.status} dot />
        <div className="mt-1 font-semibold text-white">{booking.title}</div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {(booking.city || booking.state) && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{[booking.city, booking.state].filter(Boolean).join(', ')}</span>}
          {booking.category && <span className="rounded-full bg-crimson/10 px-2 py-0.5 text-crimson-bright">{booking.category}</span>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Box label="Deposit Paid" value={formatPrice(booking.deposit_amount, booking.currency)} />
        <Box label="Business" value={booking.business_name} />
      </div>
      <Link href={`/catalog/${booking.item_id}`} className="inline-flex items-center gap-1 text-sm text-crimson-bright hover:underline"><ArrowUpRight className="h-4 w-4" /> View Item</Link>
    </article>
  );
  return (
    <div className="max-w-4xl">
      <PortalHeader title="My Bookings" subtitle={data.email} onRefresh={() => void load()}
        action={<Link href="/catalog" className="inline-flex items-center gap-1.5 rounded-field border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-300 hover:text-white"><Store className="h-4 w-4" /> Browse Catalog</Link>} />
      {data.bookings.length === 0 ? <Empty icon={Tag} title="No bookings yet" text="Items you reserve with a deposit will appear here." /> : (
        <>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-crimson-bright">Active · {active.length}</h2>
          <div className="mb-8 space-y-3">{active.map(card)}</div>
          {past.length > 0 && <><h2 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-gray-400">Past · {past.length}</h2><div className="space-y-3">{past.map(card)}</div></>}
        </>
      )}
    </div>
  );
}

type Inquiry = {
  id: string; message: string; reply: string; replied_at: string | null; status: string; created_at: string; item_id: string;
  title: string; price: number; price_max: number | null; price_type: string; image: string | null; city: string; state: string;
  business_name: string; business_phone: string; business_email: string; currency: string;
};

/** My Inquiries (APP_SPEC F4): questions and the businesses' replies. */
export function InquiriesView() {
  const [data, load] = useLoad<{ inquiries: Inquiry[] }>('/api/portal/inquiries');
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <PortalLoading title="My Inquiries" />;
  return (
    <div className="max-w-4xl">
      <PortalHeader title="My Inquiries" subtitle="Questions you sent to businesses — and their replies" onRefresh={() => void load()} />
      {data.inquiries.length === 0 ? <Empty icon={MessageCircleQuestion} title="No inquiries yet" text="Questions you ask on item pages will appear here with the business's reply." /> : (
        <div className="space-y-3">
          {data.inquiries.map(inquiry => {
            const isOpen = open === inquiry.id || data.inquiries.length === 1;
            return (
              <article key={inquiry.id} className="overflow-hidden rounded-2xl border border-ink-700 bg-ink-800">
                <button onClick={() => setOpen(isOpen ? null : inquiry.id)} className="flex w-full items-center gap-4 p-4 text-left">
                  <Thumb image={inquiry.image} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-white">{inquiry.title}</div>
                    <div className="flex flex-wrap gap-x-3 text-xs text-muted">
                      {(inquiry.city || inquiry.state) && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{[inquiry.city, inquiry.state].filter(Boolean).join(', ')}</span>}
                      <span className="text-crimson-bright">{formatServicePrice(inquiry.price_type, inquiry.price, inquiry.price_max, inquiry.currency)}</span>
                      <span>Sent {day(inquiry.created_at)}</span>
                    </div>
                  </div>
                  <StatusPill tone={inquiry.status === 'replied' ? 'green' : 'orange'} dot>{inquiry.status === 'replied' ? 'Replied' : 'Awaiting reply'}</StatusPill>
                  <ChevronDown className={cn('h-4 w-4 text-gray-500 transition', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="space-y-3 border-t border-ink-700 p-4">
                    <div className="rounded-lg bg-ink-850 p-3"><div className="label-caps mb-1">Your Message</div><p className="whitespace-pre-wrap text-sm text-gray-200">{inquiry.message}</p></div>
                    {inquiry.reply ? (
                      <div className="rounded-lg border border-crimson/30 bg-crimson/10 p-3">
                        <div className="label-caps mb-1">Reply from {inquiry.business_name}{inquiry.replied_at && <span className="ml-2 normal-case text-gray-500">{day(inquiry.replied_at)}</span>}</div>
                        <p className="whitespace-pre-wrap text-sm text-gray-100">{inquiry.reply}</p>
                      </div>
                    ) : <p className="text-sm text-muted">{inquiry.business_name} hasn&apos;t replied yet. You&apos;ll get an email when they do.</p>}
                    <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
                      <span>Contact {inquiry.business_name} directly:</span>
                      {inquiry.business_phone && <span>{inquiry.business_phone}</span>}
                      {inquiry.business_email && <a href={`mailto:${inquiry.business_email}`} className="text-crimson-bright hover:underline">{inquiry.business_email}</a>}
                      <Link href={`/catalog/${inquiry.item_id}`} className="ml-auto inline-flex items-center gap-1 text-crimson-bright hover:underline"><ArrowUpRight className="h-3.5 w-3.5" /> View item</Link>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
